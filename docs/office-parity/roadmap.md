# GQP Office parity roadmap

Vicky's demo `docs/mockup/gqp-office-demo.html` is the spec for screens, flows and rules (her message, 2026-11-14).
The UI follows the demo as exactly as possible. Data relationships, backend and logic reuse what the app has wherever
they fit. Drift found on 2026-11-14 is in the four `drift-*.md` files here; `parity.md` is how a screen is checked.

## Rules for every parity loop
- UI: copy the demo's layout, order, labels, columns, controls and states per role. Deviate only where the demo cannot
  work for real (shared data, server permissions) and log the deviation in `docs/decisions.md`.
- Where the demo contradicts itself, follow the more specific rule and log it. Site supervisors work Mon-Sat.
- Data: extend existing tables before adding new ones. New tables get RLS for every job role in the same migration.
- Every UI task's acceptance includes a parity check per `parity.md` for each role that sees the screen.
- Anything account-bound is code or env (see `docs/handover-migration.md`): it must move to Vicky's accounts unchanged.
- At most 2 loops run at once (one per lane), each in its own worktree. Migrations use unique timestamps. Rebase on
  `main` before merging; the shared files (`nav-sections.ts`, `job-role.ts`) are pre-registered by loop 11.

## Order
| Step | Loop | Scope | Drift doc | Needs |
|---|---|---|---|---|
| 1 (done) | 11 Office foundation | Shell, roles, teams, access matrix, View as, Google sign-in, storage, print layout, i18n, public holidays, seed | all | - |
| 2A (done) | Sales | Companies view, customer sheet, Sales Calendar (invites, calls, outcomes, weekly outcomes and reports), Projects deltas | shell-sales | 11 |
| 2B (done) | Costing | Whole Costing module + project card link | new-modules | 11 |
| 3A (done, parity passed loop 21) | MOF & money | Variation orders, MOF change history, commission 180-day cut and appeals, performance, reports two-step review + print, site report | money-reports | 2A |
| 3B-i (loop 15) | Tasks & Leave | Tasks, Leave | new-modules | 2B |
| 3B-ii (done, loop 16) | HR, Tools & People | HR, Tools & Forms, People leftovers (targets, handover, sales teams). Parity passed 2026-11-16 (loop 21); open rows PE1-PE4, H1 in `drift-after-sweep.md` | new-modules | 3B-i |
| 4B-i (done, loop 17) | Site work | Log work (BM), Site Work tabs. Parity passed 2026-11-16 (loop 21); open rows LW1-LW2, SW1-SW5 in `drift-after-sweep.md` | site-stock | 3B-ii |
| 4B-ii (done, loop 18) | Installation & stock | Installation views, installers, DO numbering + lines + print, delivery log, Stock, Samples, Leftover. Parity passed 2026-11-16 (loop 21); open rows IN1-IN6, DO1, ST1-ST6 in `drift-after-sweep.md` | site-stock | 4B-i |
| 4A (done, loop 19) | Claims | Monthly claims, travel expenses, OT folded in, appeals tab, settings, print. Parity passed 2026-11-16 (loop 21); open rows CL1-CL4 in `drift-after-sweep.md` | money-reports | 3A, 3B-ii |
| 5 (loop 22) | Integration | Role dashboards and banners, nav badges, leave in calendar and site work, WhatsApp reminders, PWA | all | all |
| 6 (done, loop 25) | Travel claim (replaces the monthly claim, old tables dropped), Marketing expense, Custom samples, dashboard reminders. Parity passed 2026-12-24 (loop 20-claims-marketing-samples-fixes); open row MK1 in `drift-after-sweep.md` | new-modules | 4A, 5 |
| later | Zoho | Link to Zoho (Vicky: "later") | - | 5 |

Loop 22 (Integration) first takes the S and M rows of `drift-after-sweep.md` if the owner wants them; the L rows need a
business answer or a migration and are planned on their own.

Loop numbers are given when each loop is planned (`/plan-loop`), from this table and its drift doc.

## Open for later planning
- WhatsApp sending provider (Meta Cloud API vs a reseller), message templates, cost: decide when planning Integration.
- Zoho scope: decide after Integration.
