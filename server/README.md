# Backend Service (`server`)

Node.js + Express + Mongoose + Socket.IO backend for **AI Smart Queue Predictor**.

## Structure

```
server/
├── src/
│   ├── config/        # Environment configuration & MongoDB connection
│   ├── controllers/   # Route request handlers
│   ├── middleware/    # 404 & centralized error handling
│   ├── models/        # Mongoose schemas
│   ├── routes/        # Express API routes (/api/*)
│   ├── services/      # Business logic & external service clients
│   ├── sockets/       # Socket.IO initialization & event handlers
│   ├── utils/         # Shared helpers (ApiError, asyncHandler)
│   ├── app.js         # Express application setup
│   └── server.js      # HTTP server & lifecycle entrypoint
├── .env.example
└── package.json
```

## Local Setup

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Ensure `.env` is configured (see `.env.example`).
3. Make sure MongoDB is running at `MONGODB_URI`.
4. Start the development server:
   ```powershell
   npm run dev
   ```

## Endpoints

- `GET /api/health` — Returns API status, environment, database connection state, and uptime.
