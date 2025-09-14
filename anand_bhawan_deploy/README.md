ANAND BHAWAN - Deployable scaffold
=================================

This ZIP contains two folders: `frontend/` (Vite + React) and `backend/` (Node + Express + Mongoose).
It is a minimal full-stack scaffold built for quick deployment.

Quick start (development)
-------------------------
Backend:
  cd backend
  npm install
  copy .env.example to .env and fill MONGO_URI and JWT_SECRET
  npm run dev

Frontend:
  cd frontend
  npm install
  create a file .env with VITE_API_BASE_URL=http://localhost:4000
  npm run dev

Deployment (recommended)
- Push repo to GitHub
- Deploy backend on Railway or Render (use backend folder)
- Deploy frontend on Vercel (use frontend folder) and set VITE_API_BASE_URL to your backend URL
- Call POST /api/seed on your backend to create admin + rooms + staff (seed password set in .env)

Notes:
- Password hashing in backend uses a simple sha256 for demo; replace with bcrypt in production.
- Use a strong JWT_SECRET and enable HTTPS in production.
