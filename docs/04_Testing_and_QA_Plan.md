# 4. Testing & Quality Assurance Plan

---

## 4.1 Testing Strategy
1. **Unit Testing (`test/unit/`)**: Verifies deterministic Python logic (e.g., WPM calculation, filler-word regex matching, edge cases in `speech_metrics.py`).
2. **Integration Testing (`test/integration/`)**: Verifies FastAPI application wiring, `/health` endpoint behavior, and OpenAPI schema generation.
3. **Frontend Verification (`src/frontend/`)**:
   - TypeScript typecheck (`tsc --noEmit`) & Next.js production build (`npm run build`).
   - Headless Playwright responsive verification at `375px`, `768px`, and `1440px` checking for zero horizontal overflow.

---

## 4.2 Test Cases Matrix

| Test ID | Scope | Expected Outcome |
| :--- | :--- | :--- |
| **TC-01** | `compute_communication_metrics` with sample transcript | Returns accurate WPM and exact count of filler words (`um`, `like`, `basically`). |
| **TC-02** | `compute_communication_metrics` with empty transcript / 0 duration | Handles division safely (`wpm=0`, `filler_word_count=0`) without exceptions. |
| **TC-03** | `GET /health` via FastAPI | Returns JSON status with `mongodb`, `redis`, and `llm_provider: "cohere"`. |
| **TC-04** | Frontend `npm run build` | Compiles all routes and TypeScript types with exit code `0`. |
| **TC-05** | Responsive layout (`375px`, `768px`, `1440px`) | `document.documentElement.scrollWidth <= window.innerWidth` on all pages. |

---

## 4.3 Running Tests

```bash
python -m unittest discover -s test -v
```
