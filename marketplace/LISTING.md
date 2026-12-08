# Marketplace listing: Thirty (form values)

Paste these into the developer console → Marketplace listing. Images are in `marketplace/assets/` (rebuild with `node marketplace/build.mjs`).

| Field | Value |
|---|---|
| App name | Thirty |
| Tagline | Data requests, answered on time. |
| Category | Security, compliance & admin; Project management (secondary) |
| Hosting | Cloud (Forge). Runs on Atlassian: no data leaves Atlassian. |
| Products | Jira (works with Jira Service Management) |
| Pricing | Free |
| Logo | `assets/logo.png` (144×144) |
| Banner | `assets/banner.png` (1120×548) |
| Highlights | `assets/highlight-1.png`, `-2`, `-3` (1840×900), titles and text below |
| Documentation URL | `https://github.com/ritesh59697/thirty-jira/blob/main/README.md` |
| Privacy policy URL | `https://github.com/ritesh59697/thirty-jira/blob/main/PRIVACY.md` |
| EULA | `https://github.com/ritesh59697/thirty-jira/blob/main/TERMS.md` |
| Support | https://github.com/ritesh59697/thirty-jira/issues; email riteshwork5969@gmail.com |

Repo: https://github.com/ritesh59697/thirty-jira

## Summary (short description)

Turn a GDPR, CCPA or DPDP data request into a Jira issue that keeps its legal clock, finds the person across every project, records a decision for each finding and cannot close until it is truly answered.

## Highlights

1. **Find the person in every project.** One click searches all of Jira for the requester's email, phone and name, then reads each issue to show exactly where they appear, even in comments and in other formats.
2. **It can't close until it's answered.** A workflow validator blocks Done until every finding has a decision, withheld items have a reason, the response pack is posted and a second person approves.
3. **Every legal deadline in one place.** GDPR, CCPA and DPDP clocks with extensions, set by your privacy team. See what is overdue, due soon or ready to close, and ask the Thirty agent in Rovo.

## More details (long description)

When a customer asks "what data do you hold about me?" or "delete everything", the request usually lands in a service desk queue and is closed when someone replies. Nobody checks the other forty projects where that person's email sits in a description, a comment or a sales note, and nobody notices that the legal deadline passed last week.

Thirty treats the request as a case with a deadline:

- **Clock.** Pick the law (GDPR / UK GDPR, CCPA / CPRA, India DPDP) and the received date. Thirty shows days left, flags due soon and overdue, and allows one statutory extension. Deadlines come from your admin settings, not from code.
- **Sweep.** Thirty searches every project the app can see for each identifier, then reads summaries, descriptions, environment fields and every comment to confirm where the person appears. Phone numbers match across formats. It also finds the person's Jira and service-desk accounts and every issue where they are reporter, assignee, participant or watcher.
- **Decisions.** Each finding needs a human decision: disclose, withhold or not about this person for access requests; erase, retain or not about this person for erasure requests. Withholding or retaining needs a reason from your list (third-party data, legal privilege, legal hold and so on).
- **Response pack.** Thirty posts an internal comment listing every decided finding, grouped by decision, with reasons. That is your record of what was found and why.
- **Gate.** Add the "Thirty · data request is answered" rule to your workflow and the issue cannot move to Done while anything is open. An optional second-person approval enforces four eyes.
- **Register.** One page lists every request with its due date, progress and what still blocks it.
- **Rovo agent and MCP.** Ask "which data requests are due this week?" or "draft the reply for this request". The agent can list, read and sweep requests, but it never makes a decision; people do.

Only members of the privacy team group (set by a Jira admin) can open requests, run sweeps or see findings, because a sweep reads every project.

## Privacy & security tab

- Data stored: request cases (identifiers, decisions, audit log) in Forge app storage on Atlassian's platform. Nothing is sent outside Atlassian; the app declares no external egress.
- Scopes: read:jira-work (search and read issues), write:jira-work (post the internal pack comment), read:jira-user (find the person's accounts, check group membership), storage:app.
- Access control: privacy team group checked on every action; admin settings only in Jira admin.
- Data deletion: uninstalling the app deletes its storage after Atlassian's retention period.

## Entered in the Make-public wizard (Dec 8), stopped before Submit
- Page design: Hero & highlights, banner hero = assets/hero.png, highlights 1–3 = assets/highlight-1..3.png
  - Titles: "Find the person in every Jira project" / "It can't close until it's answered" / "Every legal deadline in one place"
- Version: release summary "First public release: legal clocks, cross-project sweep, close gate, Rovo agent"
- License: Commercial – no charge (package.json says MIT but the repo has no LICENSE file; TERMS.md is the EULA)
- App version supported: No (solo developer; support link is GitHub issues)
- Documentation README.md, customer terms TERMS.md, privacy PRIVACY.md
