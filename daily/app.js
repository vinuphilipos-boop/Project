(() => {
  "use strict";

  const KEY = "daily-app-v1";
  const SESSION_KEY = "daily-app-session";
  const $ = (id) => document.getElementById(id);

  // ---------- data ----------
  const DEFAULT_ACTIVITIES = [
    { id: "meditation", name: "Meditation", icon: "🧘", minutes: 15, goal: null, videos: [] },
    { id: "yoga", name: "Yoga – breathing", icon: "🌬️", minutes: 15, goal: null, videos: [] },
    { id: "walk", name: "Walking", icon: "🚶", minutes: 60, goal: { count: 10000, unit: "steps" }, videos: [] },
    { id: "reading", name: "Reading", icon: "📖", minutes: 15, goal: null, videos: [] },
  ];

  let state = load();

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.activities)) {
        s.days = s.days || {};
        s.settings = Object.assign({ screenGoal: 120, chime: true, awake: true }, s.settings);
        return s;
      }
    } catch { /* fall through to defaults */ }
    return {
      activities: structuredClone(DEFAULT_ACTIVITIES),
      days: {},
      settings: { screenGoal: 120, chime: true, awake: true },
    };
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

  const pad = (n) => String(n).padStart(2, "0");
  const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dateKey(d); };
  const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const uid = () => Math.random().toString(36).slice(2, 10);

  function day(k, create) {
    let d = state.days[k];
    if (!d && create) d = state.days[k] = { sessions: [], counts: {}, screen: [] };
    return d || { sessions: [], counts: {}, screen: [] };
  }
  function fmtMin(m) {
    m = Math.round(m);
    if (m < 60) return `${m}m`;
    return `${Math.floor(m / 60)}h ${pad(m % 60)}m`;
  }
  function el(tag, attrs = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid);
    return e;
  }

  // ---------- progress ----------
  function progress(a, k) {
    const d = day(k);
    const minutes = d.sessions.filter((s) => s.a === a.id).reduce((t, s) => t + s.min, 0);
    const count = d.counts[a.id] || 0;
    const ratio = a.goal ? count / a.goal.count : minutes / a.minutes;
    return { minutes, count, ratio: Math.min(1, ratio), done: ratio >= 1 };
  }
  function streak(a, k) {
    let n = 0;
    let cur = progress(a, k).done ? k : addDays(k, -1);
    while (progress(a, cur).done) { n++; cur = addDays(cur, -1); }
    return n;
  }

  // ---------- tabs ----------
  const VIEWS = ["today", "activities", "screen", "more"];
  function route() {
    const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "today";
    VIEWS.forEach((x) => { $(`view-${x}`).hidden = x !== v; });
    document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("active", a.hash === `#${v}`));
    render();
  }
  window.addEventListener("hashchange", route);

  function render() {
    $("today-label").textContent = new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
    renderToday();
    renderActivities();
    renderScreen();
    $("set-chime").checked = state.settings.chime;
    $("set-awake").checked = state.settings.awake;
  }

  // ---------- TODAY ----------
  let viewDate = dateKey();

  function renderToday() {
    const today = dateKey();
    if (viewDate > today) viewDate = today;
    const isToday = viewDate === today;
    $("day-title").textContent = isToday ? "Today"
      : fromKey(viewDate).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
    $("day-next").disabled = isToday;

    const list = $("today-list");
    list.replaceChildren();
    let doneCount = 0;
    if (!state.activities.length) {
      list.append(el("p", { class: "muted" }, "No activities yet. Add some on the Activities tab."));
    }
    for (const a of state.activities) {
      const p = progress(a, viewDate);
      if (p.done) doneCount++;
      const st = streak(a, viewDate);
      const meta = a.goal
        ? `${p.count.toLocaleString()} / ${a.goal.count.toLocaleString()} ${a.goal.unit}` + (p.minutes ? ` · ${p.minutes} min` : "")
        : `${p.minutes} / ${a.minutes} min`;
      const card = el("div", { class: "act" + (p.done ? " done" : "") },
        el("div", { class: "icon" }, a.icon || "•"),
        el("div", { class: "name" }, a.name),
        el("div", { class: "actions" },
          isToday ? el("button", { type: "button", onclick: () => openSession(a.id) }, "▶ Start") : null,
          el("button", { type: "button", class: "secondary small", onclick: () => quickLog(a) }, "+ Log")),
        el("div", { class: "meta" }, meta, " ",
          p.done ? el("span", { class: "badge" }, "✓ Done") : null, " ",
          st > 1 ? el("span", { class: "streak" }, `🔥 ${st} days`) : null),
        el("div", { class: "bar", role: "progressbar", "aria-valuenow": Math.round(p.ratio * 100), "aria-valuemin": 0, "aria-valuemax": 100 },
          el("span", { style: `width:${p.ratio * 100}%` })));

      if (a.goal) {
        const inp = el("input", { type: "number", min: 0, inputmode: "numeric", value: p.count || "", placeholder: a.goal.unit, "aria-label": `${a.goal.unit} for ${a.name}` });
        const saveCount = () => {
          const n = Math.max(0, Math.round(Number(inp.value) || 0));
          day(viewDate, true).counts[a.id] = n;
          save(); render();
        };
        inp.addEventListener("keydown", (e) => { if (e.key === "Enter") saveCount(); });
        card.append(el("div", { class: "count-row" }, inp,
          el("button", { type: "button", class: "secondary small", onclick: saveCount }, `Save ${a.goal.unit}`),
          /step/i.test(a.goal.unit) ? el("button", { type: "button", class: "secondary small", title: "Paste the steps your Apple Health shortcut copied",
            onclick: () => pasteSteps(a, viewDate) }, "📋 Paste") : null));
      }

      const sessions = day(viewDate).sessions.filter((s) => s.a === a.id);
      if (sessions.length) {
        card.append(el("div", { class: "meta", style: "grid-column:1/-1;margin-top:.4rem" },
          sessions.map((s) => el("span", { style: "margin-right:.6rem;white-space:nowrap" },
            `${clock(s.at)} · ${s.min} min `,
            el("button", { type: "button", class: "ghost", style: "font-size:.9rem;padding:0 .2rem;min-height:0",
              title: "Remove this entry", "aria-label": "Remove this entry",
              onclick: () => {
                if (!confirm(`Remove the ${s.min} min entry at ${clock(s.at)}?`)) return;
                const d = day(viewDate, true);
                d.sessions = d.sessions.filter((x) => x !== s);
                save(); render();
              } }, "✕")))));
      }
      list.append(card);
    }
    $("day-summary").textContent = state.activities.length ? `${doneCount} of ${state.activities.length} done` : "";
  }

  function quickLog(a) {
    const v = prompt(`Log ${a.name} without the timer. How many minutes?`, a.minutes);
    if (v == null) return;
    const min = Math.round(Number(v));
    if (!(min > 0)) return;
    const at = viewDate === dateKey() ? Date.now() : fromKey(viewDate).setHours(12);
    day(viewDate, true).sessions.push({ a: a.id, min, at });
    save(); render();
  }

  // ---------- steps from Apple Health (via an iPhone Shortcut) ----------
  const stepsActivity = () => state.activities.find((a) => a.goal && /step/i.test(a.goal.unit));
  function parseCount(text) {
    const m = String(text || "").replace(/[,\s]/g, "").match(/\d+(\.\d+)?/);
    return m ? Math.round(Number(m[0])) : null;
  }
  function setSteps(a, k, n, source) {
    day(k, true).counts[a.id] = n;
    save(); render();
    toast(`${a.name}: ${n.toLocaleString()} ${a.goal.unit} saved${source ? ` from ${source}` : ""}`);
  }
  async function pasteSteps(a, k) {
    let text = null;
    try { text = await navigator.clipboard.readText(); } catch { /* blocked or denied */ }
    const n = parseCount(text);
    if (n == null) {
      alert("No step count found on the clipboard. Run your \"Daily steps\" shortcut first (see the More tab), then tap Paste.");
      return;
    }
    setSteps(a, k, n, "Apple Health");
  }
  // Opening Daily with ?steps=8432 (optionally &date=YYYY-MM-DD) saves the steps.
  function stepsFromUrl() {
    const q = new URLSearchParams(location.search);
    if (!q.has("steps")) return;
    const n = parseCount(q.get("steps"));
    const k = /^\d{4}-\d{2}-\d{2}$/.test(q.get("date") || "") ? q.get("date") : dateKey();
    history.replaceState(null, "", location.pathname + location.hash);
    const a = stepsActivity();
    if (!a) return toast("Add an activity with a goal in steps to save step counts.");
    if (n != null) setSteps(a, k, n, "Apple Health");
  }
  let toastTimer = null;
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 4000);
  }

  $("day-prev").addEventListener("click", () => { viewDate = addDays(viewDate, -1); renderToday(); });
  $("day-next").addEventListener("click", () => { viewDate = addDays(viewDate, 1); renderToday(); });

  // ---------- YouTube links ----------
  function parseYouTube(text) {
    text = (text || "").trim();
    if (/^[\w-]{11}$/.test(text)) return { v: text, list: null };
    let u;
    try { u = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`); } catch { return null; }
    const host = u.hostname.replace(/^(www|m|music)\./, "");
    let v = null;
    if (host === "youtu.be") v = u.pathname.slice(1).split("/")[0];
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      v = u.searchParams.get("v");
      const m = u.pathname.match(/^\/(shorts|embed|live|v)\/([\w-]{11})/);
      if (m) v = m[2];
    } else return null;
    const list = u.searchParams.get("list");
    if (v && !/^[\w-]{11}$/.test(v)) v = null;
    if (!v && !list) return null;
    return { v, list };
  }
  const thumb = (vid) => vid.v ? `https://i.ytimg.com/vi/${vid.v}/mqdefault.jpg` : null;
  const vidLabel = (vid, i) => vid.title || (vid.v ? `Video ${i + 1}` : `Playlist ${i + 1}`);

  // ---------- ACTIVITIES ----------
  function renderActivities() {
    const list = $("activity-list");
    list.replaceChildren();
    state.activities.forEach((a, i) => {
      const bits = [`${a.minutes} min timer`];
      if (a.goal) bits.push(`goal ${a.goal.count.toLocaleString()} ${a.goal.unit}`);
      bits.push(a.videos.length ? `${a.videos.length} video${a.videos.length > 1 ? "s" : ""}` : "no videos");
      list.append(el("div", { class: "card act-edit" },
        el("div", { class: "order" },
          el("button", { type: "button", class: "secondary", disabled: i === 0, "aria-label": "Move up", onclick: () => move(i, -1) }, "↑"),
          el("button", { type: "button", class: "secondary", disabled: i === state.activities.length - 1, "aria-label": "Move down", onclick: () => move(i, 1) }, "↓")),
        el("div", { class: "icon" }, a.icon || "•"),
        el("div", { class: "grow" }, el("strong", {}, a.name), el("div", { class: "muted" }, bits.join(" · "))),
        el("button", { type: "button", class: "secondary", onclick: () => openEditor(a.id) }, "Edit")));
    });
  }
  function move(i, dir) {
    const arr = state.activities;
    [arr[i], arr[i + dir]] = [arr[i + dir], arr[i]];
    save(); render();
  }

  let editing = null; // { id|null, videos: [] }
  const dlg = $("edit-dialog");

  function openEditor(id) {
    const a = state.activities.find((x) => x.id === id);
    editing = { id: a ? a.id : null, videos: a ? structuredClone(a.videos) : [] };
    $("edit-heading").textContent = a ? `Edit ${a.name}` : "New activity";
    $("e-name").value = a ? a.name : "";
    $("e-icon").value = a ? a.icon : "";
    $("e-minutes").value = a ? a.minutes : 15;
    $("e-goal").value = a && a.goal ? a.goal.count : "";
    $("e-unit").value = a && a.goal ? a.goal.unit : "";
    $("e-url").value = ""; $("e-vlabel").value = "";
    urlMsg();
    $("e-delete").hidden = !a;
    renderEditVideos();
    dlg.showModal();
  }
  function urlMsg(text) {
    const m = $("e-url-msg");
    m.classList.toggle("err", !!text);
    m.textContent = text || "Videos, Shorts and playlist links all work. If a video ends before the timer, the next one plays.";
  }
  function renderEditVideos() {
    const ul = $("e-videos");
    ul.replaceChildren();
    if (!editing.videos.length) ul.append(el("li", { class: "muted" }, "No videos yet."));
    editing.videos.forEach((vid, i) => {
      const t = thumb(vid);
      ul.append(el("li", {},
        t ? el("img", { src: t, alt: "", loading: "lazy" }) : el("span", { style: "font-size:1.5rem;width:72px;text-align:center" }, "≡"),
        el("span", { class: "grow" }, vidLabel(vid, i)),
        el("button", { type: "button", class: "secondary small", disabled: i === 0, "aria-label": "Move up",
          onclick: () => { [editing.videos[i - 1], editing.videos[i]] = [editing.videos[i], editing.videos[i - 1]]; renderEditVideos(); } }, "↑"),
        el("button", { type: "button", class: "danger small", "aria-label": "Remove video",
          onclick: () => { editing.videos.splice(i, 1); renderEditVideos(); } }, "✕")));
    });
  }
  function addVideoFromInputs() {
    const raw = $("e-url").value;
    if (!raw.trim()) return true;
    const p = parseYouTube(raw);
    if (!p) { urlMsg("That doesn't look like a YouTube link. Copy it from YouTube's Share button."); return false; }
    editing.videos.push({ v: p.v, list: p.list, title: $("e-vlabel").value.trim() });
    $("e-url").value = ""; $("e-vlabel").value = "";
    urlMsg();
    renderEditVideos();
    return true;
  }
  $("e-add-video").addEventListener("click", addVideoFromInputs);
  ["e-url", "e-vlabel"].forEach((id) => $(id).addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); addVideoFromInputs(); }
  }));
  $("e-delete").addEventListener("click", () => {
    const a = state.activities.find((x) => x.id === editing.id);
    if (!a || !confirm(`Delete "${a.name}"? Its past entries are hidden too.`)) return;
    state.activities = state.activities.filter((x) => x.id !== a.id);
    save(); dlg.close("deleted"); render();
  });
  $("edit-form").addEventListener("submit", (e) => {
    if (e.submitter && e.submitter.value === "cancel") return;
    if (!addVideoFromInputs()) { e.preventDefault(); return; }
    const goalN = Math.round(Number($("e-goal").value));
    const a = {
      id: editing.id || uid(),
      name: $("e-name").value.trim() || "Activity",
      icon: $("e-icon").value.trim() || "⭐",
      minutes: Math.max(1, Math.round(Number($("e-minutes").value) || 15)),
      goal: goalN > 0 ? { count: goalN, unit: $("e-unit").value.trim() || "times" } : null,
      videos: editing.videos,
    };
    const i = state.activities.findIndex((x) => x.id === a.id);
    if (i >= 0) state.activities[i] = a; else state.activities.push(a);
    save(); render();
  });
  $("add-activity").addEventListener("click", () => openEditor(null));

  // ---------- SESSION ----------
  // run: { a: activityId, total: ms, endAt: ms|null (running), left: ms|null (paused), vi: video index, started: ms }
  let run = null;
  let tickTimer = null;
  let player = null;
  let wakeLock = null;
  let audioCtx = null;
  let setupMinutes = 15;

  const act = (id) => state.activities.find((a) => a.id === id);
  const persistRun = () => run ? localStorage.setItem(SESSION_KEY, JSON.stringify(run)) : localStorage.removeItem(SESSION_KEY);
  const leftMs = () => !run ? 0 : run.endAt != null ? Math.max(0, run.endAt - Date.now()) : run.left;

  function showStage(stage) {
    $("s-setup").hidden = stage !== "setup";
    $("s-running").hidden = stage !== "running";
    $("s-done").hidden = stage !== "done";
  }

  function openSession(id) {
    const a = act(id);
    if (!a) return;
    if (run && run.a !== id) {
      alert(`${act(run.a)?.name || "Another activity"} is still running. Finish it first.`);
      return openRunning();
    }
    $("session").hidden = false;
    $("s-title").textContent = `${a.icon} ${a.name}`;
    if (run) return openRunning();

    setupId = id;
    setupMinutes = a.minutes;
    const chips = $("s-chips");
    chips.replaceChildren();
    [...new Set([5, 10, 15, 20, 30, 45, 60, a.minutes])].sort((x, y) => x - y).forEach((m) => {
      chips.append(el("button", { type: "button", "data-m": m, onclick: () => setMinutes(m) }, `${m}`));
    });
    setMinutes(a.minutes);

    const pick = $("s-video-pick");
    pick.replaceChildren(...a.videos.map((v, i) => el("option", { value: i }, vidLabel(v, i))), el("option", { value: -1 }, "No video (timer only)"));
    pick.value = a.videos.length ? 0 : -1;
    $("s-video-pick-wrap").hidden = !a.videos.length;
    showStage("setup");
    cueVideo(a, Number(pick.value));
  }
  function setMinutes(m) {
    setupMinutes = m;
    $("s-minutes").value = m;
    document.querySelectorAll("#s-chips button").forEach((b) => b.classList.toggle("on", Number(b.dataset.m) === m));
  }
  $("s-minutes").addEventListener("input", () => {
    const m = Math.round(Number($("s-minutes").value));
    if (m > 0) setMinutes(m);
  });
  $("s-video-pick").addEventListener("change", () => {
    const a = act(currentSetupId());
    if (a) cueVideo(a, Number($("s-video-pick").value));
  });
  let setupId = null;
  const currentSetupId = () => setupId;

  $("s-start").addEventListener("click", () => {
    const id = currentSetupId();
    const a = act(id);
    if (!a) return;
    const total = Math.max(1, setupMinutes) * 60000;
    run = { a: id, total, endAt: Date.now() + total, left: null, vi: Number($("s-video-pick").value), started: Date.now() };
    persistRun();
    unlockAudio();
    if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
    if (player && run.vi >= 0) { try { player.playVideo(); } catch { /* not ready yet */ } }
    openRunning();
  });

  function openRunning() {
    const a = act(run.a);
    $("session").hidden = false;
    $("s-title").textContent = a ? `${a.icon} ${a.name}` : "Session";
    showStage("running");
    $("s-pause").textContent = run.endAt == null ? "Resume" : "Pause";
    if (a && run.vi >= 0 && a.videos[run.vi] && !player) cueVideo(a, run.vi, run.endAt != null);
    $("s-player-wrap").hidden = !(a && run.vi >= 0 && a.videos[run.vi]);
    keepAwake();
    clearInterval(tickTimer);
    tickTimer = setInterval(tick, 250);
    tick();
  }

  function tick() {
    if (!run) return;
    const left = leftMs();
    const secs = Math.ceil(left / 1000);
    $("s-left").textContent = `${Math.floor(secs / 60)}:${pad(secs % 60)}`;
    $("s-ends").textContent = run.endAt != null ? `ends ${clock(run.endAt)}` : "paused";
    const ring = $("s-ring");
    const C = 2 * Math.PI * 54;
    ring.style.strokeDasharray = C;
    ring.style.strokeDashoffset = C * (1 - left / run.total);
    if (left <= 0 && run.endAt != null) finish(true);
  }

  $("s-pause").addEventListener("click", () => {
    if (!run) return;
    if (run.endAt != null) {
      run.left = leftMs(); run.endAt = null;
      if (player) try { player.pauseVideo(); } catch { /* ignore */ }
      $("s-pause").textContent = "Resume";
    } else {
      run.endAt = Date.now() + run.left; run.left = null;
      if (player && run.vi >= 0) try { player.playVideo(); } catch { /* ignore */ }
      $("s-pause").textContent = "Pause";
    }
    persistRun(); tick();
  });
  $("s-plus").addEventListener("click", () => {
    if (!run) return;
    run.total += 5 * 60000;
    if (run.endAt != null) run.endAt += 5 * 60000; else run.left += 5 * 60000;
    persistRun(); tick();
  });
  $("s-stop").addEventListener("click", () => {
    if (!run) return;
    const min = Math.round((run.total - leftMs()) / 60000);
    if (confirm(min > 0 ? `Finish now and save ${min} min?` : "Less than a minute so far. Finish without saving?")) finish(false);
  });
  $("s-close").addEventListener("click", () => {
    if (run) return $("s-stop").click();
    closeSession();
  });
  $("s-done-close").addEventListener("click", closeSession);

  function closeSession() {
    $("session").hidden = true;
    destroyPlayer();
    location.hash = "#today";
    render();
  }

  function finish(completed) {
    if (!run) return;
    const r = run;
    run = null; persistRun();
    clearInterval(tickTimer);
    if (player) try { player.pauseVideo(); } catch { /* ignore */ }
    releaseWake();
    const elapsed = completed ? r.total : r.total - (r.endAt != null ? Math.max(0, r.endAt - Date.now()) : r.left);
    const min = Math.round(elapsed / 60000);
    const a = act(r.a);
    if (min > 0) {
      day(dateKey(new Date(r.started)), true).sessions.push({ a: r.a, min, at: r.started });
      save();
    }
    if (completed) {
      chime();
      if (navigator.vibrate) navigator.vibrate([400, 200, 400]);
      notify(`${a ? a.name : "Session"} done`, `${min} minutes complete.`);
    }
    $("s-done-text").textContent = min > 0
      ? `${completed ? "Time's up! " : ""}${min} min of ${a ? a.name.toLowerCase() : "activity"} saved.`
      : "Nothing saved (under a minute).";
    showStage("done");
    $("s-player-wrap").hidden = true;
    destroyPlayer();
    render();
  }

  // Timers slow down in the background: catch up as soon as the page is visible again.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (run) { tick(); keepAwake(); }
    render();
  });

  // ---------- YouTube player ----------
  let ytReady = null;
  function loadYT() {
    if (ytReady) return ytReady;
    ytReady = new Promise((resolve, reject) => {
      if (window.YT && window.YT.Player) return resolve(window.YT);
      window.onYouTubeIframeAPIReady = () => resolve(window.YT);
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      s.onerror = () => { ytReady = null; reject(new Error("offline")); };
      document.head.append(s);
    });
    return ytReady;
  }
  function destroyPlayer() {
    if (player) { try { player.destroy(); } catch { /* ignore */ } }
    player = null;
    $("s-player-wrap").replaceChildren(el("div", { id: "s-player" }));
  }
  function cueVideo(a, vi, autoplay = false) {
    destroyPlayer();
    const vid = a.videos[vi];
    $("s-player-wrap").hidden = !vid;
    if (!vid) return;
    $("s-hint").textContent = "Keep this screen open: on most phones videos stop when the screen locks or you switch apps. The timer keeps counting either way.";
    loadYT().then((YT) => {
      const opts = {
        width: "100%", height: "100%",
        playerVars: { playsinline: 1, rel: 0, autoplay: autoplay ? 1 : 0 },
        events: {
          onReady: () => { if (run && run.endAt != null) try { player.playVideo(); } catch { /* ignore */ } },
          onStateChange: (e) => onPlayerState(e, YT),
        },
      };
      if (vid.v) opts.videoId = vid.v;
      if (vid.list) { opts.playerVars.listType = "playlist"; opts.playerVars.list = vid.list; }
      player = new YT.Player("s-player", opts);
    }).catch(() => {
      $("s-hint").textContent = "Couldn't load YouTube (are you offline?). The timer still works.";
    });
  }
  function onPlayerState(e, YT) {
    if (!run) return;
    const a = act(run.a);
    // Remember the real video title the first time it plays.
    if (e.data === YT.PlayerState.PLAYING && a && a.videos[run.vi] && !a.videos[run.vi].title) {
      try {
        const t = player.getVideoData().title;
        if (t) { a.videos[run.vi].title = t; save(); }
      } catch { /* ignore */ }
    }
    // Video finished but time is left: play the next video (or this one again).
    if (e.data === YT.PlayerState.ENDED && run.endAt != null && leftMs() > 1500 && a && a.videos.length) {
      run.vi = (run.vi + 1) % a.videos.length;
      persistRun();
      cueVideo(a, run.vi, true);
    }
  }

  // ---------- chime, notification, wake lock ----------
  function unlockAudio() {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
    } catch { audioCtx = null; }
  }
  function chime() {
    if (!state.settings.chime || !audioCtx) return;
    const now = audioCtx.currentTime;
    [0, 1.2, 2.4].forEach((t, i) => {
      [528, 792].forEach((f) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = "sine"; o.frequency.value = f * (i === 2 ? 1.25 : 1);
        g.gain.setValueAtTime(0.0001, now + t);
        g.gain.exponentialRampToValueAtTime(0.25, now + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + t + 2.2);
        o.connect(g).connect(audioCtx.destination);
        o.start(now + t); o.stop(now + t + 2.3);
      });
    });
  }
  function notify(title, body) {
    if (document.visibilityState === "visible" || !("Notification" in window) || Notification.permission !== "granted") return;
    const opts = { body, icon: "icons/icon-192.png", tag: "daily-session" };
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready.then((r) => r.showNotification(title, opts));
    } else {
      try { new Notification(title, opts); } catch { /* ignore */ }
    }
  }
  async function keepAwake() {
    if (!state.settings.awake || !("wakeLock" in navigator) || wakeLock) return;
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } catch { /* not allowed right now */ }
  }
  function releaseWake() { if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; } }

  // ---------- SCREEN TIME ----------
  const SVGNS = "http://www.w3.org/2000/svg";
  function svg(tag, attrs = {}, ...kids) {
    const e = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    for (const kid of kids.flat()) if (kid != null) e.append(kid);
    return e;
  }
  const tip = (text) => svg("title", {}, text);
  const screenTotal = (k) => { const s = day(k).screen; return s.length ? s[s.length - 1].min : null; };

  function renderScreen() {
    const k = dateKey();
    const goal = state.settings.screenGoal;
    const total = screenTotal(k);
    $("screen-goal").value = goal;
    $("screen-total").textContent = total == null ? "—" : fmtMin(total);
    $("screen-goal-note").textContent = total == null ? `Goal: under ${fmtMin(goal)}`
      : total > goal ? `⚠ ${fmtMin(total - goal)} over your ${fmtMin(goal)} goal`
      : `${fmtMin(goal - total)} left of your ${fmtMin(goal)} goal`;

    // meter
    const pct = total == null ? 0 : Math.min(1, total / goal);
    const C = 2 * Math.PI * 40;
    const over = total != null && total > goal;
    $("screen-meter").replaceChildren(svg("svg", { viewBox: "0 0 100 100", role: "img", "aria-label": `${Math.round(pct * 100)}% of goal` },
      svg("circle", { cx: 50, cy: 50, r: 40, fill: "none", stroke: "var(--line)", "stroke-width": 10 }),
      svg("circle", { cx: 50, cy: 50, r: 40, fill: "none", stroke: over ? "var(--danger)" : "var(--series)", "stroke-width": 10,
        "stroke-linecap": "round", "stroke-dasharray": `${C * pct} ${C}`, transform: "rotate(-90 50 50)" }),
      svg("text", { x: 50, y: 56, "text-anchor": "middle", "font-size": 18, "font-weight": 700, fill: "var(--ink)" },
        total == null ? "—" : `${Math.round((total / goal) * 100)}%`)));

    renderDayChart(k, goal);
    renderWeekChart(k, goal);

    const ul = $("screen-readings");
    ul.replaceChildren();
    const readings = day(k).screen.slice().reverse();
    readings.forEach((r) => ul.append(el("li", {},
      el("span", {}, `${clock(r.at)} — ${fmtMin(r.min)}`),
      el("button", { type: "button", "aria-label": "Remove reading", title: "Remove reading", onclick: () => {
        const d = day(k, true);
        d.screen = d.screen.filter((x) => x !== r);
        save(); render();
      } }, "✕"))));
  }

  function renderDayChart(k, goal) {
    const W = 360, H = 200, L = 44, R = 12, T = 14, B = 28;
    const pts = day(k).screen;
    const maxY = Math.max(goal, ...pts.map((p) => p.min)) * 1.1;
    const start = fromKey(k).getTime();
    const x = (ms) => L + ((ms - start) / 86400000) * (W - L - R);
    const y = (m) => H - B - (m / maxY) * (H - T - B);
    const g = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Screen time through the day" });
    // grid + y labels (hours)
    const step = maxY > 360 ? 120 : maxY > 150 ? 60 : 30;
    for (let m = 0; m <= maxY; m += step) {
      g.append(svg("line", { x1: L, x2: W - R, y1: y(m), y2: y(m), class: "grid" }),
        svg("text", { x: L - 6, y: y(m) + 4, "text-anchor": "end", class: "axis" }, fmtMin(m)));
    }
    for (let h = 0; h <= 24; h += 6) {
      const label = h === 0 || h === 24 ? "12am" : h === 12 ? "12pm" : h < 12 ? `${h}am` : `${h - 12}pm`;
      g.append(svg("text", { x: x(start + h * 3600000), y: H - 8, "text-anchor": "middle", class: "axis" }, label));
    }
    g.append(svg("line", { x1: L, x2: W - R, y1: y(goal), y2: y(goal), class: "goal" }),
      svg("text", { x: W - R, y: y(goal) - 5, "text-anchor": "end", class: "axis" }, `goal ${fmtMin(goal)}`));
    if (!pts.length) {
      g.append(svg("text", { x: (L + W) / 2, y: H / 2, "text-anchor": "middle", class: "empty" }, "No readings yet today"));
    } else {
      const line = [[x(start), y(0)], ...pts.map((p) => [x(p.at), y(p.min)])];
      g.append(svg("polyline", { points: line.map((p) => p.join(",")).join(" "), class: "line" }));
      pts.forEach((p) => g.append(svg("circle", { cx: x(p.at), cy: y(p.min), r: 5, class: "dot" },
        tip(`${clock(p.at)}: ${fmtMin(p.min)}`))));
      const last = pts[pts.length - 1];
      g.append(svg("text", { x: x(last.at), y: y(last.min) - 10, "text-anchor": "middle", class: "val" }, fmtMin(last.min)));
    }
    $("screen-day-chart").replaceChildren(g);
  }

  function renderWeekChart(k, goal) {
    const W = 360, H = 180, L = 44, R = 12, T = 18, B = 28;
    const days = [...Array(7)].map((_, i) => addDays(k, i - 6));
    const vals = days.map((d) => screenTotal(d));
    const maxY = Math.max(goal, ...vals.map((v) => v || 0)) * 1.1;
    const y = (m) => H - B - (m / maxY) * (H - T - B);
    const slot = (W - L - R) / 7;
    const bw = Math.min(32, slot - 8);
    const g = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Screen time, last 7 days" });
    g.append(svg("line", { x1: L, x2: W - R, y1: y(0), y2: y(0), class: "grid" }),
      svg("line", { x1: L, x2: W - R, y1: y(goal), y2: y(goal), class: "goal" }),
      svg("text", { x: L - 6, y: y(goal) + 4, "text-anchor": "end", class: "axis" }, fmtMin(goal)));
    days.forEach((d, i) => {
      const cx = L + slot * i + slot / 2;
      const v = vals[i];
      const name = i === 6 ? "Today" : fromKey(d).toLocaleDateString([], { weekday: "short" });
      g.append(svg("text", { x: cx, y: H - 8, "text-anchor": "middle", class: "axis" }, name));
      if (v == null) return;
      const top = y(v), h = Math.max(0, y(0) - top);
      const r = Math.min(4, h / 2, bw / 2);
      // rounded top, square base on the axis
      const path = `M${cx - bw / 2},${y(0)} V${top + r} Q${cx - bw / 2},${top} ${cx - bw / 2 + r},${top} H${cx + bw / 2 - r} Q${cx + bw / 2},${top} ${cx + bw / 2},${top + r} V${y(0)} Z`;
      g.append(svg("path", { d: path, class: "mark" }, tip(`${name}: ${fmtMin(v)}`)));
      if (i === 6 || v === Math.max(...vals.filter((x) => x != null))) {
        g.append(svg("text", { x: cx, y: top - 5, "text-anchor": "middle", class: "val" }, fmtMin(v)));
      }
    });
    $("screen-week-chart").replaceChildren(g);
  }

  $("screen-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const h = Number($("screen-h").value) || 0, m = Number($("screen-m").value) || 0;
    const min = Math.round(h * 60 + m);
    if (min <= 0 || min > 1440) return alert("Enter today's screen time, e.g. 2 hours 15 minutes.");
    const d = day(dateKey(), true);
    const prev = d.screen.length ? d.screen[d.screen.length - 1].min : 0;
    if (min < prev && !confirm(`That's less than your last reading (${fmtMin(prev)}). Save anyway?`)) return;
    d.screen.push({ at: Date.now(), min });
    $("screen-h").value = ""; $("screen-m").value = "";
    save(); render();
  });
  $("screen-goal").addEventListener("change", () => {
    const v = Math.round(Number($("screen-goal").value));
    if (v >= 15 && v <= 1440) { state.settings.screenGoal = v; save(); render(); }
  });

  // ---------- settings & backup ----------
  $("set-chime").addEventListener("change", (e) => { state.settings.chime = e.target.checked; save(); });
  $("set-awake").addEventListener("change", (e) => { state.settings.awake = e.target.checked; save(); });

  $("export-btn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = el("a", { href: URL.createObjectURL(blob), download: `daily-backup-${dateKey()}.json` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $("import-file").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data || !Array.isArray(data.activities)) throw new Error("bad");
      if (!confirm("Replace everything on this device with this backup?")) return;
      localStorage.setItem(KEY, JSON.stringify(data));
      state = load(); render();
      alert("Backup restored.");
    } catch { alert("That file isn't a Daily backup."); }
  });

  // ---------- install ----------
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); deferredPrompt = e; $("install-btn").hidden = false;
  });
  $("install-btn").addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null; $("install-btn").hidden = true;
  });

  // ---------- start ----------
  route();
  stepsFromUrl();
  // Resume a session that was running when the app was closed or reloaded.
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION_KEY));
    if (saved && act(saved.a)) {
      run = saved;
      $("session").hidden = false;
      $("s-title").textContent = `${act(run.a).icon} ${act(run.a).name}`;
      if (run.endAt != null && run.endAt <= Date.now()) finish(true);
      else openRunning();
    } else localStorage.removeItem(SESSION_KEY);
  } catch { localStorage.removeItem(SESSION_KEY); }

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js");
})();
