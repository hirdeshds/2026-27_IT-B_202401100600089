# LiveKit Cloud Real-Time Audio Infrastructure (Phase 3A)

## 1. Architecture & Request Flow

InterviewAI Phase 3A integrates **LiveKit Cloud** for authenticated real-time WebRTC microphone audio streaming while keeping the interview lifecycle, ownership checks, and evaluation pipeline owned by the FastAPI backend.

```text
Candidate Browser (Next.js)
  │
  │ 1. POST /api/livekit/token  { session_id }
  │    Header: Authorization: Bearer <InterviewAI JWT>
  ▼
FastAPI Backend (/api/livekit/token)
  ├─ Verify JWT & token_version (get_current_user)
  ├─ Verify interview exists & belongs to user
  ├─ Verify state in {CREATED, IN_PROGRESS} & not expired
  ├─ Enforce Redis rate limit (15 req / 60s, fail-closed)
  ├─ Ensure deterministic room exists: interview-<session_id>
  └─ Issue short-lived least-privilege LiveKit JWT (TTL: 900s)
  │
  │ 2. Return { url, token, room_name, identity, expires_at, ttl_seconds }
  ▼
Candidate Browser (livekit-client + @livekit/components-react)
  ├─ Connect to LiveKit Cloud WSS URL with token (kept in memory only)
  ├─ Request browser microphone permission
  ├─ Publish microphone audio track & monitor live level
  └─ Cleanly disconnect on user action or component unmount
```

## 2. Environment Variables

Configure these exclusively on the **backend** (`src/backend/.env` locally, or Render Environment Variables in production):

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `LIVEKIT_URL` | Yes | `""` | LiveKit Cloud WebSocket URL (`wss://<project>.livekit.cloud`) |
| `LIVEKIT_API_KEY` | Yes | `""` | LiveKit Cloud API Key |
| `LIVEKIT_API_SECRET` | Yes | `""` | LiveKit Cloud API Secret (never exposed to frontend) |
| `LIVEKIT_TOKEN_TTL_SECONDS` | No | `900` | Access token lifetime in seconds (clamped 60–3600) |
| `LIVEKIT_MAX_PARTICIPANTS` | No | `4` | Maximum participants allowed per interview room |

No LiveKit credentials are required in Cloudflare Pages (`src/frontend`); the frontend receives short-lived room tokens dynamically from `POST /api/livekit/token`.

## 3. Creating a LiveKit Cloud Project

1. Sign in to [LiveKit Cloud](https://cloud.livekit.io) and create a new project (e.g., `interviewai-prod`).
2. Open **Project Settings → Keys** and generate an API key pair.
3. Copy the **WebSocket URL** (`wss://...livekit.cloud`), **API Key**, and **API Secret**.
4. Add `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` to:
   - Local development: `src/backend/.env`
   - Production: Render Web Service → **Environment** → **Environment Variables**, then redeploy.

## 4. Security & Permission Model

- **Server-derived room & identity**: Room names are always `interview-<session_id>` and participant identities are `candidate-<user_id>`. Client-supplied room names or identities are never accepted.
- **Least-privilege grants**: Tokens only permit `room_join=True`, `can_publish=True` (restricted to `microphone` when supported), `can_subscribe=True`, `can_publish_data=False`, `room_admin=False`, `room_create=False`.
- **No client token persistence**: LiveKit access tokens are held in React memory only and are never written to `localStorage`, `sessionStorage`, or logs.
- **Fail-safe when unconfigured**: If LiveKit env vars are omitted, the backend starts normally and `POST /api/livekit/token` returns `503 Service Unavailable`.

## 5. Troubleshooting

- **`503 Real-time audio room is not configured.`**: Ensure `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` are set in `src/backend/.env` (or Render) and restart the backend.
- **Microphone Permission Denied**: Browser blocked mic access. Allow microphone permissions for the site origin (HTTPS required outside `localhost`) or continue in text mode.
- **`409` on Token Request**: The interview session is already `COMPLETED`, `CANCELLED`, `EXPIRED`, or `EVALUATING`. Start a new interview session.
