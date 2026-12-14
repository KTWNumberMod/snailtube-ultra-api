import express, { type ErrorRequestHandler } from "express";
import type Database from "better-sqlite3";

type UserRow = {
  id: number;
  username: string;
  display_name: string;
  subscriber_count: number;
};

type VideoRow = {
  id: number;
  title: string;
  description: string;
  video_url: string;
  thumbnail_url: string | null;
  published_at: string;
  views: number;
};

function readPositiveInteger(value: unknown, fallback: number): number | null {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^[1-9]\\d*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

export function createApp(db: Database.Database) {
  const app = express();

  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/v1/users/:username", (req, res) => {
    const user = db
      .prepare(
        `SELECT
           users.id,
           users.username,
           users.display_name,
           (SELECT COUNT(*) FROM subscriptions
             WHERE subscriptions.channel_id = users.id) AS subscriber_count
         FROM users
         WHERE users.username = ?`,
      )
      .get(req.params.username) as UserRow | undefined;

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const videoCount = (
      db
        .prepare("SELECT COUNT(*) AS count FROM videos WHERE user_id = ?")
        .get(user.id) as { count: number }
    ).count;

    res.json({
      data: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        subscriberCount: user.subscriber_count,
        videoCount,
      },
    });
  });

  app.get("/api/v1/users/:username/videos", (req, res) => {
    const user = db
      .prepare("SELECT id FROM users WHERE username = ?")
      .get(req.params.username) as { id: number } | undefined;

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const page = readPositiveInteger(req.query.page, 1);
    const limit = readPositiveInteger(req.query.limit, 20);
    if (page === null || limit === null || limit > 100) {
      res.status(400).json({
        error: "page must be a positive integer and limit must be between 1 and 100",
      });
      return;
    }

    const offset = (page - 1) * limit;
    if (!Number.isSafeInteger(offset)) {
      res.status(400).json({ error: "page is too large" });
      return;
    }

    const videos = db
      .prepare(
        `SELECT id, title, description, video_url, thumbnail_url, published_at, views
         FROM videos
         WHERE user_id = ?
         ORDER BY published_at DESC, id DESC
         LIMIT ? OFFSET ?`,
      )
      .all(user.id, limit, offset) as VideoRow[];
    const total = (
      db
        .prepare("SELECT COUNT(*) AS count FROM videos WHERE user_id = ?")
        .get(user.id) as { count: number }
    ).count;

    res.json({
      data: videos.map((video) => ({
        id: video.id,
        title: video.title,
        description: video.description,
        videoUrl: video.video_url,
        thumbnailUrl: video.thumbnail_url,
        publishedAt: video.published_at,
        views: video.views,
      })),
      pagination: { page, limit, total },
    });
  });

  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found" });
  });

  const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  };
  app.use(handleError);

  return app;
}
