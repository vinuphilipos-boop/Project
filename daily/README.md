# Daily

An installable app (Progressive Web App) for daily habits, with timed sessions that play your own
YouTube videos, and a screen time tab. Published at https://vinuphilipos-boop.github.io/Project/daily/

## Tabs

- **Today**: every activity with its progress for the day, ✓ when done and a 🔥 streak.
  **▶ Start** opens a session; **+ Log** records time done without the timer; activities with a count
  goal (like 10,000 steps) have a box to type the count. ‹ › moves between days to see or fix past days.
- **Activities**: add, edit, reorder and delete activities. Each has a timer length, an optional daily
  count goal (count + unit) and any number of YouTube links (videos, Shorts or playlists).
- **Screen time**: type in the total your phone shows (Digital Wellbeing on Android, Screen Time on iPhone)
  a few times a day; it shows the total against a daily goal, a through-the-day chart and the last 7 days.
  A web app cannot read the phone's screen time itself; that needs a native (app store) app.
- **More**: how to bring steps in from Apple Health, export / import everything as a JSON file, and the
  chime and keep-screen-on settings.

## Steps from Apple Health (iPhone)

An iPhone Shortcut (*Find Health Samples* Steps, today, grouped by day → *Calculate Statistics* Sum →
*Round Number* → *Copy to Clipboard*) copies today's steps; the **📋 Paste** button on any activity whose
goal unit is "steps" saves them. Opening the app as `.../daily/?steps=8432` (optionally `&date=YYYY-MM-DD`)
also saves them, for people using Daily in Safari. Full steps are on the More tab.

## Sessions

Choose the length (quick buttons or any number of minutes) and the video, then **Start**. The timer
counts down to a fixed end time, so it stays right even if the phone sleeps. At the end it pauses the
video, plays a chime, vibrates, shows a notification if the app is in the background, and saves the
minutes. If a video ends early the next one in the activity's list plays. **Finish now** saves the time
so far; **+5 min** extends. A session survives closing or reloading the app.

Starting activities: Meditation 15 min, Yoga – breathing 15 min, Walking (goal 10,000 steps) and Reading 15 min.

Data stays on the device (localStorage). Bump `CACHE_VERSION` in `sw.js` when releasing changes.
