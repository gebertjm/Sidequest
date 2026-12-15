# Claude Code entry point

@AGENTS.md

Use the imported file as the shared policy for Codex and Claude Code. This
repository is Sidequest (`gebertjm/Sidequest`). DailyTTRPG stays in the original
`gebertjm/PWA-App` repository on its `dailyttrpg` branch.

## Claude Code only: regression testing

The owner asked Claude Code (not Codex) to make regression testing its default:

- Before every push, run `npm run check` and `npm run test:e2e` and report the
  results. Rerun them whenever the head or base changes.
- Every bug fix includes a regression test, shown failing on the previous code
  and passing with the fix. Report both results.
- Rerun an intermittent failure to confirm it, then fix the test or the race.
  Never skip or weaken it.
