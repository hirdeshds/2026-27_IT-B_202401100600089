/**
 * API Client & Token Security Notes:
 * - The frontend is statically exported (`output: "export"`) on Cloudflare Pages
 *   (`interviewgo.pages.dev`) and calls a cross-origin FastAPI backend on Render.
 * - Cross-site HttpOnly cookies (`SameSite=None; Secure`) are blocked by Safari ITP
 *   and third-party cookie restrictions without a shared parent domain/reverse proxy.
 * - Practical mitigations applied here:
 *   1. Strict 3-part JWT format validation before storing/attaching.
 *   2. Automatic token purge on 401 (handles expired/revoked tokens immediately).
 *   3. Relative-path enforcement so Authorization is only sent to API_BASE.
 */

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000";

const TOKEN_KEY = "interviewai-token";
const JWT_SHAPE_RE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(TOKEN_KEY);
  if (!raw || !JWT_SHAPE_RE.test(raw)) {
    if (raw) localStorage.removeItem(TOKEN_KEY);
    return null;
  }
  return raw;
}

export function setAuthToken(token: string): void {
  if (typeof window === "undefined") return;
  if (!JWT_SHAPE_RE.test(token)) return;
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearAuthToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
}

function friendlyStatusMessage(status: number, serverDetail?: string): string {
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You do not have permission to perform this action.";
  if (status === 404) return "We could not find what you were looking for.";
  if (status === 429) return "Too many requests. Please wait a moment and try again.";
  if (status >= 500) return "Something went wrong on our end. Please try again shortly.";
  if (serverDetail && serverDetail.length < 140 && !serverDetail.includes("Traceback")) {
    return serverDetail;
  }
  return "Unable to complete your request. Please try again.";
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (!path.startsWith("/")) {
    throw new Error("Invalid API request path.");
  }

  const token = getAuthToken();
  const headers = new Headers(options.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error("Unable to connect to the server. Please check your internet connection and try again.");
  }

  if (res.status === 401) {
    clearAuthToken();
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(friendlyStatusMessage(res.status, err?.detail));
  }
  return res.json() as Promise<T>;
}
