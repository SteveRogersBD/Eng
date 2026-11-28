# Truman English Research Repository

An invited-access research library for Truman State University’s English Department. The MVP includes email/password registration, sign-in/out, PDF uploads, searchable paper metadata, pagination, a reader and downloads, ownership-based editing/deletion, personal research management, invitations, and administrator account/role management.

This is a single Next.js App Router application. No Supabase client SDK or Supabase Auth is used. The application uses `pg` for PostgreSQL and the AWS S3 SDK for private storage. It has not been deployed or connected to a live Supabase project in this workspace. Supply your own configuration before using authentication, uploads, or library data.

## Quick start

Use Node.js 22.12+ or 24 LTS, PostgreSQL 15 or newer, and a private S3-compatible bucket. PostgreSQL 17 is used in CI.

```powershell
npm ci
Copy-Item .env.example .env.local
```

Populate `.env.local`, then run:

```powershell
npm run db:migrate
npm run db:admin
npm run dev
```

Open <http://localhost:3000>. The administrator command prompts for a name, email, and hidden password; there are no built-in accounts or shared default credentials. Sign in and use **Administration** to create invitations. The home and sign-in pages render without database/storage configuration; content requires a working database and invited account.

## Configuration

Keep secrets in `.env.local` locally and the hosting platform’s encrypted environment settings elsewhere. Nothing secret should use a `NEXT_PUBLIC_` prefix. `.env.local` is ignored by Git.

| Variable | Purpose |
| --- | --- |
| `APP_URL` | Exact browser-facing origin, e.g. `http://localhost:3000` locally and your HTTPS origin in production. Used for same-origin CSRF checks and invitations. |
| `DATABASE_URL` | PostgreSQL connection URI. URL-encode special password characters. |
| `DATABASE_CA_CERT` | Optional verified database CA PEM; literal `\n` sequences are accepted. Enables TLS with certificate validation. |
| `DATABASE_POOL_SIZE` | Per-instance pool size, default 5 and capped at 10. |
| `SESSION_SECRET` | Random secret of at least 32 characters for sealed cookies and keyed throttle identifiers. |
| `S3_ENDPOINT` | S3 protocol endpoint; also sets the storage origin allowed by the browser security policy. |
| `S3_REGION` | Region supplied by your storage provider. |
| `S3_BUCKET` | Existing private bucket name. |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Server-only S3 credentials. |
| `S3_FORCE_PATH_STYLE` | Defaults to `true`; set `false` for providers requiring virtual-host addressing. |
| `TRUST_VERCEL_PROXY` | Default `false`. Enable only on Vercel; `VERCEL=1` must also be present to trust its overwritten client-address header. |
| `DATABASE_TEST_URL` | Optional disposable PostgreSQL database for integration tests. Never point this at production. |

Generate the session secret locally:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Do not print populated configuration, passwords, cookies, invitation links, or signed URLs into shared logs. Invitation creation deliberately returns a one-time link to its administrator; share it privately with its intended recipient.

## PostgreSQL and migrations

Create an empty database and set `DATABASE_URL`. For temporary Supabase hosting, obtain the standard PostgreSQL connection URI from the project’s connection settings. Use the provided pooler URI when required by the hosting network. Match its documented database user and port; this application does not use the Supabase REST database API.

Use verified TLS for remote databases. With Supabase’s downloadable CA, set `DATABASE_CA_CERT`; the pool removes URL SSL overrides and explicitly validates against this CA. Alternatively use an appropriately trusted certificate chain and `sslmode=verify-full`. Do not use `rejectUnauthorized: false`, `NODE_TLS_REJECT_UNAUTHORIZED=0`, or a URI that disables certificate verification. A local development PostgreSQL instance can use a loopback non-TLS URI.

`npm run db:migrate` applies ordered SQL files under `db/migrations`, inside transactions. It serializes migration runs with an advisory lock and records file checksums in `schema_migrations`. Applied migrations are immutable: add a new migration for schema changes. Run migrations once as an operator, rather than during application startup or every serverless request. Back up the database before changes; rollback uses a tested backup or a forward corrective migration.

The schema normalizes ordered authors and keywords. Paper search uses a generated weighted PostgreSQL `tsvector`, a GIN index, `websearch_to_tsquery`, and parameterized SQL. Results have deterministic ordering and 12 papers per page. Search includes title, authors, abstract, and keywords. File keys, not provider URLs, are persisted.

Tables have row-level security enabled with no public API policies. Use a private application/database-owner role with the necessary access; these tables are not intended for Supabase’s anonymous client API. The application enforces all account, role, and ownership rules on the server. Confirm the final database role/grant model with ITS before production.

## Private file storage

For Supabase, enable the S3 protocol and generate S3 access credentials in Storage configuration. Copy the exact endpoint, region, and credentials into the S3 variables. Create a **private** bucket named by `S3_BUCKET`, allow `application/pdf`, and set its upload-size limit to 20 MiB. Do not add public read or anonymous write policies. S3 credentials stay on the server and should be scoped as narrowly as the provider supports. See [Supabase S3 authentication](https://supabase.com/docs/guides/storage/s3/authentication).

Uploads use this sequence:

1. The browser computes SHA-256 and requests an authorized 10-minute PUT URL. At most five active upload tickets are allowed per account.
2. The PDF travels directly from the browser to a random staging key in the private bucket. Content type and content length are signed; browser requests omit cookies to storage.
3. The server retrieves at most 20 MiB, checks the actual size and PDF MIME type, verifies the PDF header/ending and SHA-256, then writes the verified byte snapshot to a separate final key. Reusing a staging URL cannot replace the published file.
4. A database transaction creates the paper and its normalized metadata and marks the upload completed. Finalization is idempotent. Failed transactions leave a tracked upload that cleanup can recover.

This avoids routing the upload body through a Vercel Function. Metadata requests are bounded at 64 KiB. Finalization still downloads and rewrites the PDF server-side and therefore needs enough memory and execution time. The PDF checks validate file format signatures and integrity; they are not a malware scanner or a complete PDF syntax parser.

The browser must be able to make cross-origin PUTs to storage. Verify an OPTIONS preflight permits your exact application origin, `PUT`, and `Content-Type`; allow `GET`/`HEAD` if required by your provider. For configurable S3-compatible providers, `db/storage-cors.example.json` is an example. Supabase’s S3 compatibility matrix currently lists bucket CORS management calls as unsupported: use the provider-supported configuration/default behavior and verify the actual browser preflight instead of applying AWS bucket-management commands blindly. See [S3 compatibility](https://supabase.com/docs/guides/storage/s3/compatibility).

PDF reader/download URLs require an active account and expire after two minutes. All invited members can read all published papers; only owners and administrators can modify them. Reader links request inline content and download links request an attachment. The reader offers **Refresh access** if subsequent range requests encounter an expired link. Previously issued links may remain valid until their short expiry after account deactivation or record deletion. Do not log these bearer URLs. Storage must support `GetObject`, `PutObject`, `DeleteObject`, and signed response-content headers. Verify these behaviors with the selected provider.

## Accounts and invitations

`npm run db:admin` bootstraps the first active administrator, under an advisory lock. It refuses to create another while an active administrator exists. In an approved automation environment, `ADMIN_EMAIL`, `ADMIN_NAME`, and `ADMIN_PASSWORD` may supply these values without a terminal. Pass passwords through a secret manager/environment, never command arguments or committed files. Clear temporary operator variables afterward. If all administrators are inactive, an operator can bootstrap a new account using a new email address.

Administrators can create single-use, email-bound invitations in the UI. The optional operator command `npm run db:invite` prompts for the invited email, or reads `INVITE_EMAIL`. Invitations last seven days, are stored as SHA-256 hashes, and grant only `USER`. The invite secret is placed in a URL fragment rather than a server query string, then removed from the address bar when read. Ordinary email addresses are accepted. No email service or automatic invitation sending is configured.

Passwords use bcrypt with cost 12, a minimum of 12 characters, and a maximum of 72 UTF-8 bytes. Sealed iron-session cookies contain a random session token; the database stores only its hash. Sessions last seven days and use HttpOnly, SameSite=Lax cookies, with Secure in production. Logout revokes the session. Roles and active status are read from the database; administrator updates revoke the target’s sessions. The final active administrator cannot be removed or demoted. Deactivation retains research ownership and records. Password recovery and Truman SSO are outside this MVP; invite users who can securely retain their demo credentials.

Login and registration are limited per email and per trusted address, using atomic PostgreSQL counters in 15-minute windows. Without an explicitly trusted proxy, requests share a conservative address bucket rather than trusting spoofable forwarding headers. State-changing APIs require an exact `Origin` match and reject cross-site Fetch Metadata. Authenticated responses are private and non-cacheable.

## Synthetic seed data

`db/seed.json` contains three fictional, labeled research records. Seeding generates actual small PDFs containing only demonstration text and publishes them through the same verified upload workflow. It requires a working private bucket and an existing active account.

```powershell
$env:SEED_DEMO = 'true'
$env:SEED_OWNER_EMAIL = 'your-existing-demo-account@example.org'
npm run db:seed
Remove-Item Env:SEED_DEMO, Env:SEED_OWNER_EMAIL
```

Seeding is opt-in and additive; running it again adds another set. It does not create users or default passwords. Do not seed real student information or unpublished work into an external service without approval.

## File cleanup and operations

```powershell
npm run storage:cleanup
```

Run this command at least every 15 minutes through an approved operator scheduler with the same database and S3 configuration. Each run processes up to 100 expired upload records and up to 50 queued file deletions. Run it again to drain a backlog. The command also prunes expired sessions, throttle counters, and old invitations. No scheduler or external deployment is created automatically.

Deleting a paper removes its metadata and enqueues its final PDF for deletion in one transaction. The queue survives process crashes. Storage failures defer deletion by 15 minutes and increment an attempt counter. Monitor `file_cleanup` backlog/attempts using approved database tools and investigate persistent failures. Expired uploads are reclaimed after a one-hour grace period, including staging files for successful uploads and final-file orphans from failed metadata transactions. Published PDFs are preserved. The grace period ensures signed upload URLs expire before their staging keys are removed. Normal cleanup is idempotent and safe to rerun.

Back up PostgreSQL and the private bucket together. Migration to another provider consists of restoring the SQL data, copying the objects with their keys unchanged, and replacing the environment configuration. The authentication boundary in `src/lib/auth.ts` and `src/services/auth.ts` can be replaced for confirmed Truman SSO while keeping user IDs and roles independent of the login provider.

## Validation and CI

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npm audit
```

The suite covers authorization, protected routes, CSRF, input limits, invite redemption and rollback, password hashing, login throttling, sealed/revocable cookies, upload ownership and integrity, normalized search, pagination, paper editing/deletion, last-administrator protection, and durable cleanup retries. Storage adapter tests assert the S3 command and signing contract using controlled SDK responses.

Without `DATABASE_TEST_URL`, workflow integration tests execute the SQL migration and repositories in embedded PostgreSQL (PGlite, development-only). With that variable set, the same tests use `pg` against PostgreSQL in a randomly named test schema and drop only that schema afterward. Use a disposable test database and an account permitted to create/drop schemas. GitHub Actions provisions PostgreSQL 17 and runs lint, typecheck, tests, and the production build on pushes and pull requests. The workflow file is configured; a hosted Actions run has not been triggered here.

Local validation has passed 43 tests, TypeScript, ESLint, and a production build. The public home/sign-in pages and signed-out library redirect were visually checked in Chrome. Production HTTP checks confirmed 401 responses for private APIs, non-cacheable responses, and exclusion of development script permissions. Live Supabase database/storage access, browser PDF rendering from the target bucket, cross-origin PUT behavior, authenticated UI workflows, and an external deployment still require a configured environment; mocked storage tests do not establish provider compatibility.

## Deployment preparation

No deployment is performed by setup or test commands. After university approval:

1. Confirm Vercel plan eligibility, data policy, storage region, retention, access policy, and eventual SSO with Truman ITS. Confirm the intended domain and use HTTPS.
2. Configure the environment values on the chosen host, including exact `APP_URL`, verified database TLS, an independent random session secret, and private storage credentials. Set `S3_ENDPOINT` before building: Next.js emits the browser security headers at build time. Rebuild after changing the storage origin. Do not reuse production secrets for previews.
3. Apply migrations using approved operator credentials. Bootstrap the administrator and create a test invitation.
4. Use Vercel’s Next.js preset with `npm ci` and `npm run build`. `vercel.json` configures a 60-second budget for upload verification. Check that this budget and memory are available for the selected plan. Direct uploads avoid dependence on request-payload limit upgrades. See [Vercel function limits](https://vercel.com/docs/functions/limitations).
5. If using Vercel’s trusted address header, set `TRUST_VERCEL_PROXY=true`; keep it false elsewhere unless the address integration is deliberately adapted and tested.
6. Configure private bucket preflight access for the approved domain, and schedule cleanup through an approved runner. Verify database pooling and connection budgets across instances.
7. Smoke-test invite registration, sign-in, a PDF larger than 4.5 MB, search, online reading, downloading, owner edits/deletion, non-owner rejection, administrator roles, deactivation/session revocation, and cleanup. Confirm anonymous object GETs fail and no credentials or password hashes appear in browser responses.

For a standard Node host, run `npm run build` followed by `npm start` behind your platform’s HTTPS termination. The application’s production cookie policy requires HTTPS. Production secrets must be present in the process environment; Next.js loads `.env.local` for local application execution, and the operator commands explicitly load it when present.

The palette uses Truman’s published purple `#510C76` and white, following the [official identity guide](https://identity.truman.edu/logo-usage/faqs-about-logos/). Plain text university/department identification is used; no trademarked logo asset is reproduced. Confirm approved branding before public release.

## Source map

```text
src/app/             Pages, layout, and REST controllers
src/components/      Accessible UI and client API integration
src/services/        Workflows, authorization, and ownership
src/repositories/    Parameterized SQL only
src/validators/      Strict request schemas
src/middleware/      Reusable server authorization/page guards
src/config/          Server configuration and limits
src/lib/             PostgreSQL pool, S3 adapter, sessions, HTTP helpers
src/utils/           Errors, filters, synthetic PDF utility
db/                  SQL migrations and synthetic metadata
scripts/             Migrations, admin bootstrap, invites, seed, cleanup
tests/               Unit, route, session, storage, and SQL workflow tests
.github/workflows/   CI
```

The REST API returns `{ data: ... }` on success and `{ error: { code, message, ... } }` on failure, with 400 validation errors, 401 unauthenticated, 403 forbidden, 404 missing, 409 conflicting state, 410 expired uploads, 413 oversized bodies, 415 unsupported body type, and 429 throttling. Unexpected exceptions return a request ID without database or provider details. APIs live under `/api/auth`, `/api/papers`, `/api/uploads`, and `/api/admin`; the source route files specify each supported HTTP method.
