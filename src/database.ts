import Database from "better-sqlite3";

export function initializeDatabase(
  db: Database.Database,
  seedDemoData = true,
): void {
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS videos (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      video_url TEXT NOT NULL,
      thumbnail_url TEXT,
      published_at TEXT NOT NULL,
      views INTEGER NOT NULL DEFAULT 0 CHECK (views >= 0)
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      subscriber_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      channel_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (subscriber_id, channel_id),
      CHECK (subscriber_id != channel_id)
    );

    CREATE INDEX IF NOT EXISTS videos_user_published
      ON videos(user_id, published_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS subscriptions_channel
      ON subscriptions(channel_id);
  `);

  if (!seedDemoData) {
    return;
  }

  const existingUsers = db
    .prepare("SELECT COUNT(*) AS count FROM users")
    .get() as { count: number };
  if (existingUsers.count > 0) {
    return;
  }

  const seed = db.transaction(() => {
    const insertUser = db.prepare(
      "INSERT INTO users (username, display_name) VALUES (?, ?)",
    );
    const creator = insertUser.run("demo_creator", "Demo Creator").lastInsertRowid;
    const subscriberIds: number[] = [];

    for (let index = 1; index <= 25; index += 1) {
      subscriberIds.push(
        Number(
          insertUser.run(
            `demo_subscriber_${String(index).padStart(2, "0")}`,
            `Demo Subscriber ${index}`,
          ).lastInsertRowid,
        ),
      );
    }

    const subscribe = db.prepare(
      "INSERT INTO subscriptions (subscriber_id, channel_id) VALUES (?, ?)",
    );
    for (const subscriberId of subscriberIds) {
      subscribe.run(subscriberId, Number(creator));
    }

    const insertVideo = db.prepare(
      `INSERT INTO videos
        (user_id, title, description, video_url, thumbnail_url, published_at, views)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    insertVideo.run(
      creator,
      "Welcome to SnailTube Ultra",
      "A sample video from the demo creator.",
      "https://example.com/videos/welcome.mp4",
      "https://example.com/images/welcome.jpg",
      "2025-01-02T12:00:00.000Z",
      120,
    );
    insertVideo.run(
      creator,
      "Building a tiny garden",
      "Another example video.",
      "https://example.com/videos/garden.mp4",
      "https://example.com/images/garden.jpg",
      "2025-01-01T12:00:00.000Z",
      85,
    );
  });

  seed();
}
