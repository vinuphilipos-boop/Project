# Goals

An installable app (Progressive Web App) for long-term personal and professional goals, broken into
milestones and repeating actions. Published at https://vinuphilipos-boop.github.io/Project/goals/

## Tabs

- **Tracker**: actions for the day, week, month or quarter, grouped by goal. Tick them off, or count up
  when an action is due several times. ‹ › goes back to fill in past periods. Milestones due in the
  period, and any that are overdue, are listed below. The number on each button is how many are still to do.
- **Goals**: all goals, or only personal / professional ones. Open a goal to add milestones and actions,
  pause it, or mark it achieved.
- **Timeline**: every milestone and target date, quarter by quarter.
- **More**: load a plan with a code (`plan.enc.json`, encrypted because this site is public; never commit the
  code or the unencrypted plan), and export / import everything as a JSON file. A backup replaces what is in the app; a file with
  `"add": true` at the top level adds its goals and keeps the rest (a goal whose `id` is already there is skipped).

## How things are counted

- A goal's progress bar is milestones done out of all its milestones. It is "On track" while none is overdue.
- Weeks start on Monday; quarters are Jan–Mar, Apr–Jun, Jul–Sep and Oct–Dec.
- A daily action can be limited to certain weekdays; other days don't count against it.
- "6 of last 8 weeks" covers finished periods, plus the current one once it is done. A first
  period you joined part-way through only counts if you completed it.
- **Stop** ends an action but keeps its history; **Delete** removes both. Pausing or achieving a goal takes
  its actions off the Tracker.

Data stays on the device (localStorage). Bump `CACHE_VERSION` in `sw.js` when releasing changes.
