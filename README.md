# SnailTube Ultra API

A small TypeScript REST API for reading creator profiles, subscriber counts, and videos. It uses Express and SQLite and seeds a demo creator on first start.

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

The server listens on `http://localhost:3000` by default. The database is created at `./data/snailtube.sqlite`.

## Endpoints

### `GET /health`

Returns `{ "status": "ok" }`.

### `GET /api/v1/users/:username`

Returns creator profile information and the current subscriber/video counts:

```json
{
  "data": {
    "id": 1,
    "username": "demo_creator",
    "displayName": "Demo Creator",
    "subscriberCount": 25,
    "videoCount": 2
  }
}
```

### `GET /api/v1/users/:username/videos?page=1&limit=20`

Returns the creator's newest videos first. `page` defaults to `1`; `limit` defaults to `20` and must be between `1` and `100`.

```json
{
  "data": [
    {
      "id": 1,
      "title": "Welcome to SnailTube Ultra",
      "description": "A sample video from the demo creator.",
      "videoUrl": "https://example.com/videos/welcome.mp4",
      "thumbnailUrl": "https://example.com/images/welcome.jpg",
      "publishedAt": "2025-01-02T12:00:00.000Z",
      "views": 120
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 2
  }
}
```

Try the demo:

```bash
curl http://localhost:3000/api/v1/users/demo_creator
curl "http://localhost:3000/api/v1/users/demo_creator/videos?page=1&limit=10"
```

The API is read-only. Add or update records in SQLite using an administrative tool; subscriber counts are calculated from the `subscriptions` table, not a manually maintained counter. The initial demo data is inserted only when the database has no users.

## Verify

```bash
npm test
npm run build
```
