# Thirty UI review: before and after (Dec 8)

Each image in `compare/` shows **before on top, after below**. The changes are deployed to the development environment only; production is unchanged.

## Screens (demo site)
- Issue panel, closed: https://one-atlas-lqby.atlassian.net/browse/CLSD-6
- Issue panel, in progress: https://one-atlas-lqby.atlassian.net/browse/CLSD-7
- Issue panel, not searched yet: https://one-atlas-lqby.atlassian.net/browse/CLSD-8
- Start form (no request yet): https://one-atlas-lqby.atlassian.net/browse/CLSD-5
- Register: https://one-atlas-lqby.atlassian.net/jira/apps/7c22d616-166a-4e39-ab63-87ee96296b9d/b247748e-05ad-40f0-bfc3-4015d12024ac
- Settings: https://one-atlas-lqby.atlassian.net/jira/settings/apps/7c22d616-166a-4e39-ab63-87ee96296b9d/b247748e-05ad-40f0-bfc3-4015d12024ac
- Rovo: click Ask Rovo on any page and pick the Thirty agent

## Problems found, worst first, and what changed
1. **A closed request still said "This issue cannot close yet"** and still showed every action button. It now says "Answered and closed" in green, hides the actions and locks the decision dropdowns.
2. **No clear next action.** There were three or four buttons of equal weight, some disabled. The warning box is now a numbered "Steps to close" list (Done / Next / To do, each with a short status). There is one blue button for the next step. Other buttons appear only when they can be used.
3. **Jargon and mixed names.** "Sweep" became "search" or "Find the person in Jira" everywhere, including the close-gate messages and the Rovo agent's description. "Audit log" became "History". "Start the clock" became "Start the request". Lowercase labels ("access", "closed", "swept") are now capitalised.
4. **The Rovo agent said "-6 days left".** It now says "6 days overdue". The same fix applies to the agent's summary of a single request.
5. **Settings were cluttered:**
   - the title appeared twice
   - "Days / Extension days" labels repeated on every row and sat out of line
   - number boxes were full width
   - "not from code" was developer talk

   Now there are four titled sections (Who can use Thirty, Deadlines, Reasons for withholding, Search limit). Deadlines are a table with one header row and small number boxes. Saving shows a titled success or error message.
6. **Findings rows were four lines tall.** Each row had a "verified" tag even though almost every finding is verified. Now the issue key and the place it was found share one line, and only the exceptions get a tag ("Check by hand", "Internal").
7. **Register:**
   - the content was indented further than the page title
   - "Can close?" showed a vague "3 to do"
   - closed rows showed "closed" in lowercase

   The content now lines up with the title. That column is now "Next step" and names the actual step ("Find the person in Jira", "Decide on every finding"). Columns are renamed "Who is asking" and "Findings decided".
8. **Start form:** the identifier box showed two lines, so its hint text was cut off, and the intro read as a wall of text. The box is now 4 rows with example values, the intro is shorter and muted, and the fields are labelled "Request type" and "Received on".

## Left as is: would need Custom UI (HTML/CSS), not done
- **Brand colours, Fraunces type and mono data styling** inside Jira. UI Kit only uses Atlassian's design tokens, so the brand kit can't be applied. Cost: about 1–2 days to rebuild the three screens in Custom UI (React and @forge/bridge, same resolvers). It also adds a bundle to maintain, and it loads more slowly than native UI Kit.
- **A coloured deadline bar** (red when overdue). UI Kit's ProgressBar only offers default, success and inverse. Cost: part of the Custom UI rebuild above, or a few hours to do the bar alone in Custom UI.
- **Sticky table headers and resizable columns** in the findings table. Cost: part of the Custom UI rebuild.
