# Parametric geometric wall-art app — planning

## Goal
Research Paragami and prepare an implementation plan for a performant JavaScript-only app with fully parametric geometric 3D wall-art generation. Planning only; no app implementation.

## Current Phase
Planning complete.

## Phases
1. Reference research — complete; public pages and two product images inspected.
2. Scope and architecture — complete; recommend React + R3F + Three, JS workers and canonical closed-solid tile geometry.
3. Implementation plan and acceptance criteria — complete; IMPLEMENTATION_PLAN.md written, reviewed and documentation sanity checks passed.

## Next Step
Present the completed plan. Implementation begins only on a subsequent user request.

## Decisions
- Workspace is empty and not a Git repository; do not initialize Git just to run planning helpers. Keep planning documents together under docs/plan/ instead.
- Research public pages only; do not register, purchase, or retrieve gated design files.
- User selected 3D-printable models first; defer paper templates.
- Frontend framework choice is delegated; compare options and recommend a default.

## Errors Encountered
- Initial git status: not a Git repository (exit 128); confirmed an empty workspace.
- Initial ask-user skill read used an incorrect path; corrected to the supplied skill location.
- Research worker fetcher blocked on source redirects; lead public-page retrieval and image inspection succeeded.

## Planning completion criteria
- Reference observations have sources and explicit uncertainty.
- Product scope reflects user decisions.
- Architecture, parameters, performance budgets, phases, tests and risks are concrete.
