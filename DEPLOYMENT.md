# Deploying Tamil Vanigam (Render Backend + Vercel Frontend)

This project is pre-configured for split deployment:
- **Backend API:** Render (`render.yaml`, `rootDir: server`)
- **Frontend SPA:** Vercel (`client/vercel.json`, Root Directory: `client`)

## Step 1: Push Project to GitHub

```powershell
git init
git add .
git commit -m "Prepare Tamil Vanigam for Render and Vercel deployment"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

## Step 2: Deploy Backend on Render

### Option A — Blueprint (Recommended)
1. Sign in to [Render](https://dashboard.render.com).
2. Click **New → Blueprint** and connect your GitHub repository.
3. Render automatically reads [`render.yaml`](render.yaml) and configures `tamil-vanigam-api` with:
   - Root Directory: `server`
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
   - Node Version: `24.13.0` (built-in `node:sqlite`)
4. Set placeholder values for `APP_URL` and `CORS_ORIGINS` (you will update them after Step 3 with your real Vercel URL).
5. Deploy and copy your live Render backend URL, e.g. `https://tamil-vanigam-api.onrender.com`.
6. Verify it responds at `https://tamil-vanigam-api.onrender.com/api/health`.

### Option B — Manual Web Service
- **Root Directory:** `server`
- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Environment Variables:** see [`server/.env.example`](server/.env.example).

> **Persistence Note:** Render's **Free** tier uses an ephemeral filesystem — SQLite resets when the service restarts or redeploys (demo data auto-seeds on boot). For permanent production data, either attach a **Render Persistent Disk** (`/var/data`) with `DATA_DIR=/var/data` and `UPLOADS_DIR=/var/data/uploads`, or migrate the database to PostgreSQL / Supabase using [`database/postgres_schema.sql`](database/postgres_schema.sql).

## Step 3: Deploy Frontend on Vercel

1. Sign in to [Vercel](https://vercel.com/new) and import the same GitHub repository.
2. Configure the project:
   - **Root Directory:** `client`
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add the environment variable:
   - `VITE_API_URL` = `https://tamil-vanigam-api.onrender.com` *(no trailing slash)*
4. Click **Deploy** and copy your live Vercel URL, e.g. `https://tamil-vanigam.vercel.app`.

## Step 4: Connect CORS & Cookies

Return to your **Render** service → **Environment** and update:
- `APP_URL` = `https://tamil-vanigam.vercel.app`
- `CORS_ORIGINS` = `https://tamil-vanigam.vercel.app` *(comma-separate custom domains if needed)*

Save and trigger a redeploy. Both `HttpOnly; Secure; SameSite=None` cookies and `Authorization: Bearer` tokens are enabled for cross-origin auth between Vercel and Render.
