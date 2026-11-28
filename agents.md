# AGENTS.md

## Project

Build a lightweight research paper repository for Truman State University's English Department. Students and faculty can upload, discover, and view research papers.

## Technology stack

- Language: JavaScript/ TypeScript.
- Frontend: Next.js App Router, React, Tailwind CSS.
- Backend: Next.js Route Handlers (REST APIs, Node.js runtime).
- Database: PostgreSQL, temporarily hosted on Supabase.
- Database driver: `pg` (node-postgres), with connection pooling and parameterized SQL.
- File storage: Supabase Storage through its S3-compatible API and `@aws-sdk/client-s3`.
- Authentication: email/password for the demo, with secure password hashing and session management. No Google OAuth or Supabase Auth.
- Temporary hosting: Vercel, subject to plan eligibility and university approval.
- Version control and CI: GitHub and GitHub Actions.

## Architecture

Use a layered modular monolith. Keep one deployable application. Separate features internally and maintain the following dependency flow:

```text
Frontend -> API Route (Controller) -> Service -> Repository -> PostgreSQL
                                         |
                                         +-> Storage Adapter -> File Storage
```

- Controllers: handle HTTP requests, input validation, authentication, and responses.
- Services: implement business logic, authorization, ownership checks, and workflows.
- Repositories: handle SQL queries and database access only.
- Storage adapter: isolate file upload, retrieval, and deletion from the storage provider.
- Keep authentication behind a clear boundary so Truman SSO can replace password login later.

## Folder structure

```text
src/
├── app/
│   ├── api/             # Controllers / Route Handlers
│   └── ...              # Frontend pages and layouts
├── components/
├── services/
├── repositories/
├── validators/
├── middleware/          # Reusable server-side auth and RBAC helpers
├── config/
├── lib/
│   ├── db.js
│   ├── storage.js
│   └── auth.js
└── utils/
db/
└── migrations/
tests/
.github/
└── workflows/
```

## Authentication and authorization

- Demo accounts can use ordinary email addresses and passwords. Use invited test accounts initially; do not require a Truman address yet.
- Hash passwords using Argon2id or bcrypt. Never store or log plaintext passwords.
- Use an established session implementation with secure, HttpOnly, SameSite cookies. Protect state-changing requests against CSRF and rate-limit login and registration.
- Proposed roles: `USER` (student or faculty; upload and manage own papers) and `ADMIN` (manage all papers and users). Assign `USER` by default; only authorized admins can change roles.
- Enforce authentication, roles, and ownership on the server for every protected operation. Return 401 for unauthenticated requests and 403 for forbidden actions.
- Keep user records and roles independent of the login provider. Confirm Truman's supported SSO integration before production.

## Research paper management

- Start with PDF uploads. Store metadata in PostgreSQL and PDF files in object storage.
- Store stable file keys, not hardcoded provider URLs, in the database.
- Validate file type and size on the server; use private storage by default and authorize access before issuing short-lived download URLs.
- Use direct, authorized uploads to object storage if hosting request-size limits require it. Verify the upload before publishing the paper record.
- Search using PostgreSQL by title, author, keywords, or abstract. Add pagination and appropriate indexes. No vector database or AI search for the MVP.
- Keep file and metadata operations consistent; clean up failed uploads and deleted files.

## UI and design

- Follow Truman's official visual identity and approved assets; use a simple, clean academic design with purple and white as the initial palette.
- Build responsive, accessible pages with clear navigation, readable typography, keyboard support, and labeled forms.
- Prioritize the research library, search, paper details, upload form, login, and basic admin controls.

## Development rules

- Keep dependencies minimal. Do not add microservices, Redis, custom caching, a dedicated CDN, load balancers, API gateways, message queues, or Kubernetes.
- Use platform-managed infrastructure as provided; do not build custom scaling infrastructure for the MVP.
- Use environment variables for secrets; provide `.env.example` with placeholders and never commit credentials.
- Avoid Supabase-specific database SDKs or APIs. Use standard PostgreSQL and SQL migrations.
- Use simple, reusable functions and consistent API error responses. Do not put business logic or SQL directly in controllers.
- Add tests for core services, protected APIs, role and ownership checks, and paper management. GitHub Actions should run lint, tests, and build on pull requests and pushes.
- Use synthetic or approved public demo content only. Do not upload real student records or unpublished research to external services without approval.
- Keep database and storage migration portable. Production hosting, storage, SSO, and access policies must be confirmed with Truman ITS.
- Implement only the agreed MVP. Ask before adding major features or changing the architecture.
