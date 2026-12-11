<<<<<<< HEAD
# QueueSense AI — Smart Queue Prediction & Virtual Token Management Platform

A full-stack, AI-powered queue prediction, virtual token booking, and real-time queue orchestration platform.

## Architecture Overview

```
ai-smart-queue-predictor/
├── client/        # React + Vite + Tailwind CSS + Recharts + Socket.IO Client
├── server/        # Node.js + Express + Mongoose + JWT + Socket.IO
├── ml-service/    # Python + FastAPI + Scikit-learn + XGBoost + Pandas
└── simulation/    # Queue traffic & arrival simulation workspace
```

## Key Features

- **Public Landing & Venue Discovery (`/`)**: Search by venue, location, category (`Hospitals`, `Banks`, `Restaurants`, `College Offices`), and travel time to compare current wait vs. AI-predicted wait at arrival.
- **Virtual Token Booking & QR Check-In**: Book tokens with duplicate-booking prevention, unique token IDs (`#A-042`), QR check-in codes, and status lifecycle (`Booked`, `Waiting`, `Approaching`, `Called`, `In Service`, `Completed`, `Cancelled`, `No Show`).
- **Live Virtual Token Tracker (`/tracker`)**: Circular AI wait-time ring with evaluated confidence & MAE, people ahead list, 4-stage timeline, and dynamic **Smart Turn Alerts** (reschedule/cancel support).
- **Predictive Arrival Simulator**: Interactive travel-time slider powered by the FastAPI ML service.
- **AI Crowd Forecast (`/forecast`)**: Hourly (Today / Tomorrow / Custom Date) and Weekly forecasts highlighting the least crowded visit window.
- **Business / Admin Dashboard (`/admin`)**: Role-protected queue dispatch (Call Next, Complete, Skip, Transfer), counter pause/resume/creation, analytics charts (hourly trends, predicted vs actual, counter utilization), and ML model retraining.
- **Real-Time Sync**: Socket.IO pushes live queue, token, and in-app notification updates without page refreshes.

## Running Services Locally

Open three separate terminals inside `ai-smart-queue-predictor/`:

### 1. Start the Python ML Service (`ml-service`)

```powershell
cd ml-service
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```

- Health check: `http://127.0.0.1:8000/api/v1/health`
- Swagger UI: `http://127.0.0.1:8000/docs`

### 2. Start the Backend API (`server`)

```powershell
cd server
npm run dev
```

- Runs on `http://localhost:5000` (`GET http://localhost:5000/api/health`).
- Connects to `MONGODB_URI` in `server/.env`. In development, if no local MongoDB daemon is running, it falls back to a clearly labeled in-memory store and seeds demo venues, counters, queues, accounts, and tokens (including `#A-042`).

### 3. Start the Frontend (`client`)

```powershell
cd client
npm run dev
```

- Runs on `http://localhost:5173`

## Demo Credentials

Password for all demo accounts: `Demo@1234`

- **User:** `user@queuesense.ai`
- **Staff:** `staff@queuesense.ai`
- **Admin:** `admin@queuesense.ai`
=======
# Hackspark-Hackathon
This repository for AI based queue Management project
>>>>>>> 8bae3cd961268e33e5db0e0f780ee5ed5d1fc321
