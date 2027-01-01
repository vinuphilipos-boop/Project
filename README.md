> **Also in this repository:** [Technical Submission Builder](tech-submission/README.md), which builds
> street lighting technical submissions for client approval. It is installable and is published at
> https://vinuphilipos-boop.github.io/Project/tech-submission/
>
> And the [Meetings Tracker](po-tracker/README.md) (formerly PO Tracker): the sales team's Master Plan and daily
> customer visits, published at https://vinuphilipos-boop.github.io/Project/po-tracker/
>
> And [Daily](daily/README.md): daily habits (meditation, yoga, walking, reading…) with timed YouTube
> sessions and a screen time tab, published at https://vinuphilipos-boop.github.io/Project/daily/
>
> And [Goals](goals/README.md): long-term personal and professional goals with milestones, and daily, weekly,
> monthly and quarterly actions, published at https://vinuphilipos-boop.github.io/Project/goals/
>
> And [Loco Sol](loco-sol/README.md): a stunt-action game in the making, published at
> https://vinuphilipos-boop.github.io/Project/loco-sol/

# Eisenhower Box

An installable app (Progressive Web App) for prioritizing tasks with the Eisenhower Matrix.
It works on phones, tablets and computers, and keeps working offline.

|                   | Urgent       | Not urgent   |
|-------------------|--------------|--------------|
| **Important**     | **Do**       | **Schedule** |
| **Not important** | **Delegate** | **Delete**   |

## Features

- Add tasks and tick **Urgent** / **Important** to place them in the right box
- Move tasks by dragging (desktop) or with the menu on each task (phones and tablets)
- Mark tasks complete, double-click to edit, × to delete, **Clear completed** to tidy up
- **Export** / **Import** your tasks as a JSON file (backups or moving to another device)
- Installable with its own icon; opens full-screen and works offline
- Tasks are stored on your device (localStorage). Nothing is sent to a server.

## Publish it (GitHub Pages, free)

1. On GitHub, open the repository's **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to *Deploy from a branch*, choose `master` and `/ (root)`, then **Save**.
3. After a minute the app is live at `https://vinuphilipos-boop.github.io/Project/`.

## Install it

- **Android (Chrome):** open the link, then tap **Install app** (or menu ⋮ → *Install app*).
- **iPhone / iPad (Safari):** open the link, tap **Share** → **Add to Home Screen**.
- **Windows / Mac (Chrome or Edge):** click **Install app** on the page, or the install icon in the address bar.

## Run it locally

```sh
python3 -m http.server 8000
```

then visit http://localhost:8000. (Offline support and installing need `http://localhost` or HTTPS;
opening `index.html` directly as a file still works but can't be installed.)

## App scope

The Eisenhower app's manifest `scope` is `./index.html`, not the whole site, so other apps in this
repository (such as `tech-submission/`) can be installed separately. Its `id` stays `./`, so existing
installs update in place instead of becoming a new app.

## Releasing updates

When you change any app file, bump `CACHE_VERSION` in `sw.js` (e.g. `eisenhower-v2`) so installed
copies pick up the new version.
