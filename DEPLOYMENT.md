# Deployment & CI/CD Guide (Cloudflare + Render)

This repository includes:
- **GitHub Actions CI**: `.github/workflows/ci.yml` (Python compile + unit tests, Next.js TypeScript + production build)
- **GitHub Actions CD**: `.github/workflows/deploy.yml` (deploys backend to Render via Deploy Hook and frontend to Cloudflare)
- **Cloudflare Config**: `src/frontend/wrangler.toml`

---

## 1. Deploy Backend on Render (Standard Web Service — No Blueprint)

1. Push your repository to GitHub.
2. In **Render Dashboard**, click **New + -> Web Service** and connect your GitHub repository.
3. Configure the service settings:
   - **Name**: `interviewai-api`
   - **Language / Runtime**: `Python 3`
   - **Branch**: `main`
   - **Root Directory**: *(leave blank — repo root, so both `src/backend` and `src/ai_engine` are accessible)*
   - **Build Command**: `pip install -r src/backend/requirements.txt`
   - **Start Command**: `cd src/backend && uvicorn main:app --host 0.0.0.0 --port $PORT --workers 2`
   - **Health Check Path**: `/health/ready`
4. Add **Environment Variables**:
   - `APP_ENV` = `production`
   - `DEBUG` = `false`
   - `MONGODB_URI` = *(your MongoDB Atlas connection string)*
   - `MONGODB_DB_NAME` = `interviewai`
   - `REDIS_URL` = *(your Upstash / Render Redis URL)*
   - `COHERE_API_KEY` = *(your Cohere API key)*
   - `COHERE_MODEL` = `command-a-03-2025`
   - `COHERE_EMBED_MODEL` = `embed-english-v3.0`
   - `JWT_SECRET_KEY` = *(generate a strong random secret)*
   - `JWT_ALGORITHM` = `HS256`
   - `ACCESS_TOKEN_EXPIRE_MINUTES` = `1440`
   - `CORS_ORIGINS` = `https://<your-cloudflare-app>.pages.dev`
   - `FRONTEND_URL` = `https://<your-cloudflare-app>.pages.dev`
   - `SMTP_HOST` = `smtp.gmail.com`
   - `SMTP_PORT` = `587`
   - `SMTP_USER` = *(your email)*
   - `SMTP_PASSWORD` = *(your app password)*
   - `SMTP_FROM_EMAIL` = *(your email)*
5. Click **Create Web Service** and copy your live Render URL (e.g., `https://interviewai-api.onrender.com`).

---

## 2. Deploy Frontend on Cloudflare (`src/frontend`)

1. In **Cloudflare Dashboard -> Workers & Pages -> Create -> Pages -> Connect to Git**, select your repository.
2. Configure the build:
   - **Root directory**: `src/frontend`
   - **Build command**: `npm run build`
   - **Build output directory**: `.next`
3. Add Environment Variable in Cloudflare:
   - `NEXT_PUBLIC_API_URL` = `https://interviewai-api.onrender.com`
4. Deploy and copy your live Cloudflare URL (`https://<your-cloudflare-app>.pages.dev`), then ensure it is set in Render's `CORS_ORIGINS` and `FRONTEND_URL`.

---

## 3. Automated GitHub Actions CI/CD Secrets

In your GitHub repository **Settings -> Secrets and variables -> Actions**:

- **Secrets**:
  - `RENDER_DEPLOY_HOOK_URL`: Copy from Render Service **Settings -> Deploy Hook**.
  - `CLOUDFLARE_API_TOKEN`: Cloudflare API token with **Cloudflare Pages: Edit** permission.
  - `CLOUDFLARE_ACCOUNT_ID`: Your Cloudflare Account ID.
- **Variables**:
  - `NEXT_PUBLIC_API_URL`: Your live Render backend URL (`https://interviewai-api.onrender.com`).
