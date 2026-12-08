# Thirty

**Data requests, answered on time.** A Forge app for Jira and Jira Service Management that turns a GDPR, CCPA or DPDP data subject request into an issue with a legal clock, a sweep of every project, a decision for each finding, and a workflow gate that keeps it open until it is truly answered.

![Thirty](marketplace/assets/banner.png)

## Why

An access or erasure request lands in a service desk queue and gets closed when someone replies. Nobody checks the other projects where the person's email sits in a description, a comment or a sales note, and the one-month GDPR deadline slips by. Thirty makes the issue impossible to close until every place the person appears has a human decision on record.

## What it does

| Part | Module | What you get |
|---|---|---|
| Request panel | `jira:issuePanel` | Start the clock, run a sweep, decide each finding, post the response pack, approve, extend |
| Sweep | resolver | JQL text search for each identifier, then a read of summary, description, environment and every comment to verify each hit; phone numbers match across formats; the person's accounts and every issue where they are reporter, assignee, participant or watcher |
| Close gate | `jira:workflowValidator` | Blocks Done until the sweep is current, every finding is decided, withheld items have reasons, the pack is posted and a second person approved |
| Register | `jira:globalPage` | Every request with due date, state, progress and blockers |
| Settings | `jira:adminPage` | Privacy team group, deadlines per law, extension days, reasons, sweep limits, second-approver rule |
| Rovo agent | `rovo:agent` + 4 actions | List, read, sweep and draft replies. It never decides. |
| MCP | `rovo:mcp` | The same four tools for external MCP clients |

Data stays in Forge storage; the app has no external egress (Runs on Atlassian eligible).

## Set up (about 3 minutes)

1. Install the app on your Jira site.
2. **Jira settings → Apps → Thirty settings:** choose the privacy team group (only its members can use Thirty), review deadlines and reasons, save.
3. **Add the gate:** Jira settings → Work items → Workflows → edit the workflow used by your request type → select the transition to Done → Rules → *Validate details* → **Thirty · data request is answered** → Add → Update workflow.
4. Open any request issue, find the **Thirty · data request** panel, enter the requester's identifiers (one per line) and start the clock.

### For judges

- Install link: see the Devpost submission.
- Your user must be in the group you choose in step 2. On a fresh site, `site-admins` works.
- The second-approver rule needs a second account. Turn it off in settings to try the full close on your own.
- Rovo: open **Ask Rovo**, switch agent to **Thirty**, ask "Summarise data request KEY-1".
- MCP: an org admin enables the app's MCP server under Rovo MCP settings; the tools are `list-requests`, `get-request`, `sweep-request`, `draft-response`.

## Develop

```bash
npm install
scripts/forge.sh lint
scripts/forge.sh deploy -e development
npm test
```

`scripts/forge.sh` runs the local Forge CLI under the Node version in `.nvmrc`. Defaults live in `src/config/defaults.json`; admins override them in the settings page.

## Limits

Thirty searches Jira issues and comments the app can read. It does not search attachments, Confluence or systems outside Jira, and it does not delete content: erasure decisions are recorded and carried out by your team. See [TERMS.md](TERMS.md) and [PRIVACY.md](PRIVACY.md).
