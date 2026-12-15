# Sidequest — instructions for every coding assistant

This file is the shared source of truth for Codex and Claude Code in this
repository. Collaboration rules were carried forward from the original
repository; DailyTTRPG is maintained separately. Read `README.md`,
`docs/ARCHITECTURE.md` and, for deployment questions, `docs/CLOUDFLARE_SETUP.md`
before starting.

## Select the right app and branch

- GitHub repository: `gebertjm/Sidequest`. **GitHub `main` is Sidequest**, a
  React/Vite image app deployed using Cloudflare Workers Builds and Static Assets.
- **DailyTTRPG stays in `gebertjm/PWA-App`**, on its `dailyttrpg` branch with
  its own instructions and automation. Do not import that app or its workflows.
- Check `git status` and remotes before edits. Preserve uncommitted work. Fetch
  the latest GitHub integration branch before starting a feature. Branch from
  `origin/main` for Sidequest.
- Use a separate branch and pull request for each task. Use a separate worktree
  when working in parallel. Target the same integration branch the work started
  from. Never push directly to GitHub `main`. Integrate Sidequest feature work
  through PRs to `main`.

## Architecture and editing

- `src/client/` is the browser app; `src/worker.ts` routes the API into
  `src/server/` and serves Static Assets. `functions/` retains the original
  Pages adapters. `ClientImageProvider` and `ImageProvider` keep generation
  behind adapters. `docs/ARCHITECTURE.md` records request, failure, storage and
  PWA behavior.
- Preserve the request contract: a pending request ID is saved before sending,
  the same ID never runs inference twice, there is no automatic retry or
  polling, and **Check request** only reads with GET.
- Preserve local data: the IndexedDB `sidequest-images` gallery and pending jobs,
  `sidequest-prompt-generator-v1` drafts, imports, exports and offline viewing.
  Service-worker updates wait for explicit acceptance.
- D1 migrations in `migrations/` are applied manually by the owner. Add new
  numbered migrations; never edit an applied one.
- Document significant architectural decisions in the relevant shared guide under
  `docs/`. Record why the change was made, which contracts it affects and any
  compatibility or migration implications. Link the guide from the PR.

## Trusted boundaries

- The Worker verifies the production origin, the signed Access identity
  and the email allowlist. Client code, headers and hidden controls grant no
  access.
- Keep the account on Workers Free. Never enable paid usage, overages, paid
  plans or paid AI fallbacks. Generation flags stay deliberate, reviewed
  Wrangler configuration; Preview stays disabled.
- This repository targets a new Cloudflare account. The original account's
  Workers Free confirmation, D1 database and Access configuration do not transfer.
  Start with generation disabled and no database binding until the owner
  configures and verifies the new account. See `docs/REPOSITORY_MIGRATION.md`.
- Tests and builds never call live AI: unit tests use mocks and SQLite, and
  browser tests intercept the API. Do not run local inference with live bindings.
- Never commit/log credentials, Access assertions, tokens or personal test data.
- Get the owner's explicit approval before modifying production data, secrets,
  deployment permissions or security controls. That includes the Worker service,
  bindings, Access policies, D1 data and the generation flags. Routine
  development tasks grant no permission to provision production services or
  change production billing or identity settings.

## Validate and hand off

- Before submitting a PR, run the applicable tests and record commands, results
  and any limitations. For Sidequest, use Node 24, `npm ci`, `npm run check`
  (unit tests, TypeScript, the production build and Worker dry-run bundling) and
  `npm run test:e2e` for browser flows.

## Shared collaboration rules

These rules retain the collaboration requirements from the original repository.

- Start feature work from the latest GitHub integration branch, on a separate
  branch with its own pull request. Never push directly to GitHub `main`.
- Before submitting a PR, run the applicable tests and record commands, results
  and any limitations.
- Keep each PR focused and record acceptance behavior and changed interfaces or
  data. Have the other model review mechanics, authorization, retries,
  compatibility and user flow. Codex and Claude Code may share a GitHub
  identity, so model review alone cannot satisfy identity-based approval.
- Flag changes to authentication, billing, database migrations, major game
  mechanics or production infrastructure in the PR and request manual owner
  review. Keep these PRs out of auto-merge.
- Before merging, verify that all mandatory GitHub CI checks passed for the
  current PR head and target base. Fix failing checks and rerun them. Never
  bypass, disable or weaken a check to get a PR merged. Pending, missing or
  stale required results block the merge.
- Routine, low-risk PRs may use GitHub auto-merge where repository rules allow.
  Confirm that all mandatory checks and reviews have passed before opting in, or
  that GitHub enforces them. The owner's new Cloudflare Worker service builds this
  repository, so treat a merge to `main` as a production release.
- Get the owner's explicit approval before modifying production data, secrets,
  deployment permissions or security controls.
- Document significant architectural decisions in shared documentation under
  `docs/`.
- Do not change GitHub permissions, production infrastructure or deployment
  automation unless the owner asks for that change. DailyTTRPG automation
  remains in the original repository and is outside this repository's scope.
