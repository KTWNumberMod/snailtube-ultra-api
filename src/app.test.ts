import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import Database from "better-sqlite3";
import request from "supertest";
import { createApp } from "./app.js";
import { initializeDatabase } from "./database.js";

const db = new Database(":memory:");
initializeDatabase(db, false);

const creatorId = Number(
  db
    .prepare("INSERT INTO users (username, display_name) VALUES (?, ?)")
    .run("test_creator", "Test Creator").lastInsertRowid,
);
const subscriberId = Number(
  db
    .prepare("INSERT INTO users (username, display_name) VALUES (?, ?)")
    .run("test_subscriber", "Test Subscriber").lastInsertRowid,
);
db.prepare("INSERT INTO subscriptions (subscriber_id, channel_id) VALUES (?, ?)")
  .run(subscriberId, creatorId);
const insertVideo = db.prepare(
  `INSERT INTO videos
    (user_id, title, description, video_url, published_at, views)
   VALUES (?, ?, ?, ?, ?, ?)`,
);
insertVideo.run(creatorId, "First", "Older", "https://example.com/1.mp4", "2025-01-01", 10);
insertVideo.run(creatorId, "Second", "Newer", "https://example.com/2.mp4", "2025-01-02", 20);

const app = createApp(db);
let server: ReturnType<typeof app.listen>;

before(() => {
  server = app.listen(0);
});

after(() => {
  server.close();
  db.close();
});

test("user profile includes a live subscriber count and video count", async () => {
  const response = await request(server).get("/api/v1/users/test_creator");

  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data, {
    id: creatorId,
    username: "test_creator",
    displayName: "Test Creator",
    subscriberCount: 1,
    videoCount: 2,
  });
});

test("video list is newest first and paginated", async () => {
  const response = await request(server)
    .get("/api/v1/users/test_creator/videos")
    .query({ page: 1, limit: 1 });

  assert.equal(response.status, 200);
  assert.equal(response.body.data.length, 1);
  assert.equal(response.body.data[0].title, "Second");
  assert.deepEqual(response.body.pagination, { page: 1, limit: 1, total: 2 });
});

test("unknown users and invalid pagination return client errors", async () => {
  const missingUser = await request(server).get("/api/v1/users/missing");
  const invalidPage = await request(server)
    .get("/api/v1/users/test_creator/videos")
    .query({ page: 0 });

  assert.equal(missingUser.status, 404);
  assert.equal(invalidPage.status, 400);
});
