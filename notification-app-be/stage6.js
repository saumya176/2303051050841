const fs = require('fs');

const API_URL = 'http://4.224.186.213/evaluation-service/notifications';

const WEIGHTS = {
  'Placement': 100,
  'Result': 50,
  'Event': 10
};

// Dummy data fallback in case the API is inaccessible
const DUMMY_NOTIFICATIONS = {
  "notifications": [
    { "ID": "n1", "Type": "Event", "Message": "Tech talk tomorrow", "Timestamp": "2026-06-25 10:00:00" },
    { "ID": "n2", "Type": "Result", "Message": "Mid-sem grades", "Timestamp": "2026-06-28 17:51:30" },
    { "ID": "n3", "Type": "Placement", "Message": "Amazon hiring", "Timestamp": "2026-06-29 09:00:00" },
    { "ID": "n4", "Type": "Placement", "Message": "Google hiring", "Timestamp": "2026-06-28 14:00:00" },
    { "ID": "n5", "Type": "Event", "Message": "Cultural fest", "Timestamp": "2026-06-30 08:00:00" },
    { "ID": "n6", "Type": "Result", "Message": "Final grades", "Timestamp": "2026-06-20 17:00:00" },
    { "ID": "n7", "Type": "Placement", "Message": "Microsoft hiring", "Timestamp": "2026-06-27 11:00:00" },
    { "ID": "n8", "Type": "Event", "Message": "Hackathon", "Timestamp": "2026-06-29 18:00:00" },
    { "ID": "n9", "Type": "Result", "Message": "Lab grades", "Timestamp": "2026-06-29 16:00:00" },
    { "ID": "n10", "Type": "Event", "Message": "Alumni meet", "Timestamp": "2026-06-28 12:00:00" },
    { "ID": "n11", "Type": "Placement", "Message": "Meta hiring", "Timestamp": "2026-06-25 09:00:00" },
    { "ID": "n12", "Type": "Event", "Message": "Sports day", "Timestamp": "2026-06-29 07:00:00" }
  ]
};

async function fetchNotifications() {
  try {
    const response = await fetch(API_URL, { timeout: 3000 });
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    return data.notifications;
  } catch (error) {
    console.warn("⚠️ Could not fetch from API, using fallback data. Error:", error.message);
    return DUMMY_NOTIFICATIONS.notifications;
  }
}

function calculateScore(notification) {
  const weight = WEIGHTS[notification.Type] || 0;
  const timestamp = new Date(notification.Timestamp).getTime();
  return { weight, timestamp };
}

function getTopNotifications(notifications, n = 10) {
  const sorted = notifications.sort((a, b) => {
    const scoreA = calculateScore(a);
    const scoreB = calculateScore(b);
    
    // Primary criteria: Weight (descending)
    if (scoreA.weight !== scoreB.weight) {
      return scoreB.weight - scoreA.weight; 
    }
    // Secondary criteria: Recency (descending)
    return scoreB.timestamp - scoreA.timestamp;
  });
  
  return sorted.slice(0, n);
}

async function main() {
  console.log("Fetching notifications...");
  const notifications = await fetchNotifications();
  
  console.log(`\nFound ${notifications.length} notifications. Calculating priority and filtering top 10...`);
  const top10 = getTopNotifications(notifications, 10);
  
  console.log("\n================ PRIORITY INBOX (TOP 10) ================\n");
  top10.forEach((n, index) => {
    console.log(`[${(index + 1).toString().padStart(2, ' ')}] TYPE: ${n.Type.padEnd(10)} | DATE: ${n.Timestamp}`);
    console.log(`     MESSAGE: ${n.Message}`);
    console.log("---------------------------------------------------------");
  });
}

main();
