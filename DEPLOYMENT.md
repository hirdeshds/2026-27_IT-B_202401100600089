# Deployment & CI/CD Guide (Cloudflare + Render)

This repository includes:
- **GitHub Actions CI**: `.github/workflows/ci.yml` (Python compile + unit tests, Next.js TypeScript + production build)
- **GitHub Actions CD**: `.github/workflows/deploy.yml` (deploys backend to Render and frontend to Cloudflare)
- **Render Blueprint**: `render.yaml`
- **Cloudflare Config**: `src/frontend/wrangler.toml`

---

## 1. Deploy Backend on Render (`src/backend` + `src/ai_engine`)

1. Push your repository to GitHub.
2. In **Render Dashboard**, click **New + -> Blueprint** and select this repository (`render.yaml` is detected automatically).
3. Fill in the prompted environment variables:
   - `MONGODB_URI`: Your **MongoDB Atlas** connection string.
   - `REDIS_URL`: Your **Upstash** or **Render Redis** URL (`rediss://...` or `redis://...`).
   - `COHERE_API_KEY`: Your Cohere API key.
   - `CORS_ORIGINS`: Your Cloudflare frontend URL (e.g. `https://interviewai-frontend.pages.dev`).
   - `FRONTEND_URL`: Same frontend URL (`https://interviewai-frontend.pages.dev`) for password-reset links.
   - `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`: Your email credentials (e.g., Gmail App Password).
4. Render automatically uses `healthCheckPath: /health/ready` for **zero-downtime rolling deploys**.
5. Copy your live Render URL (e.g., `https://interviewai-api.onrender.com`).

---

## 2. Deploy Frontend on Cloudflare (`src/frontend`)

1. In **Cloudflare Dashboard -> Workers & Pages -> Create -> Pages -> Connect to Git**, select your repository.
2. Configure the build:
   - **Root directory**: `src/frontend`
   - **Build command**: `npm run build`
   - **Build output directory**: `.next`
3. Add Environment Variable in Cloudflare:
   - `NEXT_PUBLIC_API_URL` = `https://interviewai-api.onrender.com`
4. Deploy and copy your live Cloudflare URL (`https://interviewai-frontend.pages.dev`), then ensure it is set in Render's `CORS_ORIGINS` and `FRONTEND_URL`.

---

## 3. Automated GitHub Actions CI/CD Secrets

In your GitHub repository **Settings -> Secrets and variables -> Actions**:

- **Secrets**:
  - `RENDER_DEPLOY_HOOK_URL`: Copy from Render Service **Settings -> Deploy Hook**.
  - `CLOUDFLARE_API_TOKEN`: Cloudflare API token with **Cloudflare Pages: Edit** permission.
  - `CLOUDFLARE_ACCOUNT_ID`: Your Cloudflare Account ID.
- **Variables**:
  - `NEXT_PUBLIC_API_URL`: Your live Render backend URL (`https://interviewai-api.onrender.com`).
