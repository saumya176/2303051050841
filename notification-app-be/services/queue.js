// Mock queue to bypass Redis requirement for testing
const notificationQueue = {
  addBulk: async (jobs) => {
    console.log(`[Mock Queue] Added ${jobs.length} jobs to queue`);
    
    // Process them asynchronously like a real worker
    setTimeout(() => {
        jobs.forEach(job => {
          console.log(`[Mock Worker] Email and Push sent to student ${job.data.studentId}`);
        });
    }, 1000);
  }
};

module.exports = {
  notificationQueue,
};
