# Implementation plan

The source of truth is `agents.md` and `user_story.md`. Build one Next.js application with thin REST controllers, service-level authorization, SQL repositories, and a replaceable S3 storage adapter.

1. Set up TypeScript, Next.js App Router, Tailwind, lint, tests, and environment configuration.
2. Create portable PostgreSQL migrations for users, invites, revocable sessions, throttling, papers, normalized authors/keywords, uploads, and durable file cleanup.
3. Implement bcrypt passwords, iron-session sealed cookies with database revocation, invite redemption, same-origin CSRF protection, and persistent authentication throttling.
4. Add parameterized search, pagination, ownership checks, user administration, and last-administrator protection.
5. Implement signed direct uploads to private S3-compatible storage. Verify size, checksum, and PDF signature; copy to an immutable final key before publishing. Persist cleanup work for failed uploads and deleted files.
6. Build an accessible purple-and-white research library, authentication, upload/edit forms, paper reader, personal dashboard, and administration pages. All research content requires an invited account.
7. Verify core security and workflows with unit and PostgreSQL integration tests; configure GitHub Actions to run lint, tests, and production builds.
8. Document database/storage setup, private-bucket CORS, invitations, administrator bootstrap, synthetic seed data, cleanup, migration, and Vercel deployment. Run all available checks and report external verification limits.

No external deployment or real student data. Make small local Git commits as files and functions are implemented. External database/storage credentials are configuration, never source code.
