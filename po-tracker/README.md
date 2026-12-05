# Meetings Tracker (formerly PO Tracker)

An installable app (works offline) for running the team plan from the **"Winning together under the new
Performance Obligations"** kick-off deck. It tracks the Sales Head and three direct reports every day
against the PO measures: **Reach** (pipeline), **Convert** (bookings) and **Retain** (collections).

**Web link:** https://vinuphilipos-boop.github.io/Project/po-tracker/

## Team and targets (pre-loaded, editable in Settings)

The tracker covers **Q3 (Oct–Dec 2026) and Q4 (Jan–Mar 2027)** of FY 2026-27 only.

| Owner | Target Q3+Q4 | Q3 | Q4 |
|---|---|---|---|
| Vinu (Sales Head) | Rs 30 Cr | 15 | 15 |
| Umesh Gour | Rs 6 Cr | 3 | 3 |
| Santhosh Kumar | Rs 6 Cr | 3 | 3 |
| Mithunn Kumar | Rs 6 Cr | 3 | 3 |
| **Team** | **Rs 48 Cr** | 24 | 24 |

The Q3/Q4 split starts equal; type your own figures in **Settings**. Enter **Q3 booked before tracker** (orders
from 1 Oct to the day before the tracker start date) so Q3 progress is right. Any Q3 shortfall rolls into Q4.

## The LT philosophy: Reach → Convert → Retain

**Reach – Master Plan.** Each owner picks high-potential customers (consultants, architects, contractors,
developers, Govt/PSU…) from their SOM (Serviceable Obtainable Market) and moves them through five stages:

| Stage | Meaning |
|---|---|
| Sprouting | Does not know LT yet |
| Seeding | Introduced to LT |
| Budding | Convinced on LT |
| Flowering | Has specified / recommended LT |
| Ripening | Repeatedly specifies / recommends LT |

Moving customers up the stages produces **LT qualified projects**. It takes face-to-face work, so 4 customer
visits a day are mandatory. The tools are in the online **LT Deck** (corporate video, product videos,
credentials), and the app records which LT Deck content was shown in every meeting.

**Convert – Project navigation.** Projects move Identified → LT specified → Offer submitted → Negotiation → Won / Lost.

**Retain.** Execute the order and collect 100% on the due date.

## Screens

| Tab | What it does |
|---|---|
| **Scorecard** | Seven daily indicators per owner in Green / Amber / Red: F2F visits, Say/Do ratio, pipeline vs remaining, booking vs pro-rata, collections, submissions FTR, **LT Deck use**. Escalation step, 12-day history, Captain's check list, joint visits, quarter in numbers. |
| **Huddle & Close** | Morning huddle in three blocks – **Reach** (stage counts, accounts needing attention, today's visit plan picked from the Master Plan, 4 or more), **Convert** (negotiation deals with decision-maker / competitor / price / today's move, offers awaiting decision, stuck projects) and **Retain** (collections due, execution issues). Evening close logs each meeting against a Master Plan account with the LT Deck content shown and any stage change; visits and new projects are counted from these. |
| **Master Plan** | Accounts on a Sprouting → Ripening board, with potential, days in stage, last meeting, next action, ◀ ▶ to move stage. Team summary by owner, stage moves, accounts not met in 30+ days, LT Deck usage. |
| **Master Plan → Import accounts from a sheet** | Load accounts from a CSV file or rows pasted from Excel / Google Sheets into one person's Master Plan. Headings read: Customer, Type, Potential, Stage, Stage since, Key person, Phone, Email, City / area, Lead value (Rs Cr), Actual YTD (Rs Cr), Next action, Next date, Notes. Same customer name = update, not duplicate. |
| **Projects** | Project navigation, linked to the Master Plan account it came through; Won books the order. **Import projects from a sheet** loads a CSV or pasted rows for one person (SPELT headings accepted: Project Name, Project Value Cr, Expected Closure, Next action, Action Status, Winning Probability, Created at; Spec In / Mockup → LT specified, Tendering → Offer submitted, Won → won without booking an order). Projects whose expected date has passed are flagged. |
| **Orders**, **Collections**, **Offers** | Order ledger, due list, submissions with First Time Right. |
| **Saturday review** | Master Plan, LT Deck, Sales, Projects, Pipeline, Collections, Visits, Submissions per owner with a named fix. |
| **Work ethic** | Evidence log for the 20% of increment. |
| **Settings** | Targets, bands (incl. LT Deck use 80% Green / 50% Amber), follow-up gap, backup and CSV exports. |

## LAC customers by district (Kerala MLA ADF)

Master Plan accounts can carry **LAC** (constituency), **District**, **Territory**, **Business associate** and **Debut MLA**.

- **Accounts by stage → View: Districts** shows each stage as a list of districts with the number of LACs at that stage;
  tap a district for a pop-up of the MLA names (and their LAC). **View: All account cards** shows the full cards.
- The territory and its districts are summarised at the top of the person's Master Plan.
- Visit-plan, meeting and project account lists show LAC customers as "LAC – MLA", grouped by district (north to south).
- The account import reads the Kerala MLA tracker's headings directly (Constituency Name, MLA Name, District, Territory,
  Sales Owner, Business Associate, Status, Estimated Value). Rows are matched by LAC first, so re-importing updates.
- An import never moves an account's stage backwards and never blanks a field with an empty cell.

## What is in the app now

**Master Plan · Daily visits · Scorecard · Projects · Orders · Sync · Settings** (sales officers: Master Plan, Daily visits,
Scorecard, Orders, Sync, Settings). Huddle & Close, the old multi-indicator scorecard, Collections, Offers, Saturday
review and Work ethic are parked – their code and data are kept, but they are not shown – to be rebuilt later.

## Orders

**Book an order:** customer from the Master Plan (or a new one, added to the Master Plan), optionally one of that customer's
projects (which is then marked Won), order date, value (Rs Cr) and PO / reference number. Orders appear under
**Retain – Orders** in Daily visits for that customer, travel to the Head with Sync, and the Head's Orders tab also shows
orders and bookings per sales officer against the quarter target.

## Scorecard (daily customer visits, week or month)

Per sales officer, for the chosen week (Mon–Sat) or month, counting working days so far from *Settings → Daily visits
measured from*:

- **Visits vs required** – visits ticked Yes against 4 × working days, and the average per day (Green 4+, Amber 3+).
- **Days with 4+ visits**, **Days submitted** (evening submit done).
- **Say/Do** – planned visits that were done; a day without a saved morning plan counts as 0 of 4.
- **Reach · Convert · Retain** split, **customers met**, and a **day-by-day** strip with the number of visits each day.
- **Why planned visits were missed** – the reasons given, counted.

The app's web address stays `/po-tracker/` so existing installs and data keep working.

## Daily visits (Customer Visit module)

The app opens on **Master Plan** (accounts by stage first; *Add Master Plan account* and *Import accounts* below it).
The second page, **Daily visits**, is the daily report, in three sections:

| Section | Customer | Second column | Task | Done |
|---|---|---|---|---|
| **Reach – Master Plan** | Master Plan account | **Status** – the account's Master Plan stage | task to be performed | Yes |
| **Convert – Projects** | Master Plan account | **Project** – that customer's projects with stage (or + New project) | task | Yes |
| **Retain – Orders** | Master Plan account | **Order** – that customer's orders (and won projects), with pending collection | task | Yes |

Each section always has an empty row for the next visit; "+ Not in Master Plan…" adds a new customer as Sprouting.

- 4 visits a day are mandatory: the page shows *Planned n / 4* and *Done n / 4* in red until met.
- **Save morning plan** fixes the day's plan (the Say). Visits added later count as visits but not towards Say/Do; if the
  plan is never saved, the day's visits still count but the day counts as *no plan* (0 of 4) for Say/Do.
- **Submit day** in the evening records the visits and the Say/Do rating; for each planned visit not done, pick a reason.
- **Convert visits name the project:** choosing *Convert* shows a dropdown of that customer's projects with their current
  stage (open projects first), or *+ New project for this customer…* (added to Projects as Identified, linked to the customer).
- A ticked visit is recorded as a face-to-face meeting with that customer, so it feeds the scorecard, Master Plan
  "last met" and the Head's master copy via Sync.
- **Sales officers' phones show only Master Plan, Daily visits, Sync and Settings.** The Head's phone keeps every page.

## Say/Do ratio (plan vs actual)

The morning visit plan is the **Say**; clients actually met are the **Do**. At the evening close each planned client shows
**Met** automatically once a meeting with them is logged; for the rest the officer picks a reason (client not available,
client postponed, rescheduled by me, urgent work, travel, not attempted) and a note.

- **Daily rating:** met ÷ planned → 90%+ ★★★★★ Excellent · 75%+ ★★★★ Good · 60%+ ★★★ Fair · 40%+ ★★ Poor · below 40% ★ Very poor.
  No morning plan = 0 and Red.
- **Scorecard indicator "Say/Do ratio":** last 6 working days (a working day with no plan counts as 0 of 4). Green 75%+,
  Amber 60–74%, Red below 60% (Settings). It feeds the escalation steps like the other indicators.
- Shown in the next morning's huddle, the evening WhatsApp message (with the missed clients and reasons), the Captain's
  check list and the Saturday review (weekly ratio and the most common reasons for missed visits).
- Visits to clients not in the plan still count as visits, but not towards Say/Do.

## Importing for the whole team

Both **Master Plan → Import accounts from a sheet** and **Projects → Import projects from a sheet** accept:

- **One person's file:** choose the person under *Import into*.
- **A whole-team file:** choose *Owner column in the file (whole team)* and add an **Owner** column. A full name,
  first name ("Umesh") or "Vinu" / "Sales Head" all work. Rows with an owner the app doesn't recognise are skipped and listed.
- **Several files at once:** pick them together in the file chooser.
- Pasted rows from Excel, Google Sheets or SPELT instead of a file.

**Orders from SPELT project files:** when a project row has an **Order Amount value Rs**, the import books that order
to the project's sales officer (dated from an *Order date* column, or the date chosen on the import card), marks the
project won and keeps SPELT's invoice / collection / pending amounts on the project. Re-importing updates the same order
instead of adding another; amounts under Rs 1 lakh are flagged for checking. **Orders → Orders by sales officer** shows each
person's orders and bookings for the quarter and for Q3+Q4.

Matching is by person + customer name (accounts) or person + project name (projects), so re-importing updates instead of
duplicating. **Download blank template** gives the headings; **Projects → Export projects (CSV)** and
**Settings → Export Master Plan & meetings (CSV)** produce files that import straight back in.

## How the numbers are worked out

- **Quarter target** = Q target + any Q3 shortfall carried into Q4.
- **Booking vs pro-rata** = booked this quarter ÷ (quarter target × working days elapsed ÷ working days in quarter).
- **Pipeline cover** = qualified open pipeline ÷ remaining target (Green 5×, Amber 4–5×, Red below 4×).
- **F2F visits** = average over the last 6 working days. A missing evening close counts as zero visits.
- **Collections** = oldest unpaid due: Green none late, Amber up to 15 days, Red 15+ days (or private 30+).
- **LT Deck use** = share of meetings in the last 6 working days where LT Deck content was shown.
- **Submissions** = slips this week (late, still pending past due, or not FTR): 0 Green, 1 Amber, 2+ Red.
- **Escalation**: Amber → Step 1; Red, or Amber for 2 working weeks → Step 2; Red for 2 working weeks →
  Step 3; booking Red in the last week of the quarter → Step 4.

The bands are the deck's starting points and can be tuned in Settings.

## Master copy and sales officer modules (Sync tab)

**Team members:** Settings → Team and targets lists the team with **Add team member** and **Remove** (removing deletes that
person's records on this phone). A test reportee, *Sneha (test)*, is added once for trying the officer module before rolling
it out; remove her there when the trial is over.


There is no server: each phone keeps its own data, and updates travel as files over WhatsApp.

- **The Head's phone is the master copy** (full version). An optional **App PIN** (Settings) is asked each time it opens.
- **Each sales officer's phone runs only their module.** On the Head's phone: **Sync → Set up their phone** creates a file with
  only that officer's accounts, projects, orders, collections, offers, targets and settings. The officer opens the app link,
  goes to **Sync** and imports the file. Their app then shows only their own scorecard row, Master Plan, Projects, Orders,
  Collections, Offers and Saturday review – no other officers and no Work ethic log.
- **Officer → Head:** every evening the officer taps **Send my update** (Sync tab, or *Send full update* in the evening close)
  and sends the file to the Head on WhatsApp. The Head imports it in **Sync → Import team updates**; the master copy then
  shows that officer's latest data. The Sync table shows when each officer last sent an update.
- **Head → officer:** after changing an officer's targets, accounts or projects, **Send their latest data** and the officer imports it.
- **Merging:** every record carries the time it last changed, so newer changes win record by record and deletions are
  passed on. An update can only change its own officer's records; a file meant for someone else is refused.
- The short evening-close WhatsApp message (*Send as message*) still works as before.

## Releasing updates

Bump `CACHE_VERSION` in `sw.js` when app files change.
