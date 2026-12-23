(() => {
  "use strict";

  const KEY = "goals-app-v1";
  const $ = (id) => document.getElementById(id);

  // ---------- dates (all dates are local "YYYY-MM-DD" strings, so they compare as text) ----------
  const pad = (n) => String(n).padStart(2, "0");
  const dateKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dateKey(d); };
  const isDate = (k) => typeof k === "string" && /^\d{4}-\d{2}-\d{2}$/.test(k) && dateKey(fromKey(k)) === k;
  const fmt = (k, opts = { day: "numeric", month: "short", year: "numeric" }) => fromKey(k).toLocaleDateString([], opts);
  function addYears(k, n) {
    const d = fromKey(k), m = d.getMonth();
    d.setFullYear(d.getFullYear() + n);
    if (d.getMonth() !== m) d.setDate(0); // 29 Feb -> 28 Feb
    return dateKey(d);
  }

  // ---------- periods ----------
  const FREQS = ["daily", "weekly", "monthly", "quarterly"];
  const FREQ = {
    daily: { name: "Daily", unit: "day" },
    weekly: { name: "Weekly", unit: "week" },
    monthly: { name: "Monthly", unit: "month" },
    quarterly: { name: "Quarterly", unit: "quarter" },
  };
  // The period containing date k, moved by n periods. Weeks start on Monday.
  function period(freq, k, n = 0) {
    const d = fromKey(k), y = d.getFullYear(), m = d.getMonth();
    if (freq === "daily") { const s = addDays(k, n); return { start: s, end: s }; }
    if (freq === "weekly") {
      const s = addDays(k, -((d.getDay() + 6) % 7) + n * 7);
      return { start: s, end: addDays(s, 6) };
    }
    const len = freq === "monthly" ? 1 : 3;
    const first = m - (m % len) + n * len;
    return { start: dateKey(new Date(y, first, 1)), end: dateKey(new Date(y, first + len, 0)) };
  }
  function periodLabel(freq, p) {
    if (freq === "daily") return fmt(p.start, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    if (freq === "weekly") return `${fmt(p.start, { day: "numeric", month: "short" })} – ${fmt(p.end)}`;
    if (freq === "monthly") return fmt(p.start, { month: "long", year: "numeric" });
    return `${fmt(p.start, { month: "short" })} – ${fmt(p.end, { month: "short", year: "numeric" })}`;
  }

  // ---------- data ----------
  // goal:   { id, title, area, why, start, target, status: active|paused|achieved, closedOn, milestones: [{ id, title, note, due, doneOn }] }
  // action: { id, goalId, title, freq, times, days: [0-6], start, stoppedOn, log: { date: count } }
  const ALL_DAYS = [1, 2, 3, 4, 5, 6, 0];
  const uid = () => Math.random().toString(36).slice(2, 10);
  let state = load();

  // Accepts anything and returns only well-formed data, so a damaged backup can't break the app.
  function clean(s) {
    const text = (v, d = "") => (typeof v === "string" ? v : d);
    const today = dateKey();
    const goals = s.goals.filter((g) => g && g.id && text(g.title)).map((g) => {
      const status = ["active", "paused", "achieved"].includes(g.status) ? g.status : "active";
      return {
        id: String(g.id), title: g.title, why: text(g.why),
        area: g.area === "professional" ? "professional" : "personal",
        start: isDate(g.start) ? g.start : today,
        target: isDate(g.target) ? g.target : addYears(today, 1),
        status, closedOn: status === "active" ? null : isDate(g.closedOn) ? g.closedOn : today,
        milestones: (Array.isArray(g.milestones) ? g.milestones : []).filter((m) => m && text(m.title)).map((m) => ({
          id: String(m.id || uid()), title: m.title, note: text(m.note), due: isDate(m.due) ? m.due : today,
          doneOn: isDate(m.doneOn) ? m.doneOn : null,
        })),
      };
    });
    const ids = new Set(goals.map((g) => g.id));
    const actions = (Array.isArray(s.actions) ? s.actions : []).filter((a) => a && a.id && text(a.title) && ids.has(String(a.goalId))).map((a) => {
      const days = Array.isArray(a.days) ? ALL_DAYS.filter((d) => a.days.includes(d)) : [];
      return {
        id: String(a.id), goalId: String(a.goalId), title: a.title,
        freq: FREQS.includes(a.freq) ? a.freq : "daily",
        times: Math.min(999, Math.max(1, Math.round(Number(a.times)) || 1)),
        days: days.length ? days : ALL_DAYS.slice(),
        start: isDate(a.start) ? a.start : today,
        stoppedOn: isDate(a.stoppedOn) ? a.stoppedOn : null,
        log: Object.fromEntries(Object.entries(a.log || {}).filter(([k, n]) => isDate(k) && Number.isInteger(n) && n > 0)),
      };
    });
    return { goals, actions, lastBackup: isDate(s.lastBackup) ? s.lastBackup : null };
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.goals)) return clean(s);
    } catch { /* start empty */ }
    return { goals: [], actions: [], lastBackup: null };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch { toast("Couldn't save: this browser's storage is full or blocked."); }
  }
  function commit() { save(); render(); }

  const goalOf = (id) => state.goals.find((g) => g.id === id);
  const actionsOf = (g) => state.actions.filter((a) => a.goalId === g.id);
  const byDue = (a, b) => a.due.localeCompare(b.due);
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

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
  function count(a, p) {
    let n = 0;
    for (const k in a.log) if (k >= p.start && k <= p.end) n += a.log[k];
    return n;
  }
  const isDone = (a, p) => count(a, p) >= a.times;
  const isOffDay = (a, p) => a.freq === "daily" && !a.days.includes(fromKey(p.start).getDay());
  // The first day the action is no longer expected, if it (or its goal) was stopped.
  function endedOn(a) {
    const ends = [a.stoppedOn, goalOf(a.goalId).closedOn].filter(Boolean).sort();
    return ends[0] || null;
  }
  function isExpected(a, p) {
    if (a.start > p.end || isOffDay(a, p)) return false;
    const end = endedOn(a);
    return !end || p.end < end;
  }
  // Recent finished periods plus the current one if already done: "6 of last 8".
  function consistency(a) {
    const today = dateKey();
    let done = 0, total = 0, streak = 0, unbroken = true;
    for (let i = 0; i > -1500; i--) {
      const p = period(a.freq, today, i);
      if (p.end < a.start) break;
      if (!isExpected(a, p)) continue;
      const ok = isDone(a, p);
      if (i === 0 && !ok) continue; // still time to do it
      if (a.start > p.start && !ok) continue; // started part-way through
      if (total < 8) { total++; if (ok) done++; }
      if (ok && unbroken) streak++; else unbroken = false;
      if (!unbroken && total >= 8) break;
    }
    return { done, total, streak };
  }
  function health(g) {
    const today = dateKey();
    if (g.status === "achieved") return { cls: "good", text: `Achieved ${fmt(g.closedOn)}` };
    if (g.status === "paused") return { cls: "", text: "Paused" };
    const late = g.milestones.filter((m) => !m.doneOn && m.due < today).length;
    if (g.target < today) return { cls: "bad", text: "Past target date" };
    if (late) return { cls: "bad", text: `${plural(late, "milestone")} overdue` };
    if (g.start > today) return { cls: "", text: `Starts ${fmt(g.start)}` };
    return g.milestones.length ? { cls: "good", text: "On track" } : { cls: "", text: "No milestones yet" };
  }
  function timeLeft(k) {
    const days = Math.round((fromKey(k) - fromKey(dateKey())) / 864e5);
    if (days < 0) return `${plural(-days, "day")} ago`;
    if (days === 0) return "today";
    if (days < 60) return `${plural(days, "day")} left`;
    if (days < 730) return `${Math.round(days / 30.44)} months left`;
    return `${(days / 365.25).toFixed(1).replace(".0", "")} years left`;
  }

  // ---------- tabs ----------
  let openGoal = null;
  function route() {
    const h = location.hash.slice(1);
    openGoal = h.startsWith("goal/") ? h.slice(5) : null;
    if (openGoal && !goalOf(openGoal)) { location.replace("#goals"); return; }
    const v = openGoal ? "goal" : ["goals", "timeline", "more"].includes(h) ? h : "track";
    for (const x of ["track", "goals", "goal", "timeline", "more"]) $(`view-${x}`).hidden = x !== v;
    document.querySelectorAll("#tabs a").forEach((a) => {
      const on = a.hash === `#${v === "goal" ? "goals" : v}`;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    render();
    scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);

  function render() {
    const focus = document.activeElement && document.activeElement.dataset.k;
    $("today-label").textContent = new Date().toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    renderTracker();
    renderGoals();
    renderGoal();
    renderTimeline();
    $("backup-note").textContent = state.lastBackup ? `Last backup: ${fmt(state.lastBackup)}` : "No backup exported yet.";
    if (focus) {
      // Lists are rebuilt on every change: put keyboard focus back where it was.
      const again = [...document.querySelectorAll("[data-k]")].find((e) => e.dataset.k === focus && e.offsetParent);
      if (again) again.focus({ preventScroll: true });
    }
  }
  function segments(box, items, current, pick) {
    box.replaceChildren(...items.map(([value, label, badge]) =>
      el("button", { type: "button", "aria-pressed": String(value === current), "data-k": `${box.id}-${value}`, onclick: () => pick(value) },
        label, badge ? el("span", { class: "count", "aria-label": `${badge} to do` }, badge) : null)));
  }
  const areaTag = (g) => el("span", { class: `tag ${g.area}` }, g.area === "personal" ? "Personal" : "Professional");

  // ---------- TRACKER ----------
  let freq = "daily";
  let offset = 0; // 0 = current period, -1 = the one before…

  function renderTracker() {
    const today = dateKey();
    const p = period(freq, today, offset);
    const open = (f) => { const now = period(f, today); return state.actions.filter((a) => a.freq === f && isExpected(a, now) && !isDone(a, now)).length; };
    segments($("freq-tabs"), FREQS.map((f) => [f, FREQ[f].name, open(f)]), freq, (f) => { freq = f; offset = 0; render(); });

    $("p-title").textContent = offset === 0 ? (freq === "daily" ? "Today" : `This ${FREQ[freq].unit}`) : periodLabel(freq, p);
    $("p-next").disabled = offset === 0;

    const shown = state.actions.filter((a) => a.freq === freq && (isExpected(a, p) || count(a, p) > 0));
    const done = shown.filter((a) => isDone(a, p)).length;
    $("p-summary").textContent = [offset === 0 && freq !== "daily" ? periodLabel(freq, p) : null,
      shown.length ? `${done} of ${shown.length} done` : null].filter(Boolean).join(" · ");

    const list = $("track-list");
    list.replaceChildren();
    if (!state.goals.length) {
      list.append(el("div", { class: "card empty" },
        el("h3", {}, "Start with one goal"),
        el("p", {}, "Add something you want to reach in the next year or more. Then break it into milestones and the actions you'll repeat."),
        el("button", { type: "button", onclick: () => openGoalForm() }, "+ Add your first goal")));
      return;
    }
    const goals = state.goals.slice().sort((a, b) => a.target.localeCompare(b.target));
    for (const g of goals) {
      const mine = shown.filter((a) => a.goalId === g.id);
      if (!mine.length) continue;
      list.append(el("div", { class: "card" },
        el("div", { class: "group-head" }, el("a", { href: `#goal/${g.id}` }, g.title), areaTag(g)),
        el("ul", { class: "rows" }, mine.map((a) => trackRow(a, p)))));
    }
    if (!shown.length) {
      const any = state.actions.some((a) => a.freq === freq);
      list.append(el("div", { class: "card empty" }, el("p", {},
        any ? `Nothing scheduled for this ${FREQ[freq].unit}.` : `No ${freq} actions yet. Open a goal to add one.`),
        any ? null : el("a", { class: "button secondary", href: "#goals" }, "Go to goals")));
    }

    // Milestones due in this period. The current period also carries anything overdue.
    const due = [];
    for (const g of goals) {
      if (g.status !== "active") continue;
      for (const m of g.milestones) {
        const inPeriod = (k) => k && k >= p.start && k <= p.end;
        if (inPeriod(m.due) || inPeriod(m.doneOn) || (offset === 0 && !m.doneOn && m.due < p.start)) due.push({ g, m });
      }
    }
    if (due.length) {
      due.sort((a, b) => byDue(a.m, b.m));
      list.append(el("div", { class: "card" }, el("h3", {}, "Milestones"),
        el("ul", { class: "rows" }, due.map(({ g, m }) => milestoneRow(g, m, true)))));
    }
  }

  function trackRow(a, p) {
    const n = count(a, p), ok = n >= a.times, c = consistency(a);
    const unit = FREQ[a.freq].unit;
    const meta = [
      a.times > 1 ? `${n} of ${a.times} this ${unit}`.replace("this day", "times") : null,
      c.streak > 1 ? `${c.streak} ${unit}s in a row` : c.total ? `${c.done} of last ${plural(c.total, unit)}` : null,
    ].filter(Boolean).join(" · ");
    const controls = a.times === 1
      ? el("button", { type: "button", class: "tick", role: "checkbox", "aria-checked": String(ok), "aria-label": a.title, "data-k": `t-${a.id}`,
          onclick: () => log(a, p, ok ? -1 : 1) }, ok ? "✓" : "")
      : el("div", { class: "stepper" },
          el("button", { type: "button", class: "secondary", disabled: n === 0, "aria-label": `One less: ${a.title}`, "data-k": `d-${a.id}`, onclick: () => log(a, p, -1) }, "−"),
          el("button", { type: "button", class: ok ? "full" : "", "aria-label": `One more: ${a.title}`, "data-k": `t-${a.id}`, onclick: () => log(a, p, 1) }, "+"));
    return el("li", { class: ok ? "done" : "" },
      el("div", { class: "grow" }, el("div", { class: "row-title" }, a.title), meta ? el("div", { class: "muted" }, meta) : null), controls);
  }
  // Entries are saved against a date: today, or the last day of a past period.
  function log(a, p, by) {
    if (by > 0) {
      const today = dateKey(), k = today >= p.start && today <= p.end ? today : p.end;
      a.log[k] = (a.log[k] || 0) + 1;
    } else {
      const k = Object.keys(a.log).filter((x) => x >= p.start && x <= p.end).sort().pop();
      if (!k) return;
      if (--a.log[k] <= 0) delete a.log[k];
    }
    commit();
  }
  $("p-prev").addEventListener("click", () => { offset--; render(); });
  $("p-next").addEventListener("click", () => { if (offset < 0) offset++; render(); });

  function milestoneRow(g, m, withGoal) {
    const late = !m.doneOn && m.due < dateKey();
    const info = m.doneOn ? `Done ${fmt(m.doneOn)}` : late ? `Overdue, was due ${fmt(m.due)}` : `Due ${fmt(m.due)}`;
    return el("li", { class: m.doneOn ? "done" : "" },
      el("div", { class: "grow" }, el("div", { class: "row-title" }, m.title),
        m.note ? el("div", { class: "note" }, m.note) : null,
        el("div", { class: "muted" }, el("span", { class: late ? "bad" : "" }, info),
          withGoal ? [" · ", el("a", { href: `#goal/${g.id}` }, g.title)] : null)),
      withGoal ? null : el("button", { type: "button", class: "secondary small", "aria-label": `Edit milestone: ${m.title}`, onclick: () => openMilestoneForm(g, m) }, "Edit"),
      el("button", { type: "button", class: "tick", role: "checkbox", "aria-checked": String(!!m.doneOn), "aria-label": m.title, "data-k": `m-${m.id}`,
        onclick: () => { m.doneOn = m.doneOn ? null : dateKey(); commit(); } }, m.doneOn ? "✓" : ""));
  }

  // ---------- GOALS ----------
  let area = "all";

  function progressBar(g) {
    const total = g.milestones.length, done = g.milestones.filter((m) => m.doneOn).length;
    if (!total) return null;
    return el("div", { class: "progress" },
      el("div", { class: "bar", role: "progressbar", "aria-label": "Milestones done", "aria-valuenow": done, "aria-valuemin": 0, "aria-valuemax": total },
        el("span", { style: `width:${(done / total) * 100}%` })),
      el("div", { class: "muted" }, `${done} of ${plural(total, "milestone")} done`));
  }
  function renderGoals() {
    const n = (x) => state.goals.filter((g) => g.area === x).length;
    segments($("area-tabs"), [["all", "All"], ["personal", `Personal (${n("personal")})`], ["professional", `Professional (${n("professional")})`]], area,
      (a) => { area = a; render(); });
    const list = $("goal-list");
    list.replaceChildren();
    const goals = state.goals.filter((g) => area === "all" || g.area === area).sort((a, b) => a.target.localeCompare(b.target));
    if (!goals.length) {
      list.append(el("div", { class: "card empty" }, el("p", {}, area === "all" ? "No goals yet." : `No ${area} goals yet.`)));
      return;
    }
    for (const [status, heading] of [["active", null], ["paused", "Paused"], ["achieved", "Achieved"]]) {
      const some = goals.filter((g) => g.status === status);
      if (!some.length) continue;
      if (heading) list.append(el("h3", { class: "section" }, heading));
      for (const g of some) {
        const h = health(g);
        const next = g.milestones.filter((m) => !m.doneOn).sort(byDue)[0];
        list.append(el("a", { class: "card goal", href: `#goal/${g.id}` },
          el("div", { class: "group-head" }, el("strong", {}, g.title), areaTag(g)),
          el("div", { class: "muted" }, `Target ${fmt(g.target)}`, g.status === "active" ? ` · ${timeLeft(g.target)}` : null),
          progressBar(g),
          status === "active" && next ? el("div", {}, `Next: ${next.title}, ${fmt(next.due)}`) : null,
          el("div", { class: `status ${h.cls}` }, h.text)));
      }
    }
  }
  $("add-goal").addEventListener("click", () => openGoalForm());

  function describe(a) {
    let s = a.times === 1 ? `Once a ${FREQ[a.freq].unit}` : `${a.times} times a ${FREQ[a.freq].unit}`;
    if (a.freq === "daily" && a.days.length < 7) s += `, ${a.days.map(dayName).join(" ")}`;
    return s;
  }
  function renderGoal() {
    const g = openGoal && goalOf(openGoal), box = $("view-goal");
    box.replaceChildren();
    if (!g) return;
    const h = health(g);
    const setStatus = (s) => { g.status = s; g.closedOn = s === "active" ? null : dateKey(); commit(); };
    const btn = (label, cls, fn) => el("button", { type: "button", class: cls, onclick: fn }, label);
    box.append(
      el("a", { class: "back", href: "#goals" }, "‹ All goals"),
      el("div", { class: "card" },
        el("div", { class: "group-head" }, el("h2", {}, g.title), areaTag(g)),
        g.why ? el("p", { class: "why" }, g.why) : null,
        el("div", { class: "muted" }, `${fmt(g.start)} to ${fmt(g.target)}`, g.status === "active" ? ` · ${timeLeft(g.target)}` : null),
        progressBar(g),
        el("div", { class: `status ${h.cls}` }, h.text),
        el("div", { class: "btn-row" },
          btn("Edit goal", "secondary", () => openGoalForm(g)),
          g.status === "active"
            ? [btn("Pause", "secondary", () => setStatus("paused")), btn("Mark achieved", "", () => setStatus("achieved"))]
            : btn("Make active again", "", () => setStatus("active")))));

    box.append(el("div", { class: "card" },
      el("div", { class: "row-between" }, el("h3", {}, "Milestones"), btn("+ Add milestone", "secondary small", () => openMilestoneForm(g))),
      g.milestones.length
        ? el("ul", { class: "rows" }, g.milestones.slice().sort(byDue).map((m) => milestoneRow(g, m, false)))
        : el("p", { class: "muted" }, "What are the checkpoints on the way? Give each one a date.")));

    const acts = actionsOf(g);
    const sec = el("div", { class: "card" },
      el("div", { class: "row-between" }, el("h3", {}, "Actions"), btn("+ Add action", "secondary small", () => openActionForm(g))));
    if (!acts.length) sec.append(el("p", { class: "muted" }, "What will you repeat every day, week, month or quarter? These show up on the Tracker."));
    const row = (a) => {
      const c = consistency(a);
      return el("li", { class: a.stoppedOn ? "stopped" : "" },
        el("div", { class: "grow" }, el("div", { class: "row-title" }, a.title),
          el("div", { class: "muted" }, describe(a),
            a.stoppedOn ? ` · stopped ${fmt(a.stoppedOn)}` : c.total ? ` · ${c.done} of last ${plural(c.total, FREQ[a.freq].unit)}` : null)),
        el("button", { type: "button", class: "secondary small", "aria-label": `${a.stoppedOn ? "Resume" : "Stop"}: ${a.title}`, "data-k": `s-${a.id}`,
          onclick: () => { a.stoppedOn = a.stoppedOn ? null : dateKey(); commit(); } }, a.stoppedOn ? "Resume" : "Stop"),
        el("button", { type: "button", class: "secondary small", "aria-label": `Edit action: ${a.title}`, onclick: () => openActionForm(g, a) }, "Edit"));
    };
    for (const f of FREQS) {
      const some = acts.filter((a) => a.freq === f);
      if (some.length) sec.append(el("h4", {}, FREQ[f].name), el("ul", { class: "rows" }, some.map(row)));
    }
    box.append(sec);
  }

  // ---------- TIMELINE ----------
  function renderTimeline() {
    const list = $("timeline-list"), today = dateKey(), now = period("quarterly", today);
    list.replaceChildren();
    const items = [];
    for (const g of state.goals) {
      if (g.status === "paused") continue;
      for (const m of g.milestones) items.push({ due: m.due, g, m });
      items.push({ due: g.target, g });
    }
    if (!items.length) { list.append(el("div", { class: "card empty" }, el("p", {}, "Nothing here yet. Add a goal with milestones to see your plan."))); return; }
    const quarters = new Map();
    for (const it of items.sort(byDue)) {
      const p = period("quarterly", it.due);
      if (!quarters.has(p.start)) quarters.set(p.start, { p, items: [] });
      quarters.get(p.start).items.push(it);
    }
    const past = el("details", { class: "past" }, el("summary", {}, "Earlier quarters"));
    for (const { p, items: some } of quarters.values()) {
      const card = el("div", { class: "card" + (p.start === now.start ? " now" : "") },
        el("h3", {}, periodLabel("quarterly", p), p.start === now.start ? el("span", { class: "muted" }, " · this quarter") : null),
        el("ul", { class: "rows" }, some.map((it) => it.m ? milestoneRow(it.g, it.m, true)
          : el("li", { class: it.g.status === "achieved" ? "done" : "" }, el("div", { class: "grow" },
              el("div", { class: "row-title" }, "Goal: ", el("a", { href: `#goal/${it.g.id}` }, it.g.title)),
              el("div", { class: "muted" }, it.g.status === "achieved" ? health(it.g).text : `Target ${fmt(it.due)}`))))));
      // Past quarters fold away unless something in them is still open.
      const settled = some.every((it) => (it.m && it.m.doneOn) || it.g.status === "achieved");
      if (p.end < today && settled) past.append(card); else list.append(card);
    }
    if (past.children.length > 1) list.prepend(past);
  }

  // ---------- forms ----------
  let editing = null; // { goal, item }
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));

  function openGoalForm(g) {
    editing = { goal: g || null };
    $("g-heading").textContent = g ? "Edit goal" : "New goal";
    const pre = g ? g.area : area === "all" ? null : area;
    document.querySelectorAll("[name=g-area]").forEach((r) => { r.checked = r.value === pre; });
    $("g-title").value = g ? g.title : "";
    $("g-why").value = g ? g.why : "";
    $("g-start").value = g ? g.start : dateKey();
    $("g-target").value = g ? g.target : addYears(dateKey(), 1);
    $("g-delete").hidden = !g;
    checkDates();
    $("goal-dialog").showModal();
  }
  function checkDates() {
    const bad = $("g-start").value && $("g-target").value && $("g-target").value <= $("g-start").value;
    $("g-target").setCustomValidity(bad ? "The target date must be after the start date." : "");
  }
  ["g-start", "g-target"].forEach((id) => $(id).addEventListener("input", checkDates));
  $("g-horizon").addEventListener("click", (e) => {
    const y = Number(e.target.dataset.y);
    if (!y) return;
    $("g-target").value = addYears($("g-start").value || dateKey(), y);
    checkDates();
  });
  // Required fields accept spaces, so check for real text.
  function titleOf(id, e) {
    const v = $(id).value.trim();
    if (!v) { e.preventDefault(); $(id).value = ""; $(id).reportValidity(); }
    return v;
  }
  $("goal-form").addEventListener("submit", (e) => {
    const title = titleOf("g-title", e);
    if (!title) return;
    const data = { title, area: document.querySelector("[name=g-area]:checked").value, why: $("g-why").value.trim(), start: $("g-start").value, target: $("g-target").value };
    if (editing.goal) { Object.assign(editing.goal, data); commit(); return; }
    const g = { id: uid(), ...data, status: "active", closedOn: null, milestones: [] };
    state.goals.push(g);
    save();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    location.hash = `goal/${g.id}`;
  });
  $("g-delete").addEventListener("click", () => {
    const g = editing.goal;
    if (!confirm(`Delete "${g.title}" with its milestones, actions and history? This can't be undone.`)) return;
    state.goals = state.goals.filter((x) => x !== g);
    state.actions = state.actions.filter((a) => a.goalId !== g.id);
    $("goal-dialog").close();
    save();
    location.hash = "goals";
  });

  function openMilestoneForm(g, m) {
    editing = { goal: g, item: m || null };
    $("m-heading").textContent = m ? "Edit milestone" : "New milestone";
    $("m-title").value = m ? m.title : "";
    $("m-due").value = m ? m.due : "";
    $("m-note").value = m ? m.note : "";
    $("m-delete").hidden = !m;
    $("ms-dialog").showModal();
  }
  $("ms-form").addEventListener("submit", (e) => {
    const title = titleOf("m-title", e);
    if (!title) return;
    const data = { title, due: $("m-due").value, note: $("m-note").value.trim() };
    if (editing.item) Object.assign(editing.item, data);
    else editing.goal.milestones.push({ id: uid(), ...data, doneOn: null });
    commit();
  });
  $("m-delete").addEventListener("click", () => {
    if (!confirm(`Delete the milestone "${editing.item.title}"?`)) return;
    editing.goal.milestones = editing.goal.milestones.filter((x) => x !== editing.item);
    $("ms-dialog").close();
    commit();
  });

  const dayName = (d) => new Date(2024, 0, 7 + d).toLocaleDateString([], { weekday: "short" }); // 7 Jan 2024 was a Sunday
  $("a-days").append(...ALL_DAYS.map((d) => el("label", {}, el("input", { type: "checkbox", value: d }), dayName(d))));
  const dayBoxes = [...document.querySelectorAll("#a-days input")];
  function syncActionForm() {
    const f = $("a-freq").value;
    $("a-times-label").textContent = `Times a ${FREQ[f].unit}`;
    $("a-days-wrap").hidden = f !== "daily";
    dayBoxes[0].setCustomValidity(f === "daily" && !dayBoxes.some((b) => b.checked) ? "Choose at least one day." : "");
  }
  $("a-freq").addEventListener("change", syncActionForm);
  $("a-days").addEventListener("change", syncActionForm);

  function openActionForm(g, a) {
    editing = { goal: g, item: a || null };
    $("a-heading").textContent = a ? "Edit action" : "New action";
    $("a-title").value = a ? a.title : "";
    $("a-freq").value = a ? a.freq : "daily";
    $("a-times").value = a ? a.times : 1;
    $("a-start").value = a ? a.start : g.start > dateKey() ? g.start : dateKey();
    dayBoxes.forEach((b) => { b.checked = !a || a.days.includes(Number(b.value)); });
    $("a-delete").hidden = !a;
    syncActionForm();
    $("act-dialog").showModal();
  }
  $("act-form").addEventListener("submit", (e) => {
    const title = titleOf("a-title", e);
    if (!title) return;
    const days = dayBoxes.filter((b) => b.checked).map((b) => Number(b.value));
    const data = { title, freq: $("a-freq").value, times: Number($("a-times").value), days: days.length ? days : ALL_DAYS.slice(), start: $("a-start").value };
    if (editing.item) Object.assign(editing.item, data);
    else state.actions.push({ id: uid(), goalId: editing.goal.id, ...data, stoppedOn: null, log: {} });
    commit();
  });
  $("a-delete").addEventListener("click", () => {
    if (!confirm(`Delete "${editing.item.title}" and its history? To keep the history, use Stop instead.`)) return;
    state.actions = state.actions.filter((x) => x !== editing.item);
    $("act-dialog").close();
    commit();
  });

  // ---------- backup ----------
  let toastTimer = null;
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 4000);
  }
  $("export-btn").addEventListener("click", () => {
    state.lastBackup = dateKey();
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = el("a", { href: URL.createObjectURL(blob), download: `goals-backup-${dateKey()}.json` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    commit();
  });
  $("import-btn").addEventListener("click", () => $("import-file").click());
  $("import-file").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    let data, adding;
    try {
      data = JSON.parse(await f.text());
      if (!data || !Array.isArray(data.goals)) throw new Error("not a backup");
      adding = data.add === true; // a file of goals to add, not a full backup
      data = clean(data);
    } catch { alert("That file isn't a Goals backup."); return; }
    if (adding) { addGoals(data); return; }
    if (!confirm(`Replace everything on this device with this backup (${plural(data.goals.length, "goal")}, ${plural(data.actions.length, "action")})?`)) return;
    state = data;
    commit();
    toast("Backup restored");
  });

  // Adds the file's goals to the ones already here. Goals added before are left alone.
  function addGoals(data) {
    const fresh = data.goals.filter((g) => !goalOf(g.id));
    if (!fresh.length) { alert("Nothing to add: these goals are already in the app."); return; }
    if (!confirm(`Add ${fresh.map((g) => `"${g.title}"`).join(", ")} to your goals? Everything you already have stays.`)) return;
    const ids = new Set(fresh.map((g) => g.id));
    state.goals.push(...fresh);
    state.actions.push(...data.actions.filter((a) => ids.has(a.goalId)));
    commit();
    toast(`${plural(fresh.length, "goal")} added`);
    location.hash = fresh.length === 1 ? `goal/${fresh[0].id}` : "goals";
  }

  // ---------- plan from the site ----------
  // plan.enc.json is public but encrypted (AES-GCM, key derived from the plan code), so only someone with the code can read it.
  async function decryptPlan(box, code) {
    const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const raw = new TextEncoder().encode(code.toUpperCase().replace(/[^A-Z0-9]/g, ""));
    const base = await crypto.subtle.importKey("raw", raw, "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: bytes(box.salt), iterations: box.iterations },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(box.iv) }, key, bytes(box.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }
  $("plan-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("plan-error"), btn = $("plan-btn");
    const fail = (msg) => { err.textContent = msg; err.hidden = false; };
    err.hidden = true; btn.disabled = true;
    try {
      let box, data;
      try {
        const res = await fetch("plan.enc.json");
        if (!res.ok) throw new Error("missing");
        box = await res.json();
      } catch { return fail("Couldn't get the plan. Check your internet connection and try again."); }
      try { data = clean(await decryptPlan(box, $("plan-code").value)); }
      catch { return fail("That code didn't work. Check each letter and number."); }
      $("plan-code").value = "";
      addGoals(data);
    } finally { btn.disabled = false; }
  });

  // ---------- install ----------
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; $("install-btn").hidden = false; });
  $("install-btn").addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null; $("install-btn").hidden = true;
  });

  // ---------- start ----------
  // Another tab changed the data, or the app was reopened on a new day.
  window.addEventListener("storage", (e) => { if (e.key === KEY && !document.querySelector("dialog[open]")) { state = load(); route(); } });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
  route();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js");
})();
