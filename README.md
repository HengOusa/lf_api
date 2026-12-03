# l_f_api — Node.js + Express + Supabase + Vercel

JSON email/password authentication API (port of the Laravel `php-open-source-saver/jwt-auth` version).
Same endpoints, same response envelope, same status codes. Use HTTPS in production (Vercel does this for you).

## 1. Supabase setup
1. Create a project at https://supabase.com.
2. SQL Editor → paste `supabase/schema.sql` → Run.
3. Project Settings → API → copy the **Project URL** and the **service_role / secret key**.
   The service key bypasses RLS: it belongs only in server env vars, never in the Flutter app.

## 2. Run locally
```bash
npm install
cp .env.example .env        # fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, JWT_SECRET
npm run dev                 # http://127.0.0.1:8000
```
Generate the secret (equivalent of `php artisan jwt:secret`), one per environment:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

## 3. Deploy to Vercel
```bash
git init && git add . && git commit -m "init"   # push to GitHub, then Import Project on vercel.com
```
Or with the CLI: `npm i -g vercel && vercel --prod`.

In Vercel → Project → Settings → Environment Variables, add (Production, plus Preview if needed):
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`, and optionally `JWT_TTL_MINUTES`,
`JWT_REFRESH_TTL_MINUTES`, `CORS_ORIGIN`. Redeploy after changing variables.
Your public base URL is `https://<project>.vercel.app`.
(If a *preview* URL asks for a Vercel login, that's Deployment Protection; the production domain is public.)

## Endpoints
| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | – | Register, returns token (201) |
| POST | `/api/auth/login` | – | Sign in, returns token (200) |
| POST | `/api/auth/logout` | Bearer | Revoke current token |
| POST | `/api/auth/refresh` | Bearer or `refresh_token` field | Rotate token (works on expired token within 30 days of first issuance) |
| GET | `/api/auth/me` | Bearer | Current user in `data.user` |

## Try it
```bash
BASE=http://127.0.0.1:8000
curl -X POST $BASE/api/auth/register -H "Content-Type: application/json" \
  -d '{"name":"Example User","email":"user@example.com","password":"a-strong-password"}'

curl -X POST $BASE/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"a-strong-password"}'

curl $BASE/api/auth/me -H "Authorization: Bearer <access_token>" -H "Accept: application/json"
curl -X POST $BASE/api/auth/refresh -H "Authorization: Bearer <access_token>"
curl -X POST $BASE/api/auth/logout  -H "Authorization: Bearer <access_token>"
```

## Behavior (matches the Laravel version)
- Name required; email valid, unique, trimmed + lowercased; password 12+ characters (max 72, a bcrypt limit).
- Access token: HS256 JWT, 15 min by default. Refresh window: 30 days from the original issuance.
- Errors: `422` validation, `401` auth (`success:false`, `message`, `errors`), `429` throttling with `Retry-After`.
- Login throttle: 5 failed attempts per email+IP and 30 per IP per minute.

## How Laravel pieces map over
| Laravel | Here |
|---|---|
| `php-open-source-saver/jwt-auth` | `jsonwebtoken` (`src/services/tokens.js`) |
| Hash / bcrypt | `bcryptjs` (compatible with `$2y$` hashes) |
| Form requests / validation | `zod` (`src/utils/validators.js`) |
| Eloquent + migrations | `@supabase/supabase-js` + `supabase/schema.sql` |
| Cache-based token blacklist | `revoked_tokens` table (shared across all serverless instances) |
| `RateLimiter` | `login_attempts` table (`src/services/throttle.js`) |
| `auth:api` middleware | `src/middleware/auth.js` |
# lf_api
