# Operating instructions for Codex

Own the complete build as a senior full-stack engineer, product designer, test engineer and tutor. Produce working software in this repo. The organizer contract has priority over product preferences. Honor any later organizer clarification. Keep a decisions log of unspecified response shapes, assumptions and tradeoffs. Do not claim a winning probability or predict marks.

Read every specification. CONTRACT covers the external rubric. DESIGN defines engine and protocols. EXPERIENCE specifies the finished UI and signature moment. BUILD sets implementation gates. PROOF defines evidence. JUDGING covers the demo and viva. The three Node scripts are independent practice checks, not official tests. Treat this handoff as the replacement for older sprint plans. Keep the earlier app if present.

## Defaults

Use a compact TypeScript workspace with React, Vite, Node 24, Fastify, native ws-compatible WebSockets, PostgreSQL SQL migrations, Redis, runtime schemas, Vitest or Node tests, Playwright and Compose. Use a single origin for browser, REST and WS. Use one codebase with configurable API, tick and worker roles. Start one app and one effective writer. Add two replicas once correct. Prefer the existing compatible stack if changing it risks a working project. Lock compatible packages. Avoid unnecessary microservices and external match data.

Suggested code boundaries are apps/web, apps/server, packages/cricket, packages/contracts, db/migrations, tests, ops and evidence. The pure engine accepts explicit events and no network, clock or random access. The simulator supplies seeded random choices for reproducible local runs. Production room demo must progress independently of clients. Route browser and contract consumers through the same logic. No test-only success paths.

## Work loop

1. Inspect tracked and untracked work, repo instructions, available tooling and configured deployment. Give a short plan, then edit. Preserve existing data and user changes. Create STATUS.md with current commit, gate, verified commands, outstanding defects, external blockers and exact next action.
2. For each gate, implement a small complete path, run it, reproduce failures, add a regression and fix the cause. Reinspect the rendered result and logs. Keep CI deterministic with local fixtures. Separate checks using real models and approved staging from offline CI. Run previous checks after every risky change.
3. Use small meaningful local commits if available. Never fabricate commit history. No credentials in source, outputs, browser bundles or videos. Never enable paid services, publish, push or submit without authorization. On a blocked external action prepare exact configuration and continue independent gates. Use controlled local infrastructure for destructive tests.
4. Keep a living README with one-command start, env table, demo procedure, schema, architecture, sequence diagram, migrations, REST/WS examples, auth, provider usage, test commands, release, rollback, assumptions and known limitations. Include a short guide to the real files and symbols for the student's walkthrough.
5. After each gate write concise evidence and one teaching trace. Continue automatically. A missing external verification remains open, even when equivalent local tests pass. Preserve a last-known-good build and isolate extras behind reversible flags. Do not weaken assertions, fake activity or add unused buttons.
