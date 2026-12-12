# Deployment Guide (MongoDB Atlas + Render + Vercel)

## 1. MongoDB Atlas Setup
1. Create a free M0 cluster in MongoDB Atlas.
2. Add a database user and whitelist `0.0.0.0/0` (or Render outbound IPs) under Network Access.
3. Copy the connection string: `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/skillbridge_ai?retryWrites=true&w=majority`.

## 2. Backend Deployment on Render
1. Push this repository to GitHub.
2. Create a new **Web Service** on Render (or use the included `render.yaml` Blueprint):
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Set Environment Variables in Render Dashboard:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your MongoDB Atlas URI>`
   - `JWT_SECRET=<strong 32+ char random secret>`
   - `GEMINI_API_KEY=<your Google AI Studio Gemini API key>`
   - `FRONTEND_URL=https://<your-vercel-app>.vercel.app`
   - `CRON_ENABLED=true`
4. Run the one-time seed command via Render Shell:
   ```bash
   npm run seed
   ```

## 3. Frontend Deployment on Vercel
1. Import the GitHub repository in Vercel.
2. Set **Root Directory** to `frontend` (`frontend/vercel.json` handles SPA routing).
3. Framework Preset: **Vite** (`npm run build`, output `dist`).
4. Set Environment Variable:
   - `VITE_API_BASE_URL=https://<your-render-backend>.onrender.com/api`
5. Redeploy and verify `/api/health` returns `dbConnected: true` and `geminiConfigured: true`.
