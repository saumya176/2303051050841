# Stage 1

## REST API Design for Notifications

To support the core actions of the notification platform (fetching notifications and marking them as read), we will expose the following REST API endpoints. 

### 1. Fetch Notifications
**Endpoint:** `GET /api/v1/notifications`
**Description:** Fetches all notifications for the authenticated user, supporting pagination.
**Headers:**
```json
{
  "Authorization": "Bearer <JWT_TOKEN>"
}
```
**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "notifications": [
      {
        "id": "uuid-1234",
        "type": "Result",
        "message": "Your Mid-Sem grades have been published.",
        "isRead": false,
        "createdAt": "2026-04-22T17:51:30Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 5
    }
  }
}
```

### 2. Mark Notification as Read
**Endpoint:** `PATCH /api/v1/notifications/:id/read`
**Description:** Marks a specific notification as read.
**Headers:**
```json
{
  "Authorization": "Bearer <JWT_TOKEN>"
}
```
**Response (200 OK):**
```json
{
  "success": true,
  "message": "Notification marked as read"
}
```

### Real-Time Mechanism
For real-time updates, **WebSockets** (e.g., via Socket.io) is the recommended mechanism. When a student logs in, a persistent WebSocket connection is established. The server can push new notifications instantly without the client needing to poll. Alternatively, **Server-Sent Events (SSE)** could be used as notifications are primarily a one-way stream from server to client.

---

# Stage 2

## Persistent Storage Suggestion
I suggest using **PostgreSQL** as the primary persistent storage. Although MongoDB (NoSQL) is flexible for arbitrary notification payloads, PostgreSQL provides strong ACID guarantees, structured schema enforcement, and powerful indexing mechanisms. We can utilize PostgreSQL's `JSONB` column type if we need schema flexibility for notification metadata in the future.

## Database Schema
```sql
CREATE TYPE notification_type AS ENUM ('Event', 'Result', 'Placement');

CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id INT NOT NULL,
    type notification_type NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## Data Volume Problems & Solutions
As the data volume grows to millions of rows, the following issues will arise:
1. **Slow Queries:** `SELECT` queries to fetch notifications will become slow due to large table scans.
   - *Solution:* Add composite indexes (e.g., on `student_id` and `created_at`).
2. **Storage Costs & Index Bloat:** Storing years of historical notifications will consume massive disk space and degrade index performance.
   - *Solution:* Table Partitioning by date (e.g., monthly partitions) and implementing a data retention policy (archiving/deleting notifications older than 6 months).

## Queries
**Fetch unread notifications for a user:**
```sql
SELECT * FROM notifications 
WHERE student_id = 1042 AND is_read = false 
ORDER BY created_at DESC 
LIMIT 20;
```

**Insert new notification:**
```sql
INSERT INTO notifications (student_id, type, message) 
VALUES (1042, 'Result', 'Mid-sem marks published.');
```

---

# Stage 3

## Query Analysis
```sql
SELECT * FROM notifications WHERE studentId = 1042 AND isRead = false ORDER BY createdAt DESC;
```
**Is the query accurate?**
Yes, it correctly fetches all unread notifications for a specific student, sorted by newest first.

**Why is it slow?**
In a table with 5 million records, without proper indexing, this query performs a sequential/full table scan, checking every row to see if it matches `studentId` and `isRead`. Additionally, the database has to perform an expensive in-memory sort for the `ORDER BY createdAt DESC` clause.

**What to change and computation cost:**
We should add a composite index on `(studentId, isRead, createdAt DESC)`.
With this index, the database can instantly locate the unread notifications for a specific student and traverse the index structure which is already sorted by date. The computation cost drops from `O(N)` (table scan + sort) to `O(log N + K)` (B-Tree traversal, where K is the number of results).

**Is indexing every column effective?**
No, this is terrible advice. 
- **Why:** Every index incurs a write penalty. During `INSERT` or `UPDATE` operations, the database must update all corresponding indexes, slowing down write performance significantly. Furthermore, indexes consume memory and disk space. Columns like `message` should almost never be indexed this way. Indexes should be highly targeted based on query patterns.

## Placement Notifications Query
```sql
SELECT DISTINCT studentId 
FROM notifications 
WHERE notificationType = 'Placement' 
AND createdAt >= NOW() - INTERVAL '7 days';
```

---

# Stage 4

## Problem Overview
Fetching notifications on every page load overwhelms the database. This is highly inefficient because a user might navigate across 10 pages in a minute, executing 10 identical database queries for data that hasn't changed.

## Solutions & Tradeoffs

1. **Caching Layer (Redis)**
   We can cache the unread notification payload (or just the unread count if the UI only needs a badge) in an in-memory datastore like Redis. 
   - *Pros:* Massive reduction in database read load. Redis returns data in sub-milliseconds.
   - *Cons:* Adds infrastructure complexity. We must ensure cache invalidation happens correctly whenever a new notification is generated or a notification is marked as read (Eventual Consistency).

2. **Real-time Push (WebSockets/SSE) + Client-side State Management**
   Instead of the client fetching on page load, the frontend holds the notifications in a global state store (like Redux, Context, or Zustand). When a new notification is created, the server pushes it via WebSockets.
   - *Pros:* Zero database polling queries on page navigation. Instant real-time UX.
   - *Cons:* Requires maintaining persistent WebSocket connections, which can be challenging to scale (requires sticky sessions or a pub/sub backplane like Redis Pub/Sub).

3. **Debouncing / Stale-While-Revalidate (SWR)**
   If caching on the server is not immediately possible, the frontend can be optimized using a library like React Query or SWR, which caches the API response locally in the browser for a defined TTL (Time To Live), preventing duplicate API calls on rapid page navigations.
   - *Pros:* Very easy to implement. Zero backend infrastructure changes.
   - *Cons:* Doesn't solve the issue if users are logging in fresh, but solves the "page load" navigation spam.

**Recommended Strategy:** 
Implement an API Gateway/Server-side cache using Redis for the `/notifications` endpoint, combined with a WebSocket push mechanism to invalidate the cache and notify the client when new data arrives.

---

# Stage 5

## Shortcomings of the Pseudocode
1. **Synchronous and Blocking:** The loop iterates over 50,000 students sequentially. If `send_email`, `save_to_db`, and `push_to_app` take just 100ms combined per user, the function will take 5000 seconds (~1.4 hours) to complete, blocking the main thread or timing out the HTTP request.
2. **Lack of Fault Tolerance (No Retries):** If the email API goes down or rate-limits us (as seen in the logs where it failed midway), the script crashes. The remaining users never get processed.
3. **Lack of Atomicity:** If `send_email` succeeds but `save_to_db` fails, the user gets an email but has no record of the notification in the app, leading to an inconsistent state.

## Redesign Strategy
The process of saving to the DB and sending emails should **NOT** happen synchronously together in a tight loop. Instead, they should be decoupled using an Event-Driven Architecture with Message Queues (e.g., RabbitMQ, Kafka, AWS SQS) or Background Workers (e.g., Celery, BullMQ).
- **Why:** 
  1. The DB insert is critical for system state and should be fast (using bulk inserts).
  2. Emails are external API calls, highly prone to network latency and failures, and should be processed asynchronously with automatic retries via a queue.

## Revised Pseudocode

```python
# API Controller / Entry Point
function notify_all(student_ids: array, message: string):
    # 1. Bulk insert to DB immediately (Fast, one query)
    bulk_save_to_db(student_ids, message)
    
    # 2. Push tasks to a Message Queue for async processing
    for student_id in student_ids:
        enqueue_notification_task(student_id, message)
    
    return "Notifications are being processed in the background"

# Background Worker Process (Consumes from Message Queue)
function process_notification_job(student_id, message):
    try:
        send_email(student_id, message)
    except EmailAPIException:
        # Puts the job back in the queue to try again later
        requeue_task_with_exponential_backoff(student_id, message)
        
    try:
        push_to_app(student_id, message)
    except PushAPIException:
        pass # Log failure, potentially retry
```

---

# Stage 6

## Priority Inbox Approach
To maintain the top 10 most important unread notifications efficiently:
1. **Weighting Mechanism:** We assign a base weight to each type: `Placement (100)`, `Result (50)`, `Event (10)`.
2. **Recency Factor:** We add a time-based decay or bonus to the base weight. For example, a newer notification gets a higher score modifier. Alternatively, we sort primarily by weight, and secondarily by timestamp (descending).
3. **Efficient Maintenance (Algorithm):** Instead of sorting the entire array of notifications every time (which is `O(N log N)`), we can maintain a **Min-Heap (Priority Queue)** of size `k=10`. 
   - As we stream/iterate through notifications, if the current notification's score is higher than the minimum score in our heap, we pop the root and push the new notification. 
   - This keeps the time complexity to `O(N log k)`. For maintaining state as new notifications stream in over time, pushing to a size 10 heap is essentially `O(1)`.

The implementation code is provided in the `stage6.js` file in the repository.
