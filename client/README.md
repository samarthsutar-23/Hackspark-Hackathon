# Frontend Service (`client`)

React + Vite + Tailwind CSS + React Router frontend for **AI Smart Queue Predictor**.

## Structure

```
client/
├── src/
│   ├── components/
│   │   ├── layout/    # Navbar, Sidebar, UserLayout, AdminLayout
│   │   └── ui/        # Reusable SaaS primitives (Badge, Button, Card, PageHeader, StatCard, StatusBadge)
│   ├── hooks/         # Shared React hooks (useSystemStatus)
│   ├── pages/
│   │   ├── admin/     # Admin Dashboard pages
│   │   └── user/      # User Interface pages
│   ├── routes/        # React Router configuration
│   └── services/      # HTTP API & Socket.IO clients
├── .env.example
├── index.html
├── package.json
└── vite.config.js
```

## Local Setup

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Start the Vite development server:
   ```powershell
   npm run dev
   ```
3. Open in your browser:
   - User Interface: `http://localhost:5173/`
   - Admin Dashboard: `http://localhost:5173/admin`
