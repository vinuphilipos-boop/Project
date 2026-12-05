/* Meetings Tracker – daily Performance Obligation scorecard (Reach · Convert · Retain).
   All data stays in this browser (localStorage). Values are in Rs crore unless stated. */
(() => {
  "use strict";
  const KEY = "po-tracker-data-v1";
  // LT philosophy – stages of a Master Plan account (customer from the SOM)
  const STAGES = ["Sprouting", "Seeding", "Budding", "Flowering", "Ripening"];
  const STAGE_DEF = {
    Sprouting: "Does not know LT yet", Seeding: "Introduced to LT", Budding: "Convinced on LT",
    Flowering: "Has specified / recommended LT", Ripening: "Repeatedly specifies / recommends LT",
  };
  // Convert – navigation stages of a project
  const PSTAGES = ["Identified", "LT specified", "Offer submitted", "Negotiation"];
  const ACC_TYPES = ["Consultant", "Architect", "Lighting designer", "Contractor", "Developer / Builder", "Govt / PSU", "Industry / Corporate", "Other"];
  const POTENTIAL = ["High", "Medium", "Low"];
  const TOUCH_TYPES = ["F2F visit", "Joint visit", "Online meeting", "Call"];
  const DECK = [["corp", "LT corporate video"], ["prod", "Product videos"], ["cred", "LT credentials"], ["other", "Other LT Deck content"]];
  const isF2F = (t) => t.type === "F2F visit" || t.type === "Joint visit";
  const PRINCIPLES = ["SOP compliance", "Error-free output", "Report the problem", "Problem solver",
    "Perfect communication", "LT Values", "LT Ethos"];
  const IND = [
    ["visits", "F2F visits"],
    ["saydo", "Say/Do ratio"],
    ["pipe", "Pipeline vs remaining"],
    ["book", "Booking vs pro-rata"],
    ["coll", "Collections vs dues"],
    ["subs", "Submissions on time, FTR"],
    ["deck", "LT Deck use"],
  ];
  const STATUS_TXT = { g: "Green", a: "Amber", r: "Red", na: "No data" };
  const RANK = { na: 0, g: 1, a: 2, r: 3 };
  // The tracker covers Q3 and Q4 of FY 2026-27 only (array indices 2 and 3 of each owner's quarters).
  const PERIOD = { start: "2026-10-01", end: "2027-03-31", qs: [2, 3], label: "Q3+Q4 FY26-27" };
  const TARGETS = { head: 30, umesh: 6, santhosh: 6, mithunn: 6 }; // Rs Cr for Q3+Q4
  const half = (t) => [0, 0, Math.round(t / 2 * 100) / 100, Math.round(t / 2 * 100) / 100];

  // ---------- defaults ----------
  function defaults() {
    const owner = (id, name, isHead) => ({
      id, name, isHead: !!isHead, annual: TARGETS[id], q: half(TARGETS[id]), opening: [0, 0, 0, 0], aovLakh: 25,
    });
    return {
      version: 3,
      settings: {
        trackerStart: "2026-11-16", workDays: [1, 2, 3, 4, 5, 6], holidays: [], deviceOwner: "head",
        bands: { visitsG: 4, visitsA: 3, pipeG: 5, pipeA: 4, bookG: 100, bookA: 80, collA: 15, privRed: 30, subsA: 1, deckG: 80, deckA: 50, sayDoG: 75, sayDoA: 60 },
        jointPerWeek: 2, stuckDays: 14, touchGapDays: 30, sayDoStart: ymd(new Date()),
      },
      owners: [
        owner("head", "Vinu", true),
        owner("umesh", "Umesh Gour"),
        owner("santhosh", "Santhosh Kumar"),
        owner("mithunn", "Mithunn Kumar"),
      ],
      daily: {}, syncLog: {}, deleted: [], accounts: [], touches: [], projects: [], orders: [], dues: [], subs: [], ethics: [], reviews: {}, snapshots: {}, checks: {},
    };
  }
  // Version 1 tracked the whole FY with the old targets. Version 2 keeps all logged data but limits
  // targets to Q3+Q4 with the revised figures, split equally (edit in Settings).
  function migrate(d) {
    if (d && d.version === 1 && Array.isArray(d.owners)) {
      for (const o of d.owners) {
        if (o.id in TARGETS) { o.annual = TARGETS[o.id]; o.q = half(TARGETS[o.id]); }
        else { o.q = [0, 0, num(o.q?.[2]), num(o.q?.[3])]; o.annual = o.q[2] + o.q[3]; }
        o.opening = [0, 0, num(o.opening?.[2]), 0];
        if (o.id === "head" && o.name === "Sales Head (me)") o.name = "Vinu";
      }
      d.snapshots = {}; // computed with the old targets
      d.version = 2;
    }
    // Version 3: Sprouting→Ripening now describes Master Plan accounts; projects get navigation stages.
    if (d && d.version === 2) {
      const map = { Sprouting: "Identified", Seeding: "Identified", Budding: "Identified", Flowering: "LT specified", Ripening: "Negotiation" };
      for (const p of d.projects || []) if (!PSTAGES.includes(p.stage)) p.stage = map[p.stage] || "Identified";
      d.accounts = d.accounts || []; d.touches = d.touches || [];
      d.snapshots = {};
      d.version = 3;
    }
    return d;
  }
  function load() {
    try {
      const d = migrate(JSON.parse(localStorage.getItem(KEY)));
      if (d && d.version === 3) {
        const def = defaults();
        d.settings = { ...def.settings, ...d.settings, bands: { ...def.settings.bands, ...(d.settings || {}).bands } };
        if (!d.settings.testMemberAdded && d.settings.role !== "officer") { // test reportee for trying the officer module; remove in Settings
          if (!d.owners.some((o) => o.id === "sneha")) d.owners.push({ id: "sneha", name: "Sneha (test)", isHead: false, test: true, annual: 6, q: half(6), opening: [0, 0, 0, 0], aovLakh: 25 });
          d.settings.testMemberAdded = true;
        }
        for (const k of ["daily", "reviews", "snapshots", "checks", "syncLog"]) d[k] = d[k] || {};
        d.deleted = (d.deleted || []).filter((t) => t._t > new Date(Date.now() - 120 * 864e5).toISOString()); // keep 4 months
        for (const k of ["accounts", "touches", "projects", "orders", "dues", "subs", "ethics"]) d[k] = d[k] || [];
        return d;
      }
    } catch (e) { /* fall through */ }
    const fresh = defaults(); // a brand-new Head phone gets the test reportee straight away too
    fresh.owners.push({ id: "sneha", name: "Sneha (test)", isHead: false, test: true, annual: 6, q: half(6), opening: [0, 0, 0, 0], aovLakh: 25 });
    fresh.settings.testMemberAdded = true;
    return fresh;
  }
  // Sync support: records of these collections (and daily entries) are stamped with _t when they change,
  // and deletions are remembered in S.deleted, so two phones can merge "newest wins" record by record.
  const SYNC_COLS = ["accounts", "touches", "projects", "orders", "dues", "subs"];
  let stampCache = null;
  function stampChanges(initOnly) {
    const now = new Date().toISOString(); const cur = {};
    const strip = (r) => { const { _t, ...x } = r; return JSON.stringify(x); };
    const look = (k, r, owner) => { const js = strip(r); cur[k] = { js, owner }; if (!initOnly && stampCache && (!stampCache[k] || stampCache[k].js !== js)) r._t = now; };
    for (const c of SYNC_COLS) for (const r of S[c] || []) look(c + "|" + r.id, r, r.owner);
    for (const d of Object.keys(S.daily || {})) for (const o of Object.keys(S.daily[d])) look(`daily|${d}|${o}`, S.daily[d][o], o);
    if (!initOnly && stampCache) for (const k of Object.keys(stampCache)) if (!cur[k]) (S.deleted = S.deleted || []).push({ k, owner: stampCache[k].owner, _t: now });
    stampCache = cur;
  }
  const save = () => { stampChanges(false); localStorage.setItem(KEY, JSON.stringify(S)); };
  const saveMerged = () => { stampChanges(true); localStorage.setItem(KEY, JSON.stringify(S)); }; // after a merge: keep incoming _t

  // ---------- helpers ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  const cr = (v) => "Rs " + (Math.round(v * 100) / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " Cr";
  const pct = (v) => (isFinite(v) ? Math.round(v) + "%" : "–");
  const toD = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const addDays = (s, n) => { const d = toD(s); d.setDate(d.getDate() + n); return ymd(d); };
  const diffDays = (a, b) => Math.round((toD(a) - toD(b)) / 86400000); // a - b
  const todayStr = () => ymd(new Date());
  const fmtD = (s) => s ? toD(s).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "–";
  const fmtDay = (s) => toD(s).toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
  const owner = (id) => S.owners.find((o) => o.id === id);
  const ownerName = (id) => (owner(id) || { name: id }).name;
  const members = () => S.owners.filter((o) => !o.isHead);
  // A phone set up for a sales officer shows only that officer's module; the Head's phone (default) shows everyone.
  const isOfficer = () => S.settings.role === "officer";
  const me = () => S.settings.deviceOwner || "head";
  const team = () => (isOfficer() ? S.owners.filter((o) => o.id === me()) : S.owners);
  const chip = (st, extra = "") => `<span class="chip ${st}">${STATUS_TXT[st]}</span>${extra ? `<span class="cell-val">${extra}</span>` : ""}`;
  const tag = (st, text) => `<span class="chip ${st}">${esc(text)}</span>`; // status chip with its own label
  const worst = (arr) => arr.reduce((w, s) => (RANK[s] > RANK[w] ? s : w), "na");
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600); }

  // Load after the helpers above exist (migrate() uses num()).
  let S = load();
  stampChanges(true);
  save();

  function isWork(s) {
    return S.settings.workDays.includes(toD(s).getDay()) && !S.settings.holidays.includes(s);
  }
  function workDaysBetween(a, b) { // inclusive
    let n = 0;
    for (let s = a; s <= b; s = addDays(s, 1)) if (isWork(s)) n++;
    return n;
  }
  function prevWorkDays(s, n) { // last n working days ending at s (inclusive), not before tracker start
    const out = [];
    for (let d = s; out.length < n && d >= S.settings.trackerStart; d = addDays(d, -1)) if (isWork(d)) out.push(d);
    return out;
  }
  function weekStart(s) { const d = toD(s); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return ymd(d); } // Monday
  // Indian financial year: Q1 Apr–Jun, Q2 Jul–Sep, Q3 Oct–Dec, Q4 Jan–Mar
  function quarter(s) {
    const d = toD(s); const m = d.getMonth(); const y = d.getFullYear();
    const fy = m >= 3 ? y : y - 1; const q = Math.floor(((m + 9) % 12) / 3);
    const sm = 3 + q * 3; const start = new Date(fy, sm, 1, 12); const end = new Date(fy, sm + 3, 0, 12);
    return { fy, q, start: ymd(start), end: ymd(end), label: `Q${q + 1} FY${String(fy).slice(2)}-${String(fy + 1).slice(2)}` };
  }
  function qBounds(fy, q) { const sm = 3 + q * 3; return { start: ymd(new Date(fy, sm, 1, 12)), end: ymd(new Date(fy, sm + 3, 0, 12)) }; }

  // ---------- measures ----------
  const ordersOf = (o, from, to) => S.orders.filter((x) => x.owner === o && x.date >= from && x.date <= to);
  const sumV = (arr, f = "value") => arr.reduce((t, x) => t + num(x[f]), 0);

  function bookedInQuarter(o, fy, q, asOf) {
    const b = qBounds(fy, q); const to = asOf && asOf < b.end ? asOf : b.end;
    return num(owner(o).opening[q]) + sumV(ordersOf(o, b.start, to));
  }
  function carryInto(o, fy, q) { // shortfall rolls forward from previous quarters of the FY
    let carry = 0;
    for (let i = PERIOD.qs[0]; i < q; i++) carry = Math.max(0, num(owner(o).q[i]) + carry - bookedInQuarter(o, fy, i));
    return carry;
  }
  function received(due, asOf) { return (due.receipts || []).filter((r) => !asOf || r.date <= asOf).reduce((t, r) => t + num(r.amount), 0); }
  function outstanding(due, asOf) { return Math.max(0, num(due.amount) - received(due, asOf)); }
  const qualifiedOpen = (o) => S.projects.filter((p) => p.owner === o && p.status === "open" && p.qualified);

  // ----- Say/Do: morning visit plan (say) vs clients actually met (do) -----
  const MISS_REASONS = ["Client not available", "Client postponed / cancelled", "Rescheduled by me", "Urgent work / other priority",
    "Travel or logistics", "Not attempted"];
  function planOutcome(o, d) {
    const e = S.daily[d]?.[o] || {}; const plan = (e.planItems || []).filter((x) => !x.extra);
    const met = S.touches.filter((t) => t.owner === o && t.date === d && isF2F(t));
    const sameName = (t, x) => !x.accountId && x.name && accName(t.accountId).toLowerCase() === x.name.toLowerCase();
    const items = plan.map((x, i) => {
      const a = x.accountId ? S.accounts.find((y) => y.id === x.accountId) : null;
      // a visit ticked in Daily visits matches its own row; meetings logged elsewhere match by customer
      const done = met.some((t) => t.planRef ? t.planRef === x.pid : (x.accountId && t.accountId === x.accountId) || sameName(t, x));
      return { i, name: a ? a.name : x.name, purpose: x.purpose, met: done, reason: done ? "" : x.missReason || "", note: x.missNote || "" };
    });
    const unplanned = met.filter((t) => !plan.some((x) => t.planRef ? t.planRef === x.pid : (x.accountId && t.accountId === x.accountId) || sameName(t, x)));
    const planned = items.length; const nMet = items.filter((x) => x.met).length;
    return { items, planned, met: nMet, ratio: planned ? nMet / planned * 100 : NaN, unplanned, open: items.filter((x) => !x.met && !x.reason).length, hasPlan: planned > 0 };
  }
  // Daily rating: 5 stars Excellent (90%+) … 1 star Very poor; no morning plan = 0 and Red
  function sayDoRating(sd) {
    if (!sd.hasPlan) return { stars: 0, label: "No plan", st: "r" };
    const r = sd.ratio; const B = S.settings.bands;
    const stars = r >= 90 ? 5 : r >= 75 ? 4 : r >= 60 ? 3 : r >= 40 ? 2 : 1;
    return { stars, label: ["", "Very poor", "Poor", "Fair", "Good", "Excellent"][stars], st: r >= B.sayDoG ? "g" : r >= B.sayDoA ? "a" : "r" };
  }
  const starTxt = (n) => `<span class="stars" aria-label="${n} of 5">${"★".repeat(n)}${"☆".repeat(5 - n)}</span>`;
  const sayDoLine = (sd) => { const rt = sayDoRating(sd); return sd.hasPlan ? `${sd.met}/${sd.planned} = ${pct(sd.ratio)} · ${rt.label}` : "No morning plan"; };

  function metrics(o, D) {
    const B = S.settings.bands; const Q = quarter(D); const ow = owner(o);
    const qTarget = num(ow.q[Q.q]); const carry = carryInto(o, Q.fy, Q.q); const eff = qTarget + carry;
    const booked = bookedInQuarter(o, Q.fy, Q.q, D);
    const remaining = Math.max(0, eff - booked);
    const wdTotal = workDaysBetween(Q.start, Q.end); const wdElapsed = workDaysBetween(Q.start, D);
    const wdLeft = Math.max(0, wdTotal - wdElapsed);
    const proRata = wdTotal ? eff * wdElapsed / wdTotal : eff;
    const bookPct = proRata > 0 ? booked / proRata * 100 : 100;
    const pipeProjects = qualifiedOpen(o); const pipe = sumV(pipeProjects);
    const coverage = remaining > 0 ? pipe / remaining : Infinity;
    const aov = num(ow.aovLakh) / 100 || 0.25;
    const toWin = Math.ceil(remaining / aov - 1e-9);
    const nego = pipeProjects.filter((p) => p.stage === "Negotiation");

    // visits: rolling last 6 working days (today counted once the close is in)
    const closedToday = !!(S.daily[D] && S.daily[D][o] && S.daily[D][o].closedAt);
    const vDays = prevWorkDays(closedToday ? D : addDays(D, -1), 6);
    const visitsIn = (d) => num(S.daily[d]?.[o]?.visitCount);
    const vSum = vDays.reduce((t, d) => t + visitsIn(d), 0);
    const vAvg = vDays.length ? vSum / vDays.length : NaN;
    const missingCloses = vDays.filter((d) => !S.daily[d]?.[o]?.closedAt);
    const wk = weekStart(D); const weekVisits = Object.keys(S.daily).filter((d) => d >= wk && d <= D).reduce((t, d) => t + visitsIn(d), 0);
    const qVisitStart = S.settings.trackerStart > Q.start ? S.settings.trackerStart : Q.start;
    const qVisits = Object.keys(S.daily).filter((d) => d >= qVisitStart && d <= D).reduce((t, d) => t + visitsIn(d), 0);
    const qVisitTarget = 4 * workDaysBetween(qVisitStart, Q.end);

    // collections
    const myDues = S.dues.filter((x) => x.owner === o);
    const overdue = myDues.filter((x) => x.dueDate < D && outstanding(x, D) > 0.0001)
      .map((x) => ({ ...x, days: diffDays(D, x.dueDate), out: outstanding(x, D) }));
    const maxOver = overdue.reduce((m, x) => Math.max(m, x.days), 0);
    const privOver30 = overdue.some((x) => x.private && x.days > B.privRed);
    const dueQ = myDues.filter((x) => x.dueDate >= Q.start && x.dueDate <= D);
    const dueQAmt = sumV(dueQ, "amount");
    const onTimeAmt = dueQ.reduce((t, x) => t + (x.receipts || []).filter((r) => r.date <= x.dueDate).reduce((u, r) => u + num(r.amount), 0), 0);
    const collEff = dueQAmt > 0 ? onTimeAmt / dueQAmt * 100 : NaN;

    // Say/Do over the same 6 working days; a working day with no morning plan counts as 0 of 4
    const sdDays = vDays.filter((d) => d >= S.settings.sayDoStart);
    let sdPlan = 0, sdMet = 0;
    for (const d of sdDays) { const x = planOutcome(o, d); if (x.planned) { sdPlan += x.planned; sdMet += x.met; } else sdPlan += 4; }
    const sayDoPct = sdPlan ? sdMet / sdPlan * 100 : NaN;

    // LT Deck use over the same 6 working days
    const tWin = S.touches.filter((t) => t.owner === o && vDays.includes(t.date) && Array.isArray(t.deck));
    const tDeck = tWin.filter((t) => (t.deck || []).length);
    const deckPct = tWin.length ? tDeck.length / tWin.length * 100 : NaN;

    // submissions this week
    const wkSubs = S.subs.filter((x) => x.owner === o && x.dueDate >= wk && x.dueDate <= D);
    const slips = wkSubs.filter((x) => (!x.sentDate && x.dueDate < D) || (x.sentDate && x.sentDate > x.dueDate) || x.ftr === "no");

    const st = {};
    st.visits = isNaN(vAvg) ? "na" : vAvg >= B.visitsG ? "g" : vAvg >= B.visitsA ? "a" : "r";
    st.pipe = remaining <= 0 ? "g" : coverage >= B.pipeG ? "g" : coverage >= B.pipeA ? "a" : "r";
    st.book = eff <= 0 ? "na" : bookPct >= B.bookG ? "g" : bookPct >= B.bookA ? "a" : "r";
    st.coll = privOver30 || maxOver > B.collA ? "r" : maxOver > 0 ? "a" : "g";
    st.subs = slips.length === 0 ? "g" : slips.length <= B.subsA ? "a" : "r";
    st.saydo = isNaN(sayDoPct) ? "na" : sayDoPct >= B.sayDoG ? "g" : sayDoPct >= B.sayDoA ? "a" : "r";
    st.deck = isNaN(deckPct) ? "na" : deckPct >= B.deckG ? "g" : deckPct >= B.deckA ? "a" : "r";
    const stuck = S.projects.filter((p) => p.owner === o && p.status === "open" && p.stageDate && diffDays(D, p.stageDate) >= S.settings.stuckDays);

    return { Q, qTarget, carry, eff, booked, remaining, wdTotal, wdElapsed, wdLeft, proRata, bookPct, pipe, pipeProjects, coverage, aov, toWin,
      qualNeeded: toWin * 5, nego, tWin, deckPct, sayDoPct, sdDays, sdPlan, sdMet, vAvg, vDays, missingCloses, weekVisits, qVisits, qVisitTarget, overdue, maxOver, privOver30,
      overdueAmt: sumV(overdue, "out"), collEff, slips, wkSubs, st, stuck, closedToday,
      runRate: wdLeft > 0 ? remaining / wdLeft : remaining };
  }

  // Reach: Master Plan accounts
  const lastTouch = (accId) => S.touches.filter((t) => t.accountId === accId).reduce((m, t) => (t.date > m ? t.date : m), "");
  function reach(o, D) {
    const accs = S.accounts.filter((a) => (o === "all" || a.owner === o) && !a.archived);
    const byStage = Object.fromEntries(STAGES.map((st) => [st, accs.filter((a) => a.stage === st)]));
    const wk = weekStart(D); const m30 = addDays(D, -29);
    const movesIn = (from) => accs.reduce((t, a) => t + (a.history || []).filter((h) => h.date >= from && h.date <= D && STAGES.indexOf(h.to) > STAGES.indexOf(h.from)).length, 0);
    const gap = S.settings.touchGapDays;
    const untouched = accs.filter((a) => { const lt = lastTouch(a.id); return !lt ? diffDays(D, a.createdAt || D) >= gap : diffDays(D, lt) >= gap; });
    const dueActions = accs.filter((a) => a.nextDate && a.nextDate <= D);
    const t30 = S.touches.filter((t) => (o === "all" || t.owner === o) && t.date >= m30 && t.date <= D && Array.isArray(t.deck));
    const deck30 = t30.length ? t30.filter((t) => (t.deck || []).length).length / t30.length * 100 : NaN;
    const deckItems = Object.fromEntries(DECK.map(([k]) => [k, t30.filter((t) => (t.deck || []).includes(k)).length]));
    return { accs, byStage, movesWeek: movesIn(wk), movesMonth: movesIn(m30), untouched, dueActions, t30, deck30, deckItems,
      high: accs.filter((a) => a.potential === "High") };
  }
  function setStage(a, to, d) {
    if (!to || a.stage === to) return;
    a.history = a.history || []; a.history.push({ date: d, from: a.stage, to });
    a.stage = to; a.stageDate = d; a.updatedAt = localStamp();
  }

  // snapshots: today's statuses are stored so the escalation ladder has history
  let stCache = {};
  function statusOn(o, d) {
    if (S.snapshots[d]?.[o]) return S.snapshots[d][o];
    const k = o + d;
    return stCache[k] || (stCache[k] = metrics(o, d).st);
  }
  function snapshot(D) {
    if (D !== todayStr()) return;
    S.snapshots[D] = S.snapshots[D] || {};
    for (const ow of team()) S.snapshots[D][ow.id] = metrics(ow.id, D).st;
    save();
  }
  function escalation(o, D, m) {
    const days = prevWorkDays(D, 12); // two working weeks
    let step = 0; const why = [];
    for (const [k, label] of IND) {
      const now = m.st[k];
      if (now === "g" || now === "na") continue;
      let redRun = 0, amberRun = 0;
      for (const d of days) { const s = statusOn(o, d)[k]; if (s === "r") redRun++; else break; }
      for (const d of days) { const s = statusOn(o, d)[k]; if (s === "r" || s === "a") amberRun++; else break; }
      let s = now === "a" ? 1 : 2;
      if (now === "a" && amberRun >= 12) s = 2;
      if (now === "r" && redRun >= 12) s = 3;
      if (k === "book" && now === "r" && diffDays(m.Q.end, D) <= 7) s = 4;
      if (s >= step) { if (s > step) why.length = 0; step = s; why.push(label); }
    }
    return { step, why };
  }
  const STEP_TXT = ["On track", "Step 1 · discuss at huddle, fix this week", "Step 2 · joint visits + daily check-in",
    "Step 3 · written improvement plan", "Step 4 · re-allocate, Head closes the gap"];

  function flagsFor(D) {
    const out = []; const B = S.settings.bands;
    for (const ow of team()) {
      const m = metrics(ow.id, D); const n = ow.name;
      if (isWork(D) && !m.closedToday) out.push(["a", `${n}: evening close for ${fmtD(D)} not submitted yet`]);
      if (isWork(D) && D >= S.settings.sayDoStart) {
        const sd = planOutcome(ow.id, D);
        if (!sd.hasPlan) out.push([m.closedToday ? "r" : "a", `${n}: no morning visit plan for ${fmtD(D)} – Say/Do rated 0`]);
        else if (m.closedToday && sd.ratio < B.sayDoA) out.push(["r", `${n}: Say/Do ${sd.met}/${sd.planned} (${pct(sd.ratio)}) – missed ${sd.items.filter((x) => !x.met).map((x) => x.name + (x.reason ? " (" + x.reason + ")" : "")).join(", ")}`]);
        if (m.closedToday && sd.open) out.push(["a", `${n}: ${sd.open} planned visit(s) closed without a reason`]);
      }
      const miss = m.missingCloses.filter((d) => d !== D);
      if (miss.length) out.push(["r", `${n}: no evening close on ${miss.map(fmtD).join(", ")}`]);
      for (const [k, label] of IND) if (m.st[k] === "r") out.push(["r", `${n}: ${label} is RED`]);
      for (const x of m.overdue.filter((x) => x.private && x.days > B.privRed)) out.push(["r", `${n}: ${x.customer} – private, ${x.days} days overdue (${cr(x.out)}). Head to call personally.`]);
      for (const p of m.nego) {
        const missing = [["dm", "decision-maker"], ["competitor", "competitor"], ["pricePos", "price position"], ["nextMove", "today's move"]].filter(([f]) => !p[f]).map(([, l]) => l);
        if (missing.length) out.push(["a", `${n}: negotiation "${p.name}" missing ${missing.join(", ")}`]);
      }
      const r = reach(ow.id, D);
      const hiGap = r.untouched.filter((a) => a.potential === "High");
      if (hiGap.length) out.push(["a", `${n}: ${hiGap.length} high-potential Master Plan account(s) not met in ${S.settings.touchGapDays}+ days – ${hiGap.slice(0, 4).map((a) => a.name).join(", ")}${hiGap.length > 4 ? "…" : ""}`]);
      if (!r.accs.length) out.push(["a", `${n}: no Master Plan accounts entered yet`]);
      for (const p of m.stuck) out.push(["a", `${n}: "${p.name}" stuck in ${p.stage} for ${diffDays(D, p.stageDate)} days – demo / factory visit?`]);
      for (const x of S.subs.filter((x) => x.owner === ow.id && !x.sentDate && x.dueDate <= D)) out.push([x.dueDate < D ? "r" : "a", `${n}: offer/submission for ${x.customer} ${x.dueDate < D ? "overdue since " + fmtD(x.dueDate) : "due today"}`]);
    }
    // Head's joint visit commitment
    const wk = weekStart(D);
    for (const mb of isOfficer() ? [] : members()) {
      const jv = jointVisits(mb.id, wk, D);
      const dayIdx = workDaysBetween(wk, D);
      if (dayIdx >= 4 && jv < S.settings.jointPerWeek) out.push(["a", `Head: only ${jv} of ${S.settings.jointPerWeek} joint visits with ${mb.name} this week`]);
    }
    return out;
  }
  function jointVisits(memberId, from, to) {
    let n = 0;
    for (const d of Object.keys(S.daily)) if (d >= from && d <= to) {
      const h = S.daily[d].head; if (h && (h.jointWith || []).includes(memberId)) n++;
    }
    return n;
  }

  // ---------- views ----------
  const clampD = (d) => (d < PERIOD.start ? PERIOD.start : d > PERIOD.end ? PERIOD.end : d);
  let D = clampD(todayStr());
  let selOwner = S.settings.deviceOwner || "head";
  const views = { master, visits, score, dashboard, daily, pipeline, orders, dues, subs, review, ethics, sync, settings };

  // Parked for now (to be rebuilt later): the full scorecard, Huddle & Close, Orders, Collections, Offers, Saturday review, Work ethic
  const PARKED = ["dashboard", "daily", "dues", "subs", "review", "ethics"];
  const OFFICER_HIDDEN = [...PARKED, "pipeline"];
  function render() {
    stCache = {};
    if (isOfficer()) selOwner = me();
    let tab = (location.hash || "#master").slice(1);
    if (!views[tab] || PARKED.includes(tab) || (isOfficer() && OFFICER_HIDDEN.includes(tab))) tab = "master";
    $$("nav#tabs a").forEach((a) => { a.hidden = isOfficer() && OFFICER_HIDDEN.includes(a.getAttribute("href").slice(1)); });
    $("#role-badge").innerHTML = isOfficer() ? `<span class="role">Sales officer module · ${esc(ownerName(me()))}</span>` : "";
    const fn = views[tab];
    $$("nav#tabs a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + tab));
    $("#as-of").value = D;
    $("#view").innerHTML = fn();
    bind[tab]?.();
  }
  const bind = {};
  function ownerTabs(includeAll = false) {
    if (isOfficer()) return "";
    const list = (includeAll ? [{ id: "all", name: "All" }] : []).concat(S.owners);
    return `<div class="owner-tabs no-print">${list.map((o) => `<button type="button" data-owner="${o.id}" class="${o.id === selOwner ? "on" : ""}">${esc(o.name)}</button>`).join("")}</div>`;
  }
  function bindOwnerTabs() { $$("[data-owner]").forEach((b) => b.onclick = () => { selOwner = b.dataset.owner; render(); }); }
  const ownerOpts = (sel) => team().map((o) => `<option value="${o.id}" ${o.id === sel ? "selected" : ""}>${esc(o.name)}</option>`).join("");

  // ----- Scorecard -----
  function dashboard() {
    snapshot(D);
    const T = team();
    const Q = quarter(D); const ms = Object.fromEntries(T.map((o) => [o.id, metrics(o.id, D)]));
    const teamEff = T.reduce((t, o) => t + ms[o.id].eff, 0); const teamBooked = T.reduce((t, o) => t + ms[o.id].booked, 0);
    const teamAnnual = T.reduce((t, o) => t + num(o.annual), 0);
    const teamFY = T.reduce((t, o) => t + PERIOD.qs.reduce((u, q) => u + (qBounds(Q.fy, q).start <= D ? bookedInQuarter(o.id, Q.fy, q, D) : 0), 0), 0);
    const teamPipe = T.reduce((t, o) => t + ms[o.id].pipe, 0); const teamRem = T.reduce((t, o) => t + ms[o.id].remaining, 0);
    const teamOver = T.reduce((t, o) => t + ms[o.id].overdueAmt, 0);
    const proRataTeam = T.reduce((t, o) => t + ms[o.id].proRata, 0);
    const flags = flagsFor(D);
    const openingsMissing = !isOfficer() && S.owners.every((o) => !num(o.opening[2])) && !S.orders.some((x) => x.date < S.settings.trackerStart);
    const checkTime = S.checks[D];
    const wk = weekStart(D);

    return `
    ${openingsMissing ? `<div class="banner"><b>Set up first:</b> check each owner's Q3 and Q4 targets and enter the Q3 orders already booked before ${fmtD(S.settings.trackerStart)} in <a href="#settings">Settings</a>. Until then, Q3 bookings before that date count as zero.</div>` : ""}
    <div class="tiles">
      <div class="tile"><div class="label">Team booking · ${Q.label}</div><div class="value">${cr(teamBooked)}</div><div class="sub">of ${cr(teamEff)} (incl. carry-forward) · ${pct(teamBooked / proRataTeam * 100)} of pro-rata</div></div>
      <div class="tile"><div class="label">Team booking · ${PERIOD.label}</div><div class="value">${cr(teamFY)}</div><div class="sub">of ${cr(teamAnnual)} target · ${pct(teamFY / teamAnnual * 100)}</div></div>
      <div class="tile"><div class="label">Qualified pipeline</div><div class="value">${cr(teamPipe)}</div><div class="sub">${teamRem > 0 ? (teamPipe / teamRem).toFixed(1) + "× remaining (need 5×)" : "target met"}</div></div>
      <div class="tile"><div class="label">Overdue collections</div><div class="value">${cr(teamOver)}</div><div class="sub">as of ${fmtD(D)}</div></div>
      <div class="tile"><div class="label">Working days left in ${Q.label}</div><div class="value">${ms[T[0].id].wdLeft}</div><div class="sub">of ${ms[T[0].id].wdTotal}</div></div>
    </div>

    <div class="card">
      <div class="row"><h2>Daily scorecard · ${fmtDay(D)}</h2><span class="spacer"></span><span class="small muted">Green keep going · Amber fix this week · Red Head steps in</span></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Owner</th>${IND.map(([, l]) => `<th>${l}</th>`).join("")}<th>Escalation</th><th>Last 12 working days</th></tr></thead>
        <tbody>${T.map((o) => {
          const m = ms[o.id]; const e = escalation(o.id, D, m);
          const days = prevWorkDays(D, 12).reverse();
          return `<tr>
            <td><b>${esc(o.name)}</b><span class="cell-val">Q3+Q4 target ${cr(num(o.annual))}</span></td>
            <td>${chip(m.st.visits, isNaN(m.vAvg) ? "no closes yet" : `${m.vAvg.toFixed(1)}/day · wk ${m.weekVisits}/24`)}</td>
            <td>${(() => { const t = planOutcome(o.id, D); return chip(m.st.saydo, isNaN(m.sayDoPct) ? `from ${fmtD(S.settings.sayDoStart)}` : `${pct(m.sayDoPct)} · 6 days<br>today ${t.hasPlan ? `${t.met}/${t.planned} ${starTxt(sayDoRating(t).stars)}` : "no plan"}`); })()}</td>
            <td>${chip(m.st.pipe, m.remaining > 0 ? `${m.coverage.toFixed(1)}× · ${cr(m.pipe)}` : "target met")}</td>
            <td>${chip(m.st.book, `${pct(m.bookPct)} · ${cr(m.booked)}`)}</td>
            <td>${chip(m.st.coll, m.overdue.length ? `${m.overdue.length} overdue · max ${m.maxOver}d` : "nothing overdue")}</td>
            <td>${chip(m.st.subs, `${m.slips.length} slip(s) this week`)}</td>
            <td>${chip(m.st.deck, m.tWin.length ? `${pct(m.deckPct)} of ${m.tWin.length} meetings` : "no meetings logged")}</td>
            <td><span class="step s${e.step}">${STEP_TXT[e.step]}</span>${e.why.length ? `<span class="cell-val">${e.why.join(", ")}</span>` : ""}</td>
            <td><div class="strip">${days.map((d) => { const s = worst(Object.values(statusOn(o.id, d))); return `<span class="${s}" title="${fmtD(d)}: worst indicator ${STATUS_TXT[s]}"></span>`; }).join("")}</div><span class="cell-val">worst indicator per day</span></td>
          </tr>`; }).join("")}</tbody>
      </table></div>
    </div>

    <div class="grid">
      <div class="card">
        <div class="row"><h2>${isOfficer() ? "My reds and ambers for tomorrow's huddle" : "Captain's check · reds for tomorrow's huddle"}</h2></div>
        ${checkTime ? `<div class="banner ${checkTime.slice(11, 16) <= "19:00" ? "g" : ""}">Reviewed at ${checkTime.slice(11, 16)}${checkTime.slice(11, 16) > "19:00" ? " (after 7:00 pm)" : ""}</div>` : ""}
        ${flags.length ? `<ul class="flags">${flags.sort((a, b) => RANK[b[0]] - RANK[a[0]]).map(([s, t]) => `<li class="${s}"><b>${s === "r" ? "RED" : "AMBER"}</b> · ${esc(t)}</li>`).join("")}</ul>` : `<p>All clear.</p>`}
        ${isOfficer() ? "" : `<button id="do-check" type="button">Mark today's review done</button>`}
      </div>
      ${isOfficer() ? "" : `<div class="card">
        <h2>My commitments · week of ${fmtD(wk)}</h2>
        <table><thead><tr><th>Joint visits with</th><th class="num">This week</th><th>Status</th></tr></thead><tbody>
        ${members().map((mb) => { const n = jointVisits(mb.id, wk, D); const st = n >= S.settings.jointPerWeek ? "g" : workDaysBetween(wk, D) >= 4 ? "r" : "a";
          return `<tr><td>${esc(mb.name)}</td><td class="num">${n} / ${S.settings.jointPerWeek}</td><td>${chip(st)}</td></tr>`; }).join("")}
        </tbody></table>
        <p class="small muted">Logged in the Head's evening close. Also: every negotiation pre-agreed (price floor, terms, competitor counter) and overdue private customers called daily.</p>
      </div>`}
    </div>

    <h2>Your quarter in numbers · ${Q.label}</h2>
    <div class="grid">${T.map((o) => ownerCard(o, ms[o.id])).join("")}</div>`;
  }
  function ownerCard(o, m) {
    const meter = (v, t, mark) => `<div class="meter"><span style="width:${Math.min(100, t > 0 ? v / t * 100 : 100)}%"></span>${mark != null ? `<i style="left:${Math.min(100, mark)}%" title="pro-rata today"></i>` : ""}</div>`;
    return `<div class="card">
      <h3 style="margin-top:0">${esc(o.name)}</h3>
      <div class="small">Booked <b>${cr(m.booked)}</b> of ${cr(m.eff)} ${m.carry > 0 ? `<span class="muted">(Q target ${cr(m.qTarget)} + carry ${cr(m.carry)})</span>` : ""}</div>
      ${meter(m.booked, m.eff, m.eff > 0 ? m.proRata / m.eff * 100 : null)}
      <div class="small">Pipeline <b>${cr(m.pipe)}</b> of ${cr(m.remaining * 5)} needed (5× remaining)</div>
      ${meter(m.pipe, m.remaining * 5)}
      <div class="small">Visits this quarter <b>${m.qVisits}</b> of ~${m.qVisitTarget}</div>
      ${meter(m.qVisits, m.qVisitTarget)}
      <table class="small"><tbody>
        <tr><td>Remaining to book</td><td class="num">${cr(m.remaining)}</td></tr>
        <tr><td>Run-rate needed / working day</td><td class="num">${cr(m.runRate)}</td></tr>
        <tr><td>Projects still to win (at ${num(o.aovLakh)} L avg)</td><td class="num">${m.toWin}</td></tr>
        <tr><td>Qualified projects needed (5×) / in pipeline</td><td class="num">${m.qualNeeded} / ${m.pipeProjects.length}</td></tr>
        <tr><td>Projects at negotiation: needed ~2× / actual</td><td class="num">${m.toWin * 2} / ${m.nego.length}</td></tr>
        <tr><td>Collections paid on due date (QTD)</td><td class="num">${pct(m.collEff)}</td></tr>
        <tr><td>Overdue amount</td><td class="num">${cr(m.overdueAmt)}</td></tr>
      </tbody></table>
    </div>`;
  }
  bind.dashboard = () => {
    if (!$("#do-check")) return;
    $("#do-check").onclick = () => { const n = new Date(); S.checks[D] = `${D}T${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`; save(); render(); };
  };

  // ----- Huddle & Close -----
  function entry(d, o) { S.daily[d] = S.daily[d] || {}; S.daily[d][o] = S.daily[d][o] || {}; return S.daily[d][o]; }
  const accName = (id) => (S.accounts.find((a) => a.id === id) || {}).name || "(unknown account)";
  const stageChip = (st) => `<span class="stage st${STAGES.indexOf(st)}" title="${esc(STAGE_DEF[st] || "")}">${esc(st)}</span>`;
  const deckTxt = (keys) => (keys || []).map((k) => (DECK.find(([x]) => x === k) || [, k])[1]).join(", ");
  const accLabel = (a) => (a.lac ? `${a.lac} LAC – ${a.name}` : a.name);
  function accountOpts(o, sel = "") {
    const accs = S.accounts.filter((a) => a.owner === o && !a.archived).sort((a, b) => accLabel(a).localeCompare(accLabel(b)));
    if (accs.some((a) => a.district)) { // LAC customers: pick by district
      const ds = [...new Set(accs.map((a) => a.district || "Other"))].sort(distSort);
      return ds.map((d) => `<optgroup label="${esc(d)}">${accs.filter((a) => (a.district || "Other") === d).map((a) => `<option value="${a.id}" ${a.id === sel ? "selected" : ""}>${esc(accLabel(a))} · ${a.stage}${a.potential === "High" ? " ★" : ""}</option>`).join("")}</optgroup>`).join("");
    }
    return STAGES.map((st) => { const xs = accs.filter((a) => a.stage === st); return xs.length ? `<optgroup label="${st}">${xs.map((a) => `<option value="${a.id}" ${a.id === sel ? "selected" : ""}>${esc(a.name)}${a.potential === "High" ? " ★" : ""}</option>`).join("")}</optgroup>` : ""; }).join("");
  }
  function daily() {
    if (selOwner === "all") selOwner = "head";
    const o = selOwner; const ow = owner(o); const e = S.daily[D]?.[o] || {}; const m = metrics(o, D); const r = reach(o, D);
    const dueSoon = S.dues.filter((x) => x.owner === o && outstanding(x, D) > 0.0001 && x.dueDate <= addDays(D, 3)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const todaysOrders = S.orders.filter((x) => x.owner === o && x.date === D);
    const plan = e.planItems || [];
    const touches = S.touches.filter((t) => t.owner === o && t.date === D);
    const f2fToday = touches.filter(isF2F).length;
    const offers = S.projects.filter((p) => p.owner === o && p.status === "open" && p.stage === "Offer submitted");
    const attention = [...new Map([...r.dueActions, ...r.untouched.filter((a) => a.potential === "High")].map((a) => [a.id, a])).values()].slice(0, 8);
    return `${ownerTabs()}
    ${!isWork(D) ? `<div class="banner">${fmtDay(D)} is not a working day.</div>` : ""}
    <div class="card"><div class="row"><h2>Morning huddle · 9:00–9:20 · ${esc(ow.name)}</h2><span class="spacer"></span>
      ${e.huddleAt ? `<span class="small muted">Saved ${e.huddleAt.slice(11, 16)}</span>` : ""}</div>
    <div class="grid">
    <div class="pillar reach">
      <h3>REACH · Master Plan</h3>
      <div class="funnel">${STAGES.map((st) => `<div><span class="stage st${STAGES.indexOf(st)}">${st}</span><b>${r.byStage[st].length}</b></div>`).join("")}</div>
      <p class="small">${r.accs.length} accounts · ${r.high.length} high potential · <b>${r.movesWeek}</b> stage move(s) this week · LT Deck used in ${pct(r.deck30)} of meetings (30 days)</p>
      ${attention.length ? `<p class="small"><b>Needs attention:</b></p><ul class="small">${attention.map((a) => { const lt = lastTouch(a.id);
        return `<li>${esc(a.name)} ${stageChip(a.stage)} – ${a.nextDate && a.nextDate <= D ? `action due ${fmtD(a.nextDate)}: ${esc(a.nextAction || "")}` : `not met ${lt ? "since " + fmtD(lt) : "yet"}`}</li>`; }).join("")}</ul>` : ""}
      <h4>Today's visit plan (4 or more) · this is the "Say"</h4>
      ${(() => { const y = prevWorkDays(addDays(D, -1), 1)[0]; if (!y || y < S.settings.sayDoStart) return "";
        const sd = planOutcome(o, y); const rt = sayDoRating(sd);
        return `<p class="small">Last working day (${fmtD(y)}) Say/Do: ${tag(rt.st, sayDoLine(sd))} ${starTxt(rt.stars)}${sd.items.some((x) => !x.met) ? ` – missed ${sd.items.filter((x) => !x.met).map((x) => esc(x.name)).join(", ")}` : ""}</p>`; })()}
      ${plan.length ? `<table class="small"><tbody>${plan.map((x, i) => { const done = touches.some((t) => t.accountId && t.accountId === x.accountId && isF2F(t));
        const a = S.accounts.find((y) => y.id === x.accountId);
        return `<tr><td>${done ? tag("g", "Met") : ""}</td><td><b>${esc(a ? a.name : x.name)}</b> ${a ? stageChip(a.stage) : "<span class='muted'>(new)</span>"}<span class="cell-val">${esc(x.purpose)}</span></td><td><button class="small danger" data-pldel="${i}">×</button></td></tr>`; }).join("")}</tbody></table>` : `<p class="muted small">No visits planned yet.</p>`}
      <div class="form">
        <label>Account<select id="pl-acc"><option value="">— new customer —</option>${accountOpts(o)}</select></label>
        <label>New customer name<input id="pl-name" placeholder="if not in Master Plan" /></label>
        <label>Purpose / aim<input id="pl-purpose" placeholder="e.g. show credentials, move to Budding" /></label>
        <button id="pl-add" type="button" class="secondary">Add to plan</button>
      </div>
      <p class="small">${plan.length < 4 ? tag("r", `${plan.length} planned – need 4`) : tag("g", `${plan.length} planned`)}</p>
    </div>

    <div class="pillar convert">
      <h3>CONVERT · Project navigation</h3>
      <p class="small">${m.pipeProjects.length} qualified projects · ${cr(m.pipe)} · ${m.remaining > 0 ? m.coverage.toFixed(1) + "× remaining target" : "target met"} ${chip(m.st.pipe)}</p>
      <h4>At negotiation</h4>
      ${m.nego.length ? m.nego.map((p) => `<div class="card" style="padding:.6rem">
        <b>${esc(p.name)}</b> · ${esc(p.customer)} · ${cr(num(p.value))}
        <div class="form" style="margin-top:.4rem">
          <label>Decision-maker<input data-rp="${p.id}" data-f="dm" value="${esc(p.dm)}" /></label>
          <label>Competitor<input data-rp="${p.id}" data-f="competitor" value="${esc(p.competitor)}" /></label>
          <label>Our price position<input data-rp="${p.id}" data-f="pricePos" value="${esc(p.pricePos)}" /></label>
          <label>Today's move<input data-rp="${p.id}" data-f="nextMove" value="${esc(p.nextMove)}" /></label>
        </div></div>`).join("") : `<p class="muted small">None. Need about ${m.toWin * 2} at any time.</p>`}
      <h4>Offers awaiting decision</h4>
      ${offers.length ? `<ul class="small">${offers.map((p) => `<li>${esc(p.name)} · ${cr(num(p.value))} · ${p.stageDate ? diffDays(D, p.stageDate) + " days" : ""}${p.nextMove ? " · next: " + esc(p.nextMove) : ""}</li>`).join("")}</ul>` : `<p class="muted small">None.</p>`}
      ${m.stuck.length ? `<p class="small">${tag("a", `${m.stuck.length} stuck ${S.settings.stuckDays}+ days`)} ${m.stuck.map((p) => esc(p.name)).join(", ")} – demo or factory visit?</p>` : ""}
    </div>

    <div class="pillar retain">
      <h3>RETAIN · Execute and collect</h3>
      ${dueSoon.length ? `<table class="small"><thead><tr><th>Customer</th><th>Due</th><th class="num">Outstanding</th><th></th></tr></thead><tbody>${dueSoon.map((x) => `<tr><td>${esc(x.customer)}${x.private ? " <span class='muted'>(private)</span>" : ""}</td><td>${fmtD(x.dueDate)}</td><td class="num">${cr(outstanding(x, D))}</td><td>${x.dueDate < D ? chip(diffDays(D, x.dueDate) > S.settings.bands.collA ? "r" : "a", diffDays(D, x.dueDate) + "d late") : chip("g", x.dueDate === D ? "due today" : "upcoming")}</td></tr>`).join("")}</tbody></table>` : `<p class="muted small">No collections due in the next 3 days.</p>`}
      <label class="field">Collections: who calls / visits, how much expected today<textarea id="h-coll">${esc(e.collPlan)}</textarea></label>
      <label class="field">Execution: spec approvals, delivery sequence, invoicing issues<textarea id="h-exec">${esc(e.execPlan)}</textarea></label>
    </div>
    </div>
    <div class="form" style="margin-top:.6rem"><label>Help needed from (Wire &amp; Win)<select id="h-helpwho">${["", "Head", "Factory", "R&D", "Colleague", "Accounts"].map((x) => `<option ${e.helpWho === x ? "selected" : ""}>${x}</option>`).join("")}</select></label></div>
    <label class="field">What, by when<textarea id="h-help">${esc(e.help)}</textarea></label>
    ${e.plan ? `<p class="small muted">Earlier plan notes: ${esc(e.plan)}</p>` : ""}
    <button id="save-huddle" type="button">Save huddle</button>
    </div>

    <div class="card">
      <h2>Evening close · by 6:30 · ${esc(ow.name)}</h2>
      ${(() => { const sd = planOutcome(o, D); const rt = sayDoRating(sd);
        return `<h3>Plan vs actual · Say/Do</h3>
        <div class="saydo ${rt.st}"><div><b>Say/Do today: ${sayDoLine(sd)}</b></div><div>${starTxt(rt.stars)}</div></div>
        ${sd.hasPlan ? `<div class="table-wrap"><table class="small"><thead><tr><th>Planned this morning</th><th>Met?</th><th>If not met – reason</th><th>Note</th></tr></thead><tbody>
          ${sd.items.map((x) => `<tr><td><b>${esc(x.name)}</b><span class="cell-val">${esc(x.purpose)}</span></td>
            <td>${x.met ? tag("g", "Met") : tag(x.reason ? "r" : "a", x.reason ? "Not met" : "Not yet")}</td>
            <td>${x.met ? "" : `<select data-miss="${x.i}"><option value="">— choose reason —</option>${MISS_REASONS.map((m) => `<option ${m === x.reason ? "selected" : ""}>${m}</option>`).join("")}</select>`}</td>
            <td>${x.met ? "" : `<input data-missnote="${x.i}" value="${esc(x.note)}" placeholder="new date / detail" />`}</td></tr>`).join("")}
          </tbody></table></div>` : `<p class="small">${tag("r", "No morning plan")} Nothing was planned this morning, so today's Say/Do is 0. Plan at least 4 named visits in the huddle.</p>`}
        ${sd.unplanned.length ? `<p class="small muted">Also met, not in the plan: ${sd.unplanned.map((t) => esc(accName(t.accountId))).join(", ")} (counted as visits, not in Say/Do)</p>` : ""}
        <p class="small muted">A planned client counts as met only when the meeting is logged below. Ratings: 90%+ ★★★★★ Excellent · 75%+ Good · 60%+ Fair · 40%+ Poor · below 40% Very poor.</p>`; })()}
      <h3>Meetings today and LT Deck used</h3>
      ${touches.length ? `<div class="table-wrap"><table class="small"><thead><tr><th>Account</th><th>Type</th><th>LT Deck shown</th><th>Stage</th><th>Outcome</th><th></th></tr></thead><tbody>${touches.map((t) => `<tr>
        <td><b>${esc(accName(t.accountId))}</b>${t.newProject ? `<span class="cell-val">new qualified project</span>` : ""}</td><td>${esc(t.type)}</td>
        <td>${(t.deck || []).length ? esc(deckTxt(t.deck)) : tag("r", "None")}</td>
        <td>${t.stageTo && t.stageTo !== t.stageFrom ? `${stageChip(t.stageFrom)} → ${stageChip(t.stageTo)}` : stageChip(t.stageFrom || "")}</td>
        <td>${esc(t.outcome)}</td><td><button class="small danger" data-tdel="${t.id}">×</button></td></tr>`).join("")}</tbody></table></div>` : `<p class="muted small">No meetings logged yet.</p>`}
      <div class="form">
        <label>Account<select id="t-acc"><option value="">— new customer —</option>${accountOpts(o, (plan.find((x) => x.accountId && !touches.some((t) => t.accountId === x.accountId)) || {}).accountId)}</select></label>
        <label>New customer name<input id="t-name" placeholder="added to Master Plan as Sprouting" /></label>
        <label>New customer type<select id="t-type2">${ACC_TYPES.map((x) => `<option>${x}</option>`).join("")}</select></label>
        <label>Meeting type<select id="t-type">${TOUCH_TYPES.map((x) => `<option>${x}</option>`).join("")}</select></label>
        <label>Stage after this meeting<select id="t-stage"><option value="">(no change)</option>${STAGES.map((x) => `<option>${x}</option>`).join("")}</select></label>
      </div>
      <div class="field" style="margin-top:.5rem">LT Deck content shown<div class="row">${DECK.map(([k, l]) => `<label class="check" style="display:flex;gap:.3rem"><input type="checkbox" data-deck="${k}" /> ${l}</label>`).join("")}</div></div>
      <label class="field">Outcome / next step<input id="t-out" /></label>
      <div class="row" style="margin-top:.4rem"><label class="check" style="display:flex;gap:.3rem"><input type="checkbox" id="t-newp" /> New LT qualified project found</label>
        <span class="spacer"></span><button id="t-add" type="button" class="secondary">Log meeting</button></div>

      <h3>Day summary</h3>
      <div class="form">
        <label>F2F visits done<input id="c-visits" type="number" min="0" value="${e.visitCount ?? ""}" placeholder="${f2fToday} logged" /></label>
        <label>New qualified projects found<input id="c-newq" type="number" min="0" value="${e.newQualified ?? ""}" placeholder="${touches.filter((t) => t.newProject).length} logged" /></label>
        <label>Spec approvals<input id="c-spec" type="number" min="0" value="${e.specApprovals ?? ""}" /></label>
        <label>POs received<input id="c-pos" type="number" min="0" value="${e.pos ?? ""}" /></label>
        <label>Offers sent<input id="c-offers" type="number" min="0" value="${e.offersSent ?? ""}" /></label>
        <label class="check"><input id="c-ftr" type="checkbox" ${e.offersFTR !== false ? "checked" : ""}/> All offers checked First Time Right</label>
        <label>Collections received (Rs Cr)<input id="c-collr" type="number" step="0.01" min="0" value="${e.collReceived ?? ""}" /></label>
        <label>Collections promised (Rs Cr)<input id="c-collp" type="number" step="0.01" min="0" value="${e.collPromised ?? ""}" /></label>
      </div>
      <p class="small muted">Leave visits and new projects blank to use the meetings logged above.</p>
      ${ow.isHead ? `<div class="field">Joint visits today with<div class="row">${members().map((mb) => `<label class="check" style="display:flex;gap:.3rem"><input type="checkbox" data-joint="${mb.id}" ${(e.jointWith || []).includes(mb.id) ? "checked" : ""}/> ${esc(mb.name)}</label>`).join("")}</div></div>`
        : `<label class="check field" style="flex-direction:row"><input id="c-joint" type="checkbox" ${e.jointWithHead ? "checked" : ""}/> Joint visit with Head today</label>`}
      <h3>Orders booked today</h3>
      ${todaysOrders.length ? `<ul class="small">${todaysOrders.map((x) => `<li>${esc(x.customer)} – ${esc(x.project)}: ${cr(num(x.value))}</li>`).join("")}</ul>` : `<p class="muted small">None logged.</p>`}
      <div class="form"><label>Customer<input id="c-ocust" /></label><label>Project<input id="c-oproj" /></label><label>Value (Rs Cr)<input id="c-oval" type="number" step="0.01" min="0" /></label><button id="c-oadd" type="button" class="secondary">Add order</button></div>
      <label class="field">Tomorrow's first visit and must-do<textarea id="c-tomorrow">${esc(e.tomorrow)}</textarea></label>
      <div class="row" style="margin-top:.6rem">
        <button id="save-close" type="button">Save evening close</button>
        <button id="share-close" type="button" class="secondary">Send as message</button>
        ${isOfficer() ? `<button id="share-full" type="button" class="secondary">Send full update to ${esc(ownerName((S.owners.find((x) => x.isHead) || {}).id))}</button>` : ""}
        ${e.closedAt ? `<span class="small ${e.closedAt.slice(11, 16) > "18:30" ? "" : "muted"}">Closed ${e.closedAt.slice(11, 16)}${e.closedAt.slice(11, 16) > "18:30" ? " – after 6:30 pm" : ""}</span>` : ""}
      </div>
    </div>

    ${isOfficer() ? "" : `<div class="card no-print">
      <h2>Import a team member's evening close</h2>
      <p class="small muted">Team members using the app on their own phones tap <b>Send as message</b>. Paste the whole message here to load their close, meetings, new Master Plan accounts and orders.</p>
      <textarea id="imp-text" placeholder="Paste message…"></textarea>
      <button id="imp-btn" type="button">Import</button>
    </div>`}`;
  }
  function closeText(d, o) {
    const e = S.daily[d]?.[o] || {}; const ord = S.orders.filter((x) => x.owner === o && x.date === d);
    const touches = S.touches.filter((t) => t.owner === o && t.date === d);
    const accs = S.accounts.filter((a) => touches.some((t) => t.accountId === a.id));
    const lines = [
      `*Evening close – ${ownerName(o)} – ${fmtD(d)}*`,
      `Visits: ${e.visitCount ?? 0} / 4`,
      ...(() => { const sd = planOutcome(o, d); const rt = sayDoRating(sd);
        return [`Say/Do: ${sayDoLine(sd)} ${"★".repeat(rt.stars)}${"☆".repeat(5 - rt.stars)}`,
          ...sd.items.filter((x) => !x.met).map((x) => `  ✗ ${x.name}${x.reason ? " – " + x.reason : ""}${x.note ? " (" + x.note + ")" : ""}`)]; })(),
      ...touches.map((t) => `• ${accName(t.accountId)} (${t.type})${t.stageTo && t.stageTo !== t.stageFrom ? ` ${t.stageFrom}→${t.stageTo}` : ""} · LT Deck: ${deckTxt(t.deck) || "none"}${t.outcome ? " · " + t.outcome : ""}`),
      `New qualified projects: ${e.newQualified ?? 0}`,
      `Collections received: Rs ${e.collReceived ?? 0} Cr · promised: Rs ${e.collPromised ?? 0} Cr`,
      `Orders: ${ord.length ? ord.map((x) => `${x.customer} Rs ${x.value} Cr`).join("; ") : "none"}`,
      `Spec approvals: ${e.specApprovals ?? 0} · POs: ${e.pos ?? 0}`,
      `Offers sent: ${e.offersSent ?? 0}${e.offersFTR === false ? " (not all FTR)" : " (FTR)"}`,
      `Tomorrow: ${e.tomorrow || "-"}`,
    ];
    const payload = { d, o, e: { ...e }, orders: ord, touches, accounts: accs };
    lines.push("", "#POT1:" + btoa(unescape(encodeURIComponent(JSON.stringify(payload)))));
    return lines.join("\n");
  }
  bind.daily = () => {
    bindOwnerTabs();
    const o = selOwner;
    $$("[data-rp]").forEach((inp) => inp.onchange = () => { const p = S.projects.find((x) => x.id === inp.dataset.rp); p[inp.dataset.f] = inp.value.trim(); save(); });
    function saveHuddle(stamp) {
      const e = entry(D, o); e.collPlan = $("#h-coll").value; e.execPlan = $("#h-exec").value;
      e.help = $("#h-help").value; e.helpWho = $("#h-helpwho").value; if (stamp) e.huddleAt = localStamp(); save(); return e;
    }
    $("#pl-add").onclick = () => {
      const accId = $("#pl-acc").value; const name = $("#pl-name").value.trim();
      if (!accId && !name) return toast("Pick an account or type a new customer");
      saveHuddle(false); saveClose(false); const e = entry(D, o); e.planItems = e.planItems || [];
      e.planItems.push({ accountId: accId, name: accId ? "" : name, purpose: $("#pl-purpose").value.trim() }); save(); render();
    };
    $$("[data-pldel]").forEach((b) => b.onclick = () => { saveHuddle(false); saveClose(false); entry(D, o).planItems.splice(+b.dataset.pldel, 1); save(); render(); });
    $("#save-huddle").onclick = () => {
      const e = saveHuddle(true); const n = (e.planItems || []).length;
      toast(n < 4 ? `Saved. Only ${n} visits planned – need 4.` : "Huddle saved"); render();
    };
    $("#t-add").onclick = () => {
      let accId = $("#t-acc").value; const name = $("#t-name").value.trim();
      if (!accId && !name) return toast("Pick an account or type a new customer");
      saveHuddle(false); saveClose(false);
      if (!accId) {
        const a = { id: uid(), owner: o, name, type: $("#t-type2").value, potential: "Medium", stage: "Sprouting", stageDate: D, history: [], createdAt: D, updatedAt: localStamp(), nextAction: "", nextDate: "", contact: "", city: "", notes: "" };
        S.accounts.push(a); accId = a.id;
        const e = entry(D, o); const pi = (e.planItems || []).find((x) => !x.accountId && x.name.toLowerCase() === name.toLowerCase()); if (pi) { pi.accountId = accId; pi.name = ""; }
      }
      const a = S.accounts.find((x) => x.id === accId); const from = a.stage; const to = $("#t-stage").value || from;
      S.touches.push({ id: uid(), owner: o, accountId: accId, date: D, type: $("#t-type").value, deck: $$("[data-deck]").filter((c) => c.checked).map((c) => c.dataset.deck),
        outcome: $("#t-out").value.trim(), stageFrom: from, stageTo: to, newProject: $("#t-newp").checked });
      setStage(a, to, D); a.updatedAt = localStamp(); save();
      toast(to !== from ? `Logged. ${a.name} moved to ${to}.` : "Meeting logged"); render();
    };
    $$("[data-miss]").forEach((sel) => sel.onchange = () => {
      saveHuddle(false); saveClose(false); const it = entry(D, o).planItems[+sel.dataset.miss]; it.missReason = sel.value; save(); render();
    });
    $$("[data-missnote]").forEach((inp) => inp.onchange = () => { const it = entry(D, o).planItems[+inp.dataset.missnote]; it.missNote = inp.value.trim(); save(); });
    $$("[data-tdel]").forEach((b) => b.onclick = () => { if (!confirm("Delete this meeting? (A stage change it made stays – change it in Master Plan if needed.)")) return; saveHuddle(false); saveClose(false); S.touches = S.touches.filter((t) => t.id !== b.dataset.tdel); save(); render(); });
    $("#c-oadd").onclick = () => {
      const v = num($("#c-oval").value); const c = $("#c-ocust").value.trim();
      if (!c || v <= 0) return toast("Enter customer and value");
      saveHuddle(false); saveClose(false);
      S.orders.push({ id: uid(), owner: o, date: D, customer: c, project: $("#c-oproj").value.trim(), value: v }); save(); toast("Order added"); render();
    };
    function saveClose(stamp = true) {
      const e = entry(D, o); const touches = S.touches.filter((t) => t.owner === o && t.date === D);
      const vc = $("#c-visits").value; const nq = $("#c-newq").value;
      e.visitCount = vc === "" ? touches.filter(isF2F).length : num(vc);
      e.newQualified = nq === "" ? touches.filter((t) => t.newProject).length : num(nq);
      e.specApprovals = num($("#c-spec").value); e.pos = num($("#c-pos").value);
      e.offersSent = num($("#c-offers").value); e.offersFTR = $("#c-ftr").checked;
      e.collReceived = num($("#c-collr").value); e.collPromised = num($("#c-collp").value); e.tomorrow = $("#c-tomorrow").value;
      if (owner(o).isHead) e.jointWith = $$("[data-joint]").filter((c) => c.checked).map((c) => c.dataset.joint);
      else e.jointWithHead = $("#c-joint").checked;
      if (stamp) { e.closedAt = e.closedAt || localStamp(); e.updatedAt = localStamp(); const sd = planOutcome(o, D); e.sayDo = { planned: sd.planned, met: sd.met, ratio: sd.ratio }; }
      else { if (vc === "") delete e.visitCount; if (nq === "") delete e.newQualified; } // stay automatic until the close is saved
      save();
    }
    $("#save-close").onclick = () => {
      saveHuddle(false); saveClose(); const e = S.daily[D][o]; const sd = planOutcome(o, D);
      toast(`Saved. Say/Do ${sayDoLine(sd)}${sd.open ? ` – ${sd.open} planned visit(s) need a reason` : ""}${e.visitCount < 4 ? ` · ${e.visitCount} visits, below 4` : ""}`); render();
    };
    $("#share-close").onclick = async () => {
      saveHuddle(false); saveClose(); const text = closeText(D, o);
      if (navigator.share) { try { await navigator.share({ text }); return; } catch (err) { if (err.name === "AbortError") return; } }
      try { await navigator.clipboard.writeText(text); toast("Copied – paste into WhatsApp"); } catch { window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank"); }
    };
    if ($("#share-full")) $("#share-full").onclick = async () => { saveHuddle(false); saveClose(); await sendUpdate(me()); };
    if ($("#imp-btn")) $("#imp-btn").onclick = () => {
      const m = $("#imp-text").value.match(/#POT1:([A-Za-z0-9+/=]+)/);
      if (!m) return toast("No tracker code found in the message");
      try {
        const p = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
        if (!owner(p.o)) return toast("Unknown team member in message");
        S.daily[p.d] = S.daily[p.d] || {}; S.daily[p.d][p.o] = { ...(S.daily[p.d][p.o] || {}), ...p.e };
        let added = 0, accs = 0, mt = 0;
        for (const x of p.orders || []) if (!S.orders.some((y) => y.id === x.id)) { S.orders.push(x); added++; }
        for (const a of p.accounts || []) {
          const i = S.accounts.findIndex((y) => y.id === a.id);
          if (i < 0) { S.accounts.push(a); accs++; } else if ((a.updatedAt || "") > (S.accounts[i].updatedAt || "")) S.accounts[i] = a;
        }
        for (const t of p.touches || []) if (!S.touches.some((y) => y.id === t.id)) { S.touches.push(t); mt++; }
        save(); toast(`Imported ${ownerName(p.o)} for ${fmtD(p.d)}: ${mt} meeting(s)${accs ? `, ${accs} new account(s)` : ""}${added ? `, ${added} order(s)` : ""}.`); render();
      } catch { toast("Could not read the code"); }
    };
  };
  function localStamp() { const n = new Date(); return `${ymd(n)}T${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`; }

  // ----- Master Plan import (CSV or rows pasted from a spreadsheet) -----
  const IMPORT_COLS = [ // [field, heading, other accepted headings]
    ["name", "Customer", ["customer / firm", "company name", "account", "name", "mla name", "mla"]], ["type", "Type", []], ["potential", "Potential", []],
    ["stage", "Stage", ["milestone", "status"]], ["stageDate", "Stage since", ["since"]], ["contact", "Key person", ["contact"]],
    ["phone", "Phone", ["phone no", "mobile"]], ["email", "Email", ["email id"]], ["city", "City / area", ["city", "area", "location"]],
    ["leadCr", "Lead value (Rs Cr)", ["lead value", "target", "estimated value"]], ["actualCr", "Actual YTD (Rs Cr)", ["actual ytd", "actual"]],
    ["nextAction", "Next action", []], ["nextDate", "Next date", ["next action date"]], ["notes", "Notes", []],
    ["lac", "LAC", ["constituency name", "constituency", "lac name", "assembly constituency"]], ["district", "District", []],
    ["territory", "Territory", ["zone", "region"]], ["ba", "Business associate", ["business associate", "associate"]],
    ["debut", "Debut MLA", ["debut", "debutant", "debut mla?"]],
  ];
  function parseRows(text) {
    const first = text.split("\n")[0];
    const delim = (first.match(/\t/g) || []).length > (first.match(/,/g) || []).length ? "\t" : ",";
    const rows = []; let row = [], cell = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
      else if (c === '"' && cell === "") q = true;
      else if (c === delim) { row.push(cell); cell = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function toISO(v) {
    v = String(v || "").trim(); const iso = v.match(/^(\d{4}-\d{2}-\d{2})/); if (iso) return iso[1];
    const m = v.match(/^(\d{1,2})[-\/ ]([A-Za-z]{3})[A-Za-z]*[-\/ ](\d{4})/);
    if (m) { const mo = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m[2].toLowerCase()) / 3; if (mo >= 0) return `${m[3]}-${String(mo + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`; }
    const n = v.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/); // dd-mm-yyyy
    if (n) return `${n[3]}-${n[2].padStart(2, "0")}-${n[1].padStart(2, "0")}`;
    return "";
  }
  // Whole-team files: an "Owner" column says whose each row is.
  const OWNER_HEADS = ["owner", "owner name", "sales owner", "sales person", "salesperson", "sales executive", "executive", "assigned to", "team member", "member"];
  function ownerFromCell(v) {
    const t = String(v || "").trim().toLowerCase().replace(/\s+/g, " ");
    if (!t) return null;
    const byId = S.owners.find((o) => o.id === t); if (byId) return byId.id;
    const byName = S.owners.find((o) => o.name.toLowerCase() === t); if (byName) return byName.id;
    if (["me", "head", "sales head", "self"].includes(t)) return (S.owners.find((o) => o.isHead) || {}).id || null;
    const first = S.owners.filter((o) => o.name.toLowerCase().split(/[\s(]+/)[0] === t.split(" ")[0]);
    if (first.length === 1) return first[0].id;
    const part = S.owners.filter((o) => o.name.toLowerCase().includes(t) || t.includes(o.name.toLowerCase().replace(/\s*\(.*\)/, "")));
    return part.length === 1 ? part[0].id : null;
  }
  // Works out whose each row is: one chosen person, or the file's Owner column ("*").
  function rowOwner(ownerId, head) {
    if (ownerId !== "*") return { get: () => ownerId };
    const i = head.findIndex((h) => OWNER_HEADS.includes(h));
    if (i < 0) return { error: "No 'Owner' column in the first row. Add one, or choose a person under Import into." };
    return { get: (r) => ownerFromCell(r[i]), col: i };
  }
  function tally(res, oid, k) { res.by[oid] = res.by[oid] || { added: 0, updated: 0, orders: 0, orderCr: 0 }; res.by[oid][k]++; res[k]++; }
  function importSummary(results) {
    const tot = { added: 0, updated: 0, linked: 0, by: {}, skipped: [], errors: [], small: [] };
    for (const r of results) {
      if (r.error) { tot.errors.push(r.error); continue; }
      tot.added += r.added; tot.updated += r.updated; tot.linked += r.linked || 0; tot.skipped.push(...r.skipped); tot.small.push(...(r.small || []));
      for (const [o, c] of Object.entries(r.by)) {
        tot.by[o] = tot.by[o] || { added: 0, updated: 0, orders: 0, orderCr: 0 };
        for (const k of ["added", "updated", "orders", "orderCr"]) tot.by[o][k] += c[k] || 0;
      }
    }
    const parts = Object.entries(tot.by).map(([o, c]) => `${ownerName(o)}: ${c.added} added, ${c.updated} updated${c.orders ? `, ${c.orders} order(s) ${cr(c.orderCr)}` : ""}`);
    if (tot.linked) parts.push(`${tot.linked} linked to Master Plan`);
    if (tot.small.length) parts.push(`Check: order amount under Rs 1 lakh on ${tot.small.join(", ")}`);
    const kept = results.reduce((t, r) => t + (r.keptStage || 0), 0);
    if (kept) parts.push(`${kept} account(s) kept their later stage (the file had an earlier one)`);
    const unknown = [...new Set(tot.skipped)];
    if (tot.skipped.length) parts.push(`${tot.skipped.length} row(s) skipped – owner not recognised: ${unknown.map((x) => `"${x || "(blank)"}"`).join(", ")}`);
    parts.push(...tot.errors);
    return parts.join(" · ") || "Nothing imported";
  }
  async function readImport(fileInput, textArea) {
    const files = [...fileInput.files];
    if (files.length) return Promise.all(files.map((f) => f.text()));
    return textArea.value.trim() ? [textArea.value] : [];
  }
  function templateCsv(cols) { return "﻿" + ["Owner", ...cols.map(([, l]) => l)].map((h) => `"${h}"`).join(",") + "\n"; }
  const importMsg = { master: "", pipeline: "", sync: "" };
  const importOwnerOpts = (sel) => isOfficer() ? ownerOpts(me()) : `<option value="*" ${sel === "*" ? "selected" : ""}>Owner column in the file (whole team)</option>${ownerOpts(sel)}`;

  function importAccounts(text, ownerId) {
    const rows = parseRows(text.replace(/^﻿/, ""));
    const head = (rows.shift() || []).map((h) => h.trim().toLowerCase());
    const col = {};
    for (const [f, l, alt] of IMPORT_COLS) { const i = head.findIndex((h) => h === l.toLowerCase() || alt.includes(h)); if (i >= 0) col[f] = i; }
    if (col.name == null) return { error: "No 'Customer' column found in the first row." };
    const own = rowOwner(ownerId, head); if (own.error) return { error: own.error };
    const pick = (list, v, def) => list.find((x) => x.toLowerCase() === String(v || "").trim().toLowerCase()) || def;
    const res = { added: 0, updated: 0, by: {}, skipped: [], keptStage: 0 };
    const crValue = (v) => { const n = num(String(v).replace(/[,\s₹]/g, "")); return n > 1000 ? n / 1e7 : n; }; // a rupee figure becomes crore
    for (const r of rows) {
      if (r.every((c) => !c.trim())) break; // stop at the first blank row
      const g = (f) => (col[f] == null ? "" : String(r[col[f]] ?? "").trim());
      const has = (f) => g(f) !== ""; // a blank cell never overwrites what is already there
      const name = g("name").replace(/^(shri|smt|sri|miss|mrs|ms|mr|dr|prof|adv)\.?\s+/i, ""); if (!name) continue;
      const oid = own.get(r); if (!oid) { res.skipped.push(String(r[own.col] ?? "").trim()); continue; }
      const data = { name, contact: g("contact"), phone: g("phone"), email: g("email"), city: g("city"), nextAction: g("nextAction"), notes: g("notes"),
        lac: g("lac"), district: g("district"), territory: g("territory"), ba: g("ba") };
      if (has("type")) data.type = pick(ACC_TYPES, g("type"), "Other");
      if (has("potential")) data.potential = pick(POTENTIAL, g("potential"), "Medium");
      if (has("leadCr")) data.leadCr = crValue(g("leadCr"));
      if (has("actualCr")) data.actualCr = crValue(g("actualCr"));
      if (has("nextDate")) data.nextDate = toISO(g("nextDate"));
      if (has("debut")) data.debut = /^(y|yes|true|1|debut)/i.test(g("debut"));
      const stage = has("stage") ? pick(STAGES, g("stage"), "Sprouting") : null;
      const since = toISO(g("stageDate")) || D;
      // match: same LAC, else an account whose City / area is that LAC, else the same customer name
      const mine = S.accounts.filter((a) => a.owner === oid && !a.archived);
      const key = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      const lacKey = key(data.lac);
      const ex = (lacKey && (mine.find((a) => key(a.lac) === lacKey) || mine.find((a) => !a.lac && key(a.city) === lacKey)))
        || mine.find((a) => a.name.toLowerCase() === name.toLowerCase());
      if (ex) {
        if (ex.lac && lacKey && key(ex.lac) === lacKey) delete data.name; // keep the name the account already has
        for (const [k, v] of Object.entries(data)) if (v !== "" && v != null) ex[k] = v;
        if (stage && STAGES.indexOf(stage) > STAGES.indexOf(ex.stage)) setStage(ex, stage, D); // imports only move a stage forward
        else if (stage && stage !== ex.stage) res.keptStage++;
        ex.updatedAt = localStamp(); tally(res, oid, "updated");
      } else {
        S.accounts.push({ id: uid(), owner: oid, type: "Other", potential: "Medium", nextDate: "", ...data, stage: stage || "Sprouting",
          stageDate: since, history: [], createdAt: since, updatedAt: localStamp() });
        tally(res, oid, "added");
      }
    }
    save(); return res;
  }

  // ----- Projects import (CSV or rows pasted from a spreadsheet) -----
  const PROJECT_COLS = [
    ["name", "Project", ["project name"]], ["customer", "Customer", ["customer / developer", "client"]],
    ["account", "Master Plan account", ["account"]], ["value", "Value (Rs Cr)", ["project value cr", "value"]],
    ["stage", "Stage", ["action status"]], ["closeDate", "Expected order date", ["expected closure"]],
    ["nextMove", "Next move", ["next action"]], ["prob", "Winning probability", ["probability"]],
    ["segment", "Source", ["segment"]], ["createdAt", "Created", ["created at"]], ["notes", "Notes", []],
    ["orderRs", "Order Amount value Rs", ["order amount", "order amount rs", "order value rs", "order amount (rs)"]],
    ["orderDate", "Order date", ["po date", "order received date"]],
    ["invoiceRs", "Invoice Amount value Rs", ["invoice amount", "invoice amount rs", "invoiced rs"]],
    ["collectionRs", "Collection Amount value Rs", ["collection amount", "collection amount rs", "collected rs"]],
    ["pendingRs", "Pending Amount value Rs", ["pending amount", "pending amount rs"]],
  ];
  const rupees = (v) => num(String(v || "").replace(/[,\s₹]|rs\.?/gi, "")); // "20,25,000" -> 2025000
  const RS_PER_CR = 1e7;
  // SPELT action statuses -> project navigation stages
  const PSTAGE_ALIAS = { "spec in": "LT specified", "specified": "LT specified", "tendering": "Offer submitted", "tender": "Offer submitted",
    "offer": "Offer submitted", "negotiation": "Negotiation", "identified": "Identified", "initial": "Identified", "mockup": "LT specified", "mock-up": "LT specified" };
  // opts.bookOrders: book an order from the Order Amount column; opts.orderDate: date used when the file has no order date
  function importProjects(text, ownerId, opts = { bookOrders: true, orderDate: D }) {
    const rows = parseRows(text.replace(/^﻿/, ""));
    const head = (rows.shift() || []).map((h) => h.trim().toLowerCase());
    const col = {};
    for (const [f, l, alt] of PROJECT_COLS) { const i = head.findIndex((h) => h === l.toLowerCase() || alt.includes(h)); if (i >= 0) col[f] = i; }
    if (col.name == null) return { error: "No 'Project' column found in the first row." };
    const own = rowOwner(ownerId, head); if (own.error) return { error: own.error };
    const res = { added: 0, updated: 0, linked: 0, by: {}, skipped: [], small: [] };
    for (const r of rows) {
      if (r.every((c) => !c.trim())) break;
      const g = (f) => (col[f] == null ? "" : String(r[col[f]] ?? "").trim());
      const name = g("name"); if (!name) continue;
      const oid = own.get(r); if (!oid) { res.skipped.push(String(r[own.col] ?? "").trim()); continue; }
      const accs = S.accounts.filter((a) => a.owner === oid && !a.archived);
      const orderRs = rupees(g("orderRs"));
      const st = g("stage").toLowerCase();
      const won = st === "won"; // brought in as won; the order itself is booked in Orders (it may already be in an opening balance)
      const lost = st === "lost";
      const stage = won || lost ? null : PSTAGES.find((x) => x.toLowerCase() === st) || PSTAGE_ALIAS[st] || (col.stage != null ? "Identified" : null);
      const accName0 = g("account").toLowerCase();
      const acc = accName0 ? accs.find((a) => a.name.toLowerCase() === accName0) : null;
      if (acc) res.linked++;
      const prob = g("prob");
      let notes = g("notes");
      if (prob) notes = `Winning probability ${prob.replace(/\s*%$/, "")}%` + (notes ? " · " + notes : "");
      const data = { name, customer: g("customer") || (acc ? acc.name : ""), nextMove: g("nextMove"), segment: g("segment"), notes };
      if (col.value != null) data.value = num(g("value").replace(/,/g, ""));
      if (col.closeDate != null) data.closeDate = toISO(g("closeDate"));
      if (acc) data.accountId = acc.id;
      for (const f of ["invoiceRs", "collectionRs", "pendingRs"]) if (col[f] != null && g(f) !== "") data[f.replace("Rs", "Cr")] = rupees(g(f)) / RS_PER_CR;
      let proj = S.projects.find((x) => x.owner === oid && x.name.toLowerCase() === name.toLowerCase());
      const ex = proj;
      if (ex) {
        for (const [k, v] of Object.entries(data)) if (v !== "" && v != null) ex[k] = v;
        if (stage && ex.status === "open" && stage !== ex.stage) { ex.stage = stage; ex.stageDate = D; }
        if (won && ex.status === "open") { ex.status = "won"; ex.wonDate = D; }
        if (lost && ex.status === "open") { ex.status = "lost"; ex.lostDate = D; }
        tally(res, oid, "updated");
      } else {
        const created = toISO(g("createdAt")) || D;
        S.projects.push(proj = { id: uid(), owner: oid, accountId: "", value: 0, closeDate: "", ...data, stage: stage || (won ? "Negotiation" : "Identified"), qualified: true,
          status: won ? "won" : lost ? "lost" : "open", ...(won ? { wonDate: D } : {}), ...(lost ? { lostDate: D } : {}), stageDate: D, createdAt: created, dm: "", competitor: "", pricePos: "" });
        tally(res, oid, "added");
      }
      // An order amount in SPELT means the order is in: book it against this sales officer, once per project.
      if (opts.bookOrders && orderRs > 0) {
        const value = orderRs / RS_PER_CR; const date = toISO(g("orderDate")) || opts.orderDate || D;
        let o = S.orders.find((x) => x.projectId === proj.id);
        if (o) { o.value = value; o.owner = oid; o.customer = proj.customer; o.project = proj.name; if (g("orderDate")) o.date = date; }
        else S.orders.push(o = { id: uid(), owner: oid, date, customer: proj.customer, project: proj.name, value, projectId: proj.id, source: "import" });
        if (proj.status === "open") { proj.status = "won"; proj.wonDate = o.date; }
        proj.orderCr = value;
        res.by[oid].orders++; res.by[oid].orderCr += value;
        if (orderRs < 1e5) res.small.push(`${proj.name} (Rs ${orderRs.toLocaleString("en-IN")})`);
      }
    }
    save(); return res;
  }

  // ----- Scorecard: daily customer visits only, for a week or a month -----
  let scPeriod = "week";
  function periodDays() {
    let from, to, label;
    if (scPeriod === "week") { from = weekStart(D); to = addDays(from, 6); label = `Week ${fmtD(from)} – ${fmtD(addDays(from, 5))}`; }
    else { from = D.slice(0, 8) + "01"; const t = toD(from); to = ymd(new Date(t.getFullYear(), t.getMonth() + 1, 0, 12));
      label = toD(from).toLocaleDateString("en-IN", { month: "long", year: "numeric" }); }
    const start = S.settings.sayDoStart;
    const days = []; for (let d = from; d <= to; d = addDays(d, 1)) if (isWork(d)) days.push(d);
    return { from, to, label, days, counted: days.filter((d) => d <= D && d >= start) }; // only days so far, from the start of tracking
  }
  function visitStats(o, P) {
    const B = S.settings.bands; const act = { Reach: 0, Convert: 0, Retain: 0, Other: 0 }; const cust = new Set(); const why = {};
    let visits = 0, planned = 0, met = 0, noPlan = 0, days4 = 0, submitted = 0;
    const perDay = P.days.map((d) => {
      if (!P.counted.includes(d)) return { d, n: null };
      const ts = S.touches.filter((t) => t.owner === o && t.date === d && isF2F(t));
      ts.forEach((t) => { cust.add(t.accountId); act[ACTIVITIES.includes(t.activity) ? t.activity : "Other"]++; });
      const sd = planOutcome(o, d);
      if (sd.planned) { planned += sd.planned; met += sd.met; sd.items.filter((i) => !i.met).forEach((i) => { const k = i.reason || "no reason given"; why[k] = (why[k] || 0) + 1; }); }
      else noPlan++;
      if (ts.length >= 4) days4++; if (S.daily[d]?.[o]?.closedAt) submitted++;
      visits += ts.length; return { d, n: ts.length, planned: sd.planned, met: sd.met };
    });
    const nDays = P.counted.length; const required = 4 * nDays; const avg = nDays ? visits / nDays : NaN;
    const sdBase = planned + 4 * noPlan; const sayDo = sdBase ? met / sdBase * 100 : NaN;
    return { visits, required, avg, nDays, days4, planned, met, noPlan, submitted, sayDo, act, cust: cust.size, why, perDay,
      stVisits: isNaN(avg) ? "na" : avg >= B.visitsG ? "g" : avg >= B.visitsA ? "a" : "r",
      stSayDo: isNaN(sayDo) ? "na" : sayDo >= B.sayDoG ? "g" : sayDo >= B.sayDoA ? "a" : "r" };
  }
  function score() {
    const P = periodDays(); const T = team(); const st = Object.fromEntries(T.map((o) => [o.id, visitStats(o.id, P)]));
    const tot = T.reduce((t, o) => { const x = st[o.id]; for (const k of ["visits", "required", "days4", "planned", "met", "noPlan", "submitted", "cust"]) t[k] += x[k]; t.nDays += x.nDays; return t; },
      { visits: 0, required: 0, days4: 0, planned: 0, met: 0, noPlan: 0, submitted: 0, cust: 0, nDays: 0 });
    const cell = (x) => (x.n == null ? `<span class="na" title="${fmtD(x.d)}: not counted yet">·</span>`
      : `<span class="${x.n >= 4 ? "g" : x.n >= 3 ? "a" : "r"}" title="${fmtD(x.d)}: ${x.n} visit(s)${x.planned ? `, ${x.met} of ${x.planned} planned met` : ", no plan"}">${x.n}</span>`);
    return `<div class="card no-print"><div class="row"><h2>Scorecard · daily customer visits</h2><span class="spacer"></span>
        <div class="seg">${[["week", "Week"], ["month", "Month"]].map(([v, l]) => `<button type="button" data-sc-p="${v}" class="${scPeriod === v ? "on" : ""}">${l}</button>`).join("")}</div>
        <button type="button" class="small secondary" data-sc-shift="-1" aria-label="Previous">◀</button><b>${esc(P.label)}</b><button type="button" class="small secondary" data-sc-shift="1" aria-label="Next">▶</button></div>
      <p class="small muted">4 customer visits per working day are mandatory. ${P.counted.length} working day(s) counted so far${P.counted.length < P.days.length ? ` of ${P.days.length}` : ""}; tracking from ${fmtD(S.settings.sayDoStart)}.
      Visits = meetings ticked <b>Yes</b> in Daily visits. Say/Do = planned visits that were done (a working day with no plan counts as 0 of 4).</p></div>

    <div class="card"><div class="table-wrap"><table class="score-table">
      <thead><tr><th>Sales officer</th><th>Visits vs required</th><th>Days with 4+ visits</th><th>Say/Do</th><th>Reach · Convert · Retain</th><th class="num">Customers met</th><th class="num">Days submitted</th><th>Day by day</th></tr></thead>
      <tbody>${T.map((o) => { const x = st[o.id];
        return `<tr><td><b>${esc(o.name)}</b></td>
          <td>${chip(x.stVisits, x.nDays ? `<b>${x.visits}</b> / ${x.required} · ${x.avg.toFixed(1)} a day` : "not started")}</td>
          <td class="num">${x.nDays ? `${x.days4} / ${x.nDays}` : "–"}</td>
          <td>${chip(x.stSayDo, x.nDays ? `${pct(x.sayDo)} · ${x.met} of ${x.planned} planned${x.noPlan ? ` · ${x.noPlan} day(s) no plan` : ""}` : "–")}</td>
          <td class="num">${x.act.Reach} · ${x.act.Convert} · ${x.act.Retain}${x.act.Other ? `<span class="cell-val">${x.act.Other} not tagged</span>` : ""}</td>
          <td class="num">${x.cust}</td>
          <td class="num">${x.nDays ? `${x.submitted} / ${x.nDays}` : "–"}</td>
          <td><div class="strip num-strip">${x.perDay.map(cell).join("")}</div></td></tr>`; }).join("")}
      ${T.length > 1 ? `<tr class="total"><td><b>Team</b></td><td><b>${tot.visits}</b> / ${tot.required}</td><td class="num">${tot.days4} / ${tot.nDays}</td>
        <td>${tot.planned + 4 * tot.noPlan ? pct(tot.met / (tot.planned + 4 * tot.noPlan) * 100) : "–"}</td>
        <td class="num">${["Reach", "Convert", "Retain"].map((k) => T.reduce((t, o) => t + st[o.id].act[k], 0)).join(" · ")}</td><td class="num">${tot.cust}</td><td class="num">${tot.submitted} / ${tot.nDays}</td><td></td></tr>` : ""}
      </tbody></table></div>
      <p class="small muted">Day by day: number of visits each working day – Green 4 or more · Amber 3 · Red below 3 · grey not counted yet. Hover or tap a square for the day's Say/Do.</p></div>

    <div class="card"><h2>Why planned visits were missed</h2>
      ${T.some((o) => Object.keys(st[o.id].why).length) ? `<div class="table-wrap"><table class="small"><thead><tr><th>Sales officer</th><th>Reasons (count)</th></tr></thead><tbody>
        ${T.filter((o) => Object.keys(st[o.id].why).length).map((o) => `<tr><td>${esc(o.name)}</td><td>${Object.entries(st[o.id].why).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)} ×${v}`).join(" · ")}</td></tr>`).join("")}
      </tbody></table></div>` : `<p class="small muted">No missed planned visits in this period.</p>`}</div>`;
  }
  bind.score = () => {
    $$("[data-sc-p]").forEach((b) => b.onclick = () => { scPeriod = b.dataset.scP; render(); });
    $$("[data-sc-shift]").forEach((b) => b.onclick = () => {
      const n = Number(b.dataset.scShift);
      if (scPeriod === "week") D = clampD(addDays(D, 7 * n));
      else { const t = toD(D); D = clampD(ymd(new Date(t.getFullYear(), t.getMonth() + n, Math.min(t.getDate(), 28), 12))); }
      render();
    });
  };

  // ----- Daily visits: customer, status (from Master Plan), activity, task, done? -----
  const ACTIVITIES = ["Reach", "Convert", "Retain"];
  function accountProjects(a) {
    if (!a) return [];
    const nm = a.name.toLowerCase();
    return S.projects.filter((x) => x.owner === a.owner && (x.accountId === a.id || (!x.accountId && (x.customer || "").toLowerCase() === nm)))
      .sort((x, y) => (x.status === "open" ? 0 : 1) - (y.status === "open" ? 0 : 1) || PSTAGES.indexOf(y.stage) - PSTAGES.indexOf(x.stage) || num(y.value) - num(x.value));
  }
  function accountOrders(a) {
    if (!a) return [];
    const nm = a.name.toLowerCase(); const ps = accountProjects(a); const pids = new Set(ps.map((x) => x.id));
    const os = S.orders.filter((x) => x.owner === a.owner && (x.accountId === a.id || pids.has(x.projectId) || (x.customer || "").toLowerCase() === nm))
      .sort((x, y) => (y.date || "").localeCompare(x.date || ""))
      .map((x) => { const pr = S.projects.find((y) => y.id === x.projectId);
        return { ref: "o:" + x.id, label: `${x.project || (pr && pr.name) || (x.ref ? "PO " + x.ref : "Order")} · ${cr(num(x.value))} · ${fmtD(x.date)}`, pending: pr && pr.pendingCr }; });
    const wonNoOrder = ps.filter((x) => x.status === "won" && !S.orders.some((y) => y.projectId === x.id))
      .map((x) => ({ ref: "p:" + x.id, label: `${x.name} · Won${num(x.value) ? " · " + cr(num(x.value)) : ""}`, pending: x.pendingCr }));
    return [...os, ...wonNoOrder];
  }
  const SECTION = { Reach: ["Reach – Master Plan", "Status"], Convert: ["Convert – Projects", "Project"], Retain: ["Retain – Orders", "Order"] };
  const actOf = (x) => (ACTIVITIES.includes(x.activity) ? x.activity : "Reach");
  const stageTagP = (x) => `<b>${esc(projStatus(x))}</b>${x.closeDate ? ` · exp. ${fmtD(x.closeDate)}` : ""}`;
  const projStatus = (x) => (x.status === "open" ? x.stage : x.status === "won" ? "Won" : "Lost");
  function visits() {
    if (selOwner === "all") selOwner = me();
    const o = selOwner; const e = S.daily[D]?.[o] || {}; const rows = e.planItems || [];
    const planned = rows.filter((x) => !x.extra).length; const done = rows.filter((x) => x.done).length;
    const sd = planOutcome(o, D); const rt = sayDoRating(sd); const closed = !!e.closedAt;
    const row = (x, act) => {
      x = x || {}; const a = x.accountId ? S.accounts.find((y) => y.id === x.accountId) : null;
      let mid;
      if (act === "Reach") mid = a ? `${stageChip(a.stage)}${a.district ? `<span class="cell-val">${esc(a.district)}</span>` : ""}` : `<span class="muted small">from Master Plan</span>`;
      else if (!a) mid = `<span class="muted small">choose the customer first</span>`;
      else if (act === "Convert") { const ps = accountProjects(a); const cur = ps.find((y) => y.id === x.projectId);
        mid = `<select data-v="proj" aria-label="Project"><option value="">${ps.length ? `— choose project (${ps.length}) —` : "— no projects yet —"}</option>
          ${ps.map((y) => `<option value="${y.id}" ${y.id === x.projectId ? "selected" : ""}>${esc(y.name)} · ${projStatus(y)}${num(y.value) ? ` · ${cr(num(y.value))}` : ""}</option>`).join("")}
          <option value="__newp">+ New project for this customer…</option></select>
          <input data-v="pname" class="proj-pick" placeholder="New project name" hidden />
          ${cur ? `<span class="cell-val">Stage: ${stageTagP(cur)}</span>` : ""}`; }
      else { const os = accountOrders(a); const cur = os.find((y) => y.ref === x.orderRef);
        mid = `<select data-v="ord" aria-label="Order"><option value="">${os.length ? `— choose order (${os.length}) —` : "— no orders yet —"}</option>
          ${os.map((y) => `<option value="${y.ref}" ${y.ref === x.orderRef ? "selected" : ""}>${esc(y.label)}</option>`).join("")}</select>
          ${cur && cur.pending ? `<span class="cell-val">Pending collection: <b>${cr(cur.pending)}</b></span>` : os.length ? "" : `<span class="cell-val">Book orders in the <a href="#orders">Orders</a> tab</span>`}`; }
      return `<tr data-pid="${x.pid || ""}" data-act="${act}">
        <td data-label="Customer"><select data-v="acc"><option value="">— choose customer —</option>${accountOpts(o, x.accountId)}<option value="__new">+ Not in Master Plan…</option></select>
          <input data-v="name" placeholder="New customer name" hidden /></td>
        <td data-label="${SECTION[act][1]}">${mid}</td>
        <td data-label="Task"><input data-v="task" value="${esc(x.purpose || "")}" placeholder="Enter the task to be performed" /></td>
        <td data-label="Done" class="done-cell"><label class="yes"><input type="checkbox" data-v="done" ${x.done ? "checked" : ""} ${x.accountId ? "" : "disabled"} /> Yes</label>
          ${x.extra ? `<span class="cell-val">added after the plan</span>` : ""}
          ${closed && x.accountId && !x.done && !x.extra ? `<select data-v="why"><option value="">reason not done…</option>${MISS_REASONS.map((m) => `<option ${x.missReason === m ? "selected" : ""}>${m}</option>`).join("")}</select>` : ""}</td></tr>`;
    };
    const section = (act) => { const its = rows.filter((x) => actOf(x) === act);
      return `<div class="visit-sec sec-${act.toLowerCase()}"><h3>${SECTION[act][0]} <span class="small muted">${its.length} planned</span></h3>
        <div class="table-wrap"><table class="visit-table"><thead><tr><th>Customer</th><th>${SECTION[act][1]}</th><th>Task</th><th>Done</th></tr></thead>
        <tbody>${its.map((x) => row(x, act)).join("")}${row(null, act)}</tbody></table></div></div>`; };
    return `${isOfficer() ? "" : ownerTabs()}
    ${!isWork(D) ? `<div class="banner">${fmtDay(D)} is not a working day.</div>` : ""}
    <div class="card">
      <div class="row"><h2>Daily customer visits · ${esc(ownerName(o))} · ${fmtDay(D)}</h2></div>
      <p class="small muted">4 customer visits a day are mandatory. Plan them in the morning under Reach, Convert or Retain, tick <b>Yes</b> as each visit is done, and submit the day in the evening.</p>
      <div class="row visit-sum">
        ${tag(planned >= 4 ? "g" : "r", `Planned ${planned} / 4`)} ${tag(done >= 4 ? "g" : done ? "a" : "r", `Done ${done} / 4`)}
        ${sd.hasPlan ? `<span>Say/Do ${tag(rt.st, sayDoLine(sd))} ${starTxt(rt.stars)}</span>` : ""}
        ${e.huddleAt ? `<span class="small muted">Plan saved ${e.huddleAt.slice(11, 16)}</span>` : rows.length && !closed ? tag("a", "Morning plan not saved – tap Save morning plan, or today's Say/Do is 0") : ""}${closed ? `<span class="small muted"> · Day submitted ${e.closedAt.slice(11, 16)}</span>` : ""}
      </div>
      ${ACTIVITIES.map(section).join("")}
      <p class="small muted">Status comes from the customer's Master Plan stage; projects and orders are that customer's. A customer not in the Master Plan is added to it as Sprouting. Each section always has an empty row for the next visit.</p>
      <div class="row">
        ${e.huddleAt ? "" : `<button id="v-plan" type="button">Save morning plan</button>`}
        <button id="v-close" type="button" class="${e.huddleAt ? "" : "secondary"}">${closed ? "Update day" : "Submit day"}</button>
        ${isOfficer() ? `<button id="v-send" type="button" class="secondary">Send update to ${esc(ownerName(headId()))}</button>` : ""}
      </div>
    </div>`;
  }
  // Writes the table into the day's plan; a ticked visit is recorded as a face-to-face meeting with that customer.
  function collectVisits(o) {
    const e = entry(D, o); const old = e.planItems || []; const out = [];
    $$(".visit-table tbody tr").forEach((tr) => {
      const v = (k) => tr.querySelector(`[data-v="${k}"]`);
      const prev = old.find((x) => x.pid && x.pid === tr.dataset.pid) || {};
      let accId = v("acc").value;
      if (accId === "__new") {
        const nm = v("name").value.trim(); if (!nm) return;
        let a = S.accounts.find((x) => x.owner === o && !x.archived && x.name.toLowerCase() === nm.toLowerCase());
        if (!a) { a = { id: uid(), owner: o, name: nm, type: "Other", potential: "Medium", stage: "Sprouting", stageDate: D, history: [], createdAt: D, updatedAt: localStamp(),
          nextAction: "", nextDate: "", contact: "", city: "", notes: "Added from daily visits" }; S.accounts.push(a); }
        accId = a.id;
      }
      if (!accId) return;
      const it = { ...prev, pid: prev.pid || uid(), accountId: accId, name: "", activity: tr.dataset.act, purpose: v("task").value.trim(), done: !!(v("done") && v("done").checked) };
      if (it.activity !== "Convert" || accId !== prev.accountId) delete it.projectId;
      if (it.activity !== "Retain" || accId !== prev.accountId) delete it.orderRef;
      if (it.activity === "Retain" && v("ord")) { if (v("ord").value) it.orderRef = v("ord").value; else delete it.orderRef; }
      if (it.activity === "Convert" && v("proj")) {
        let pid = v("proj").value;
        if (pid === "__newp") {
          const pn = v("pname") && v("pname").value.trim(); const a = S.accounts.find((x) => x.id === accId);
          if (pn) { const np = { id: uid(), owner: o, name: pn, accountId: accId, customer: a ? a.name : "", segment: "", value: 0, stage: "Identified", qualified: true,
            closeDate: "", status: "open", stageDate: D, createdAt: D, dm: "", competitor: "", pricePos: "", nextMove: it.purpose, notes: "Added from daily visits" };
            S.projects.push(np); pid = np.id; } else pid = prev.projectId || "";
        }
        if (pid) it.projectId = pid; else delete it.projectId;
      }
      if (v("why")) it.missReason = v("why").value;
      if (!prev.pid && e.huddleAt) it.extra = true;
      out.push(it);
    });
    e.planItems = out;
    const keep = new Set();
    for (const it of out) if (it.done) {
      keep.add(it.pid); const a = S.accounts.find((x) => x.id === it.accountId);
      let t = S.touches.find((x) => x.planRef === it.pid);
      if (!t) S.touches.push(t = { id: uid(), owner: o, date: D, type: "F2F visit", planRef: it.pid, stageFrom: a.stage, stageTo: a.stage });
      t.accountId = it.accountId; t.activity = it.activity; t.outcome = it.purpose; t.projectId = it.projectId || ""; t.orderRef = it.orderRef || "";
    }
    S.touches = S.touches.filter((t) => !(t.owner === o && t.date === D && t.planRef && !keep.has(t.planRef)));
    return e;
  }
  bind.visits = () => {
    bindOwnerTabs(); const o = selOwner;
    $$(".visit-table [data-v]").forEach((el) => el.onchange = () => {
      if (el.dataset.v === "acc" && el.value === "__new") { const n = el.parentElement.querySelector('[data-v="name"]'); n.hidden = false; n.focus(); return; }
      if (el.dataset.v === "proj" && el.value === "__newp") { const n = el.parentElement.querySelector('[data-v="pname"]'); n.hidden = false; n.focus(); return; }
      collectVisits(o); save(); render();
    });
    if ($("#v-plan")) $("#v-plan").onclick = () => {
      const e = collectVisits(o); e.huddleAt = e.huddleAt || localStamp(); save();
      const n = (e.planItems || []).length; toast(n < 4 ? `Plan saved – only ${n} visit(s); 4 are mandatory` : `Plan saved – ${n} visits`); render();
    };
    $("#v-close").onclick = () => {
      const e = collectVisits(o);
      if (!e.huddleAt) (e.planItems || []).forEach((x) => { x.extra = true; }); // no morning plan saved: the visits count, but not as a plan
      e.visitCount = S.touches.filter((t) => t.owner === o && t.date === D && isF2F(t)).length;
      e.closedAt = e.closedAt || localStamp(); e.updatedAt = localStamp();
      const sd = planOutcome(o, D); e.sayDo = { planned: sd.planned, met: sd.met, ratio: sd.ratio }; save();
      const noProj = (e.planItems || []).filter((x) => x.activity === "Convert" && !x.projectId).length;
      const noOrd = (e.planItems || []).filter((x) => x.activity === "Retain" && !x.orderRef).length;
      toast(`${noProj ? `${noProj} Convert visit(s) without a project · ` : ""}${noOrd ? `${noOrd} Retain visit(s) without an order · ` : ""}Day submitted: ${e.visitCount} visit(s)${e.visitCount < 4 ? " – below the mandatory 4" : ""} · Say/Do ${sayDoLine(sd)}${sd.open ? ` · ${sd.open} not done – pick a reason` : ""}`); render();
    };
    if ($("#v-send")) $("#v-send").onclick = async () => { collectVisits(o); save(); await sendUpdate(me()); };
  };

  // ----- Master Plan (Reach) -----
  let mpPot = "all";
  let distPop = null; // {st, d} of the district pop-up to keep open after a stage move
  let mpView = "auto"; // "district": each stage by district (LAC customers) · "compact": account names with a stage button · "cards": full cards
  // "auto" = districts when the accounts have districts, otherwise the compact list
  const DIST_ORDER = ["Kasargod", "Kasaragod", "Kannur", "Wayanad", "Kozhikode", "Calicut", "Malappuram", "Palakkad", "Thrissur", "Ernakulam", "Idukki",
    "Kottayam", "Alappuzha", "Pathanamthitta", "Kollam", "Thiruvananthapuram"];
  const distSort = (a, b) => (a === "Other") - (b === "Other") || ((DIST_ORDER.indexOf(a) + 1 || 99) - (DIST_ORDER.indexOf(b) + 1 || 99)) || a.localeCompare(b);
  function territoryLine(o) {
    const accs = S.accounts.filter((a) => (o === "all" || a.owner === o) && !a.archived && a.district);
    if (!accs.length) return "";
    const terr = [...new Set(accs.map((a) => a.territory).filter(Boolean))];
    const ds = [...new Set(accs.map((a) => a.district))].sort(distSort);
    return `<p class="small"><b>${terr.length ? esc(terr.join(" & ")) + " Kerala" : "Districts"}:</b> ${ds.map((d) => `${esc(d)} (${accs.filter((a) => a.district === d).length})`).join(" · ")} — ${accs.filter((a) => a.lac).length} LACs${accs.some((a) => a.debut) ? `, ${accs.filter((a) => a.debut).length} debut MLAs` : ""}</p>`;
  }
  function master() {
    const r = reach(selOwner, D);
    const accs = r.accs.filter((a) => mpPot === "all" || a.potential === mpPot);
    const showOwner = selOwner === "all";
    const gap = S.settings.touchGapDays;
    const hasDist = accs.some((a) => a.district);
    const view = mpView === "auto" ? (hasDist ? "district" : "compact") : mpView === "district" && !hasDist ? "compact" : mpView;
    return `${ownerTabs(true)}
    <div class="card">
      <h2>Master Plan · ${showOwner ? "Team" : esc(ownerName(selOwner))}</h2>
      <p class="small muted">Pick high-potential customers from the SOM (Serviceable Obtainable Market) and move them from Sprouting to Ripening through regular visits and the LT Deck. LT qualified projects come from accounts in the later stages.</p>
      ${territoryLine(selOwner)}
      ${(() => { // the district view needs a District on the accounts – say so instead of silently showing plain cards
        const a = r.accs; if (!a.length || a.some((x) => x.district)) return "";
        const mla = a.filter((x) => x.type === "Govt / PSU").length >= a.length / 2;
        return mla ? `<div class="banner"><b>Stage-by-district view is off:</b> none of ${showOwner ? "these" : esc(ownerName(selOwner)) + "'s"} accounts has a District / LAC yet.
          Import the customer file with LAC and District columns (Master Plan → <b>All</b> → Import <i>PO_Tracker_All_Customers.csv</i>) – existing accounts are updated, not duplicated.</div>`
          : ""; })()}
      <div class="funnel big">${STAGES.map((st) => `<div><span class="stage st${STAGES.indexOf(st)}">${st}</span><b>${r.byStage[st].length}</b><small>${STAGE_DEF[st]}</small></div>`).join("")}</div>
      <div class="tiles" style="margin-top:.8rem">
        <div class="tile"><div class="label">Accounts</div><div class="value">${r.accs.length}</div><div class="sub">${r.high.length} high potential</div></div>
        <div class="tile"><div class="label">Stage moves forward</div><div class="value">${r.movesWeek}</div><div class="sub">this week · ${r.movesMonth} in 30 days</div></div>
        <div class="tile"><div class="label">Not met in ${gap}+ days</div><div class="value">${r.untouched.length}</div><div class="sub">${r.untouched.filter((a) => a.potential === "High").length} high potential</div></div>
        <div class="tile"><div class="label">LT Deck used</div><div class="value">${pct(r.deck30)}</div><div class="sub">of ${r.t30.length} meetings in 30 days</div></div>
      </div>
      <p class="small">LT Deck content shown (30 days): ${DECK.map(([k, l]) => `${l} <b>${r.deckItems[k]}</b>`).join(" · ")}</p>
      ${showOwner ? `<div class="table-wrap"><table class="small"><thead><tr><th>Owner</th>${STAGES.map((st) => `<th class="num">${st}</th>`).join("")}<th class="num">Total</th><th class="num">Moves (30 d)</th><th class="num">Not met ${gap}+ d</th><th class="num">LT Deck use</th></tr></thead><tbody>
        ${team().map((o) => { const x = reach(o.id, D); return `<tr><td>${esc(o.name)}</td>${STAGES.map((st) => `<td class="num">${x.byStage[st].length}</td>`).join("")}<td class="num"><b>${x.accs.length}</b></td><td class="num">${x.movesMonth}</td><td class="num">${x.untouched.length}</td><td class="num">${pct(x.deck30)}</td></tr>`; }).join("")}
      </tbody></table></div>` : ""}
    </div>

    <div class="card"><div class="row"><h2>Accounts by stage</h2><span class="spacer"></span>
      <label class="small">View <select id="a-view">${[...(hasDist ? [["district", "Districts"]] : []), ["compact", "Account names"], ["cards", "Full cards"]]
        .map(([v, l]) => `<option value="${v}" ${view === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      <label class="small">Potential <select id="a-filter">${[["all", "All"], ...POTENTIAL.map((x) => [x, x])].map(([v, l]) => `<option value="${v}" ${mpPot === v ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
      <div class="board">${STAGES.map((st, si) => { const xs = accs.filter((a) => a.stage === st).sort((a, b) => POTENTIAL.indexOf(a.potential) - POTENTIAL.indexOf(b.potential) || a.name.localeCompare(b.name));
        if (view === "compact") { // crisp list: account name and a button to shift it to the next stage
          return `<div class="col"><div class="col-h st${si}"><b>${st}</b> <span>${xs.length}</span><small>${STAGE_DEF[st]}</small></div>
            ${xs.map((a) => `<div class="acc-line ${a.potential === "High" ? "hi" : ""}"><span class="nm" title="${esc(a.type || "")}">${esc(accLabel(a))}</span>
              <span class="mv">${si > 0 ? `<button type="button" class="small secondary" data-amv="${a.id}|-1" title="Back to ${STAGES[si - 1]}" aria-label="Back to ${STAGES[si - 1]}">◀</button>` : ""}${si < STAGES.length - 1 ? `<button type="button" class="small" data-amv="${a.id}|1" title="Move to ${STAGES[si + 1]}" aria-label="Move to ${STAGES[si + 1]}">▶</button>` : ""}</span></div>`).join("") || `<p class="small muted">None</p>`}</div>`;
        }
        if (view === "district") { // stage → districts with the number of LACs; tap a district for the MLA names
          const ds = [...new Set(xs.map((a) => a.district || "Other"))].sort(distSort);
          return `<div class="col"><div class="col-h st${si}"><b>${st}</b> <span>${xs.length}</span><small>${STAGE_DEF[st]}</small></div>
            ${ds.map((d) => { const n = xs.filter((a) => (a.district || "Other") === d).length;
              return `<button type="button" class="dist" data-dist="${esc(st)}|${esc(d)}"><span>${esc(d)}</span><b>${n}</b></button>`; }).join("") || `<p class="small muted">None</p>`}</div>`;
        }
        return `<div class="col"><div class="col-h st${si}"><b>${st}</b> <span>${xs.length}</span><small>${STAGE_DEF[st]}</small></div>
        ${xs.map((a) => { const lt = lastTouch(a.id); const n = S.touches.filter((t) => t.accountId === a.id).length; const nDeck = S.touches.filter((t) => t.accountId === a.id && (t.deck || []).length).length;
          const stale = lt ? diffDays(D, lt) >= gap : diffDays(D, a.createdAt || D) >= gap;
          return `<div class="acc ${a.potential === "High" ? "hi" : ""}">
            <div class="row"><b>${esc(a.name)}</b><span class="spacer"></span><span class="small muted">${a.potential === "High" ? "★ High" : esc(a.potential)}</span></div>
            ${a.lac ? `<div class="small"><b>${esc(a.lac)} LAC</b>${a.district ? " · " + esc(a.district) : ""}${a.debut ? " " + tag("na", "Debut MLA") : ""}${a.ba ? `<span class="muted"> · via ${esc(a.ba)}</span>` : ""}</div>` : ""}
            <div class="small muted">${esc(a.type)}${a.city && a.city !== a.lac ? " · " + esc(a.city) : ""}${showOwner ? " · " + esc(ownerName(a.owner)) : ""}${a.contact ? "<br>" + esc(a.contact) : ""}</div>
            ${a.phone || a.email ? `<div class="small">${a.phone ? `<a href="tel:${esc(a.phone)}">${esc(a.phone)}</a>` : ""}${a.phone && a.email ? " · " : ""}${a.email ? `<a href="mailto:${esc(a.email)}">${esc(a.email)}</a>` : ""}</div>` : ""}
            ${num(a.leadCr) || num(a.actualCr) ? `<div class="small">Lead ${cr(num(a.leadCr))}${num(a.actualCr) ? " · actual YTD " + cr(num(a.actualCr)) : ""}</div>` : ""}
            <div class="small">${a.stageDate ? diffDays(D, a.stageDate) + " d in stage · " : ""}${n} meeting(s), LT Deck in ${nDeck}</div>
            <div class="small">${lt ? "Last met " + fmtD(lt) : "Not met yet"} ${stale ? tag("a", "Follow up") : ""}</div>
            ${a.nextAction || a.nextDate ? `<div class="small">Next: ${esc(a.nextAction)}${a.nextDate ? " · " + fmtD(a.nextDate) : ""} ${a.nextDate && a.nextDate < D ? tag("r", "Overdue") : ""}</div>` : ""}
            <div class="row" style="margin-top:.3rem">
              <button class="small secondary" data-amv="${a.id}|-1" ${si === 0 ? "disabled" : ""} title="Move back">◀</button>
              <button class="small secondary" data-amv="${a.id}|1" ${si === STAGES.length - 1 ? "disabled" : ""} title="Move forward">▶</button>
              <button class="small secondary" data-aedit="${a.id}">Edit</button>
              <span class="spacer"></span><button class="small danger" data-adel="${a.id}" title="Remove">×</button></div>
            <div class="aedit" id="ae-${a.id}" hidden><div class="form">
              <label>Name<input data-af="name" value="${esc(a.name)}" /></label>
              <label>Type<select data-af="type">${ACC_TYPES.map((x) => `<option ${x === a.type ? "selected" : ""}>${x}</option>`).join("")}</select></label>
              <label>Key person<input data-af="contact" value="${esc(a.contact)}" /></label>
              <label>Phone<input type="tel" data-af="phone" value="${esc(a.phone)}" /></label>
              <label>Email<input type="email" data-af="email" value="${esc(a.email)}" /></label>
              <label>Lead value (Rs Cr)<input type="number" step="0.01" data-af="leadCr" value="${num(a.leadCr) || ""}" /></label>
              <label>Actual YTD (Rs Cr)<input type="number" step="0.01" data-af="actualCr" value="${num(a.actualCr) || ""}" /></label>
              <label>City / area<input data-af="city" value="${esc(a.city)}" /></label>
              <label>LAC (constituency)<input data-af="lac" value="${esc(a.lac)}" /></label>
              <label>District<input data-af="district" list="dist-list" value="${esc(a.district)}" /></label>
              <label>Territory<input data-af="territory" value="${esc(a.territory)}" /></label>
              <label>Business associate<input data-af="ba" value="${esc(a.ba)}" /></label>
              <label>Debut MLA<select data-af="debut"><option value="">No</option><option value="yes" ${a.debut ? "selected" : ""}>Yes</option></select></label>
              <label>Potential<select data-af="potential">${POTENTIAL.map((x) => `<option ${x === a.potential ? "selected" : ""}>${x}</option>`).join("")}</select></label>
              <label>Owner<select data-af="owner">${ownerOpts(a.owner)}</select></label>
              <label>Next action<input data-af="nextAction" value="${esc(a.nextAction)}" /></label>
              <label>Next action date<input type="date" data-af="nextDate" value="${a.nextDate || ""}" /></label>
              <label>Notes<input data-af="notes" value="${esc(a.notes)}" /></label></div>
              <button class="small" data-asave="${a.id}">Save</button></div>
          </div>`; }).join("") || `<p class="small muted">None</p>`}</div>`; }).join("")}</div>
      <p class="small muted">${view === "district" ? "Numbers are LACs (accounts) in each district at that stage – tap a district to see the MLAs. " : view === "compact" ? "▶ moves an account to the next stage, ◀ back. Use View → Full cards to edit details. " : ""}Stage changes are dated so weekly and monthly movement can be measured. Visits are logged in Daily visits.</p>
      <div id="dist-pop" class="modal" hidden></div>
    </div>

    <div class="card no-print"><h2>Add Master Plan account</h2><div class="form">
      <label>Owner<select id="a-owner">${ownerOpts(showOwner ? S.settings.deviceOwner : selOwner)}</select></label>
      <label>Customer / firm<input id="a-name" /></label>
      <label>Type<select id="a-type">${ACC_TYPES.map((x) => `<option>${x}</option>`).join("")}</select></label>
      <label>Key person<input id="a-contact" /></label>
      <label>City / area<input id="a-city" /></label>
      <label>LAC (constituency)<input id="a-lac" /></label>
      <label>District<input id="a-district" list="dist-list" /></label>
      <datalist id="dist-list">${DIST_ORDER.filter((d) => d !== "Calicut" && d !== "Kasaragod").map((d) => `<option value="${d}">`).join("")}</datalist>
      <label>Potential<select id="a-pot">${POTENTIAL.map((x) => `<option>${x}</option>`).join("")}</select></label>
      <label>Stage<select id="a-stage">${STAGES.map((x) => `<option title="${STAGE_DEF[x]}">${x}</option>`).join("")}</select></label>
      <label>Next action<input id="a-next" /></label>
      <label>Next action date<input id="a-nextd" type="date" /></label>
      <button id="a-add" type="button">Add</button></div></div>

    <div class="card no-print"><h2>Import accounts from a sheet</h2>
      <p class="small muted">Choose one or more CSV files, or copy the rows from Excel / Google Sheets and paste them below (first row = headings).
      Columns read: Owner, ${IMPORT_COLS.map(([, l]) => l).join(", ")}. For a whole-team file, choose <b>Owner column in the file</b> and put each person's name (or first name) in an Owner column.
      An account already in that person's Master Plan with the same customer name is updated, not duplicated.</p>
      <div class="form"><label>Import into<select id="im-owner">${importOwnerOpts(showOwner ? "*" : selOwner)}</select></label>
        <label>CSV file(s)<input id="im-file" type="file" multiple accept=".csv,text/csv,text/plain" /></label></div>
      <textarea id="im-text" placeholder="…or paste rows here"></textarea>
      <div class="row"><button id="im-go" type="button">Import</button><button id="im-tpl" type="button" class="secondary">Download blank template</button></div>
      ${importMsg.master ? `<p class="small">${esc(importMsg.master)}</p>` : ""}</div>`;
  }
  bind.master = () => {
    bindOwnerTabs();
    $("#im-go").onclick = async () => {
      const texts = await readImport($("#im-file"), $("#im-text"));
      if (!texts.length) return toast("Choose a file or paste rows first");
      const ow = $("#im-owner").value;
      importMsg.master = importSummary(texts.map((t) => importAccounts(t, ow)));
      toast(importMsg.master); selOwner = ow === "*" ? "all" : ow; render();
    };
    $("#im-tpl").onclick = () => download("master-plan-template.csv", templateCsv(IMPORT_COLS), "text/csv");
    $("#a-filter").onchange = (e) => { mpPot = e.target.value; render(); };
    if ($("#a-view")) $("#a-view").onchange = (e) => { mpView = e.target.value; distPop = null; render(); };
    // District pop-up: MLA names in that stage and district, each with buttons to move the account a stage back or forward
    const openDistPop = (st, d) => {
      const list = reach(selOwner, D).accs.filter((a) => (mpPot === "all" || a.potential === mpPot) && a.stage === st && (a.district || "Other") === d)
        .sort((a, b2) => (a.lac || a.name).localeCompare(b2.lac || b2.name));
      const si = STAGES.indexOf(st);
      const pop = $("#dist-pop"); distPop = { st, d, owner: selOwner };
      pop.innerHTML = `<div class="modal-box" role="dialog" aria-label="${esc(st)} in ${esc(d)}">
        <div class="row"><b>${stageChip(st)} ${esc(d)} · ${list.length} LAC${list.length === 1 ? "" : "s"}</b><span class="spacer"></span><button type="button" class="small secondary" id="pop-x">Close</button></div>
        ${list.length ? `<ol class="mla-list">${list.map((a) => `<li><div class="mla-row"><div><b>${esc(a.contact && a.lac ? a.contact : a.name)}</b>${a.lac ? ` <span class="muted small">${esc(a.lac)}</span>` : ""}${selOwner === "all" ? ` <span class="muted small">· ${esc(ownerName(a.owner))}</span>` : ""}</div>
          <div class="mla-moves">${si > 0 ? `<button type="button" class="small secondary" data-pmv="${a.id}|-1" title="Move back to ${STAGES[si - 1]}">◀ ${STAGES[si - 1]}</button>` : ""}${si < STAGES.length - 1 ? `<button type="button" class="small" data-pmv="${a.id}|1" title="Move to ${STAGES[si + 1]}">${STAGES[si + 1]} ▶</button>` : ""}</div></div></li>`).join("")}</ol>`
          : `<p class="small muted">No more LACs here at this stage.</p>`}
        <p class="small muted">Moves are dated and count towards stage moves this week. Use View "All account cards" to edit details.</p></div>`;
      pop.hidden = false;
      pop.onclick = (e) => {
        if (e.target === pop || e.target.id === "pop-x") { pop.hidden = true; distPop = null; return; }
        const mv = e.target.closest("[data-pmv]"); if (!mv) return;
        const [id, dir] = mv.dataset.pmv.split("|"); const a = S.accounts.find((x) => x.id === id); const to = STAGES[STAGES.indexOf(a.stage) + Number(dir)];
        if (!to) return;
        setStage(a, to, D); save(); toast(`${a.contact && a.lac ? a.contact : a.name} → ${to}`); render(); // render() reopens this pop-up with fresh counts
      };
    };
    $$("[data-dist]").forEach((b) => b.onclick = () => { const [st, d] = b.dataset.dist.split("|"); openDistPop(st, d); });
    if (distPop && distPop.owner === selOwner && $("#dist-pop")) openDistPop(distPop.st, distPop.d); else distPop = null;
    $("#a-add").onclick = () => {
      const name = $("#a-name").value.trim(); if (!name) return toast("Enter the customer name");
      const ow = $("#a-owner").value;
      if (S.accounts.some((a) => a.owner === ow && !a.archived && a.name.toLowerCase() === name.toLowerCase())) return toast("Already in this Master Plan");
      S.accounts.push({ id: uid(), owner: ow, name, type: $("#a-type").value, contact: $("#a-contact").value.trim(), city: $("#a-city").value.trim(),
        lac: $("#a-lac").value.trim(), district: $("#a-district").value.trim(),
        potential: $("#a-pot").value, stage: $("#a-stage").value, stageDate: D, history: [], createdAt: D, updatedAt: localStamp(),
        nextAction: $("#a-next").value.trim(), nextDate: $("#a-nextd").value, notes: "" });
      save(); toast("Account added"); render();
    };
    const A = (id) => S.accounts.find((a) => a.id === id);
    $$("[data-amv]").forEach((b) => b.onclick = () => { const [id, dir] = b.dataset.amv.split("|"); const a = A(id); const i = STAGES.indexOf(a.stage) + Number(dir);
      if (i < 0 || i >= STAGES.length) return; setStage(a, STAGES[i], D); save(); toast(`${a.name} → ${STAGES[i]}`); render(); });
    $$("[data-aedit]").forEach((b) => b.onclick = () => { const el = $("#ae-" + b.dataset.aedit); el.hidden = !el.hidden; });
    $$("[data-asave]").forEach((b) => b.onclick = () => { const a = A(b.dataset.asave); const box = $("#ae-" + a.id);
      $$("[data-af]", box).forEach((i) => { a[i.dataset.af] = i.dataset.af === "debut" ? i.value === "yes" : i.type === "number" ? num(i.value) : i.value.trim(); }); a.updatedAt = localStamp(); save(); toast("Saved"); render(); });
    $$("[data-adel]").forEach((b) => b.onclick = () => { const a = A(b.dataset.adel);
      if (!confirm(`Remove ${a.name} from the Master Plan? Its meeting history is kept.`)) return; a.archived = true; a.updatedAt = localStamp(); save(); render(); });
  };

  // ----- Projects (Convert) -----
  let pipeFilter = "open";
  function pipeline() {
    const list = S.projects.filter((p) => (selOwner === "all" || p.owner === selOwner) && (pipeFilter === "all" || p.status === pipeFilter))
      .sort((a, b) => PSTAGES.indexOf(b.stage) - PSTAGES.indexOf(a.stage) || num(b.value) - num(a.value));
    const showOwner = selOwner === "all";
    return `${ownerTabs(true)}
    <div class="card">
      <div class="row"><h2>Projects · Convert</h2><span class="spacer"></span>
        <select id="p-filter">${[["open", "Open"], ["won", "Won"], ["lost", "Lost"], ["all", "All"]].map(([v, l]) => `<option value="${v}" ${pipeFilter === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
      ${selOwner !== "all" ? (() => { const m = metrics(selOwner, D); return `<p class="small">Qualified open pipeline ${cr(m.pipe)} vs 5× remaining ${cr(m.remaining * 5)} → ${chip(m.st.pipe, m.remaining > 0 ? m.coverage.toFixed(1) + "×" : "target met")}</p>`; })() : ""}
      <div class="table-wrap"><table><thead><tr>${showOwner ? "<th>Owner</th>" : ""}<th>Project</th><th>Customer</th><th class="num">Value</th><th>Stage</th><th>In stage</th><th>Q</th><th>Next move</th><th></th></tr></thead><tbody>
      ${list.map((p) => { const days = p.stageDate ? diffDays(D, p.stageDate) : 0; const stuck = p.status === "open" && days >= S.settings.stuckDays;
        return `<tr>${showOwner ? `<td>${esc(ownerName(p.owner))}</td>` : ""}
          <td><b>${esc(p.name)}</b><span class="cell-val">${esc(p.segment || "")}${p.closeDate ? " · exp. " + fmtD(p.closeDate) : ""}${p.status === "open" && p.closeDate && p.closeDate < D ? " " + tag("a", "Date passed") : ""}</span>${(() => { const o = S.orders.find((x) => x.projectId === p.id); return o || p.invoiceCr || p.collectionCr || p.pendingCr
            ? `<span class="cell-val"><b>${o ? `Order ${cr(num(o.value))} · ${fmtD(o.date)}` : "No order booked"}</b>${p.invoiceCr != null ? ` · invoiced ${cr(p.invoiceCr)}` : ""}${p.collectionCr != null ? ` · collected ${cr(p.collectionCr)}` : ""}${p.pendingCr != null ? ` · pending ${cr(p.pendingCr)}` : ""}</span>` : ""; })()}${p.notes ? `<span class="cell-val">${esc(p.notes)}</span>` : ""}</td><td>${esc(p.customer)}${p.accountId ? `<span class="cell-val">via ${esc(accName(p.accountId))}</span>` : ""}</td>
          <td class="num"><input type="number" step="0.01" data-pv="${p.id}" value="${num(p.value)}" style="width:5.5rem" /></td>
          <td>${p.status === "open" ? `<select data-ps="${p.id}">${PSTAGES.map((s) => `<option ${s === p.stage ? "selected" : ""}>${s}</option>`).join("")}</select>` : `<b>${p.status.toUpperCase()}</b>`}</td>
          <td>${p.status === "open" ? (stuck ? chip("r", days + " days") : days + " d") : ""}</td>
          <td><input type="checkbox" data-pq="${p.id}" ${p.qualified ? "checked" : ""} title="Qualified" /></td>
          <td><input data-pn="${p.id}" value="${esc(p.nextMove)}" placeholder="next move" /></td>
          <td class="row">${p.status === "open" ? `<button class="small" data-pwon="${p.id}">Won</button><button class="small danger" data-plost="${p.id}">Lost</button>` : `<button class="small secondary" data-preopen="${p.id}">Reopen</button>`}<button class="small danger" data-pdel="${p.id}">×</button></td></tr>`; }).join("") || `<tr><td colspan="9" class="muted">No projects.</td></tr>`}
      </tbody></table></div>
      <p class="small muted">Project navigation: ${PSTAGES.join(" → ")} → Won / Lost. A project is flagged when it sits in one stage ${S.settings.stuckDays}+ days. Marking a project Won books it as an order on the scorecard date. Customer stages (Sprouting → Ripening) live in the Master Plan tab.</p>
    </div>
    <div class="card no-print"><h2>Add project</h2>
      <div class="form">
        <label>Owner<select id="p-owner">${ownerOpts(selOwner === "all" ? S.settings.deviceOwner : selOwner)}</select></label>
        <label>Project<input id="p-name" /></label>
        <label>Through Master Plan account<select id="p-acc"><option value="">—</option>${accountOpts(selOwner === "all" ? S.settings.deviceOwner : selOwner)}</select></label>
        <label>Customer / developer<input id="p-cust" /></label>
        <label>Source<select id="p-seg">${["SOM", "Consultant", "Contractor", "Tender", "Developer", "Govt / PSU", "Other"].map((x) => `<option>${x}</option>`).join("")}</select></label>
        <label>Value (Rs Cr)<input id="p-val" type="number" step="0.01" min="0" /></label>
        <label>Stage<select id="p-stage">${PSTAGES.map((s) => `<option>${s}</option>`).join("")}</select></label>
        <label>Expected order date<input id="p-close" type="date" /></label>
        <label class="check"><input id="p-qual" type="checkbox" checked /> Qualified</label>
        <button id="p-add" type="button">Add</button>
      </div></div>
    <div class="card no-print"><h2>Import projects from a sheet</h2>
      <p class="small muted">Choose one or more CSV files, or paste rows copied from Excel / Google Sheets / SPELT (first row = headings).
      Columns read: Owner, ${PROJECT_COLS.map(([, l]) => l).join(", ")}. For a whole-team file, choose <b>Owner column in the file</b>. SPELT's Spec In / Mockup → LT specified, Tendering → Offer submitted, Negotiation → Negotiation, Won → won.
      A project already listed for that person with the same name is updated, not duplicated.</p>
      <div class="form"><label>Import into<select id="pi-owner">${importOwnerOpts(selOwner === "all" ? "*" : selOwner)}</select></label>
        <label>CSV file(s)<input id="pi-file" type="file" multiple accept=".csv,text/csv,text/plain" /></label>
        <label class="check"><input id="pi-orders" type="checkbox" checked /> Book orders from the Order Amount column</label>
        <label>Order date when the file has none<input id="pi-odate" type="date" value="${D}" min="${PERIOD.start}" max="${PERIOD.end}" /></label></div>
      <p class="small muted">A row with an Order Amount (Rs) books that order to its sales officer and marks the project won; re-importing updates the same order instead of adding another.
      If an order is already counted in Settings → "Q3 booked before tracker", reduce that figure so it isn't counted twice.</p>
      <textarea id="pi-text" placeholder="…or paste rows here"></textarea>
      <div class="row"><button id="pi-go" type="button">Import</button><button id="pi-tpl" type="button" class="secondary">Download blank template</button>
        <button id="pi-exp" type="button" class="secondary">Export projects (CSV)</button></div>
      ${importMsg.pipeline ? `<p class="small">${esc(importMsg.pipeline)}</p>` : ""}</div>`;
  }
  bind.pipeline = () => {
    $("#pi-go").onclick = async () => {
      const texts = await readImport($("#pi-file"), $("#pi-text"));
      if (!texts.length) return toast("Choose a file or paste rows first");
      const ow = $("#pi-owner").value;
      const opts = { bookOrders: $("#pi-orders").checked, orderDate: $("#pi-odate").value || D };
      importMsg.pipeline = importSummary(texts.map((t) => importProjects(t, ow, opts)));
      toast(importMsg.pipeline); selOwner = ow === "*" ? "all" : ow; render();
    };
    $("#pi-tpl").onclick = () => download("projects-template.csv", templateCsv(PROJECT_COLS), "text/csv");
    $("#pi-exp").onclick = () => {
      const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [["Owner", ...PROJECT_COLS.map(([, l]) => l), "Status"].map(q).join(",")];
      for (const p of S.projects) {
        const vals = { name: p.name, customer: p.customer, account: p.accountId ? accName(p.accountId) : "", value: num(p.value), stage: p.status === "won" ? "Won" : p.status === "lost" ? "Lost" : p.stage,
          closeDate: p.closeDate, nextMove: p.nextMove, prob: "", segment: p.segment, createdAt: p.createdAt, notes: p.notes };
        const ord = S.orders.find((o) => o.projectId === p.id);
        const rs = (c) => (c ? Math.round(c * RS_PER_CR) : "");
        Object.assign(vals, { orderRs: ord ? rs(num(ord.value)) : "", orderDate: ord ? ord.date : "", invoiceRs: rs(p.invoiceCr), collectionRs: rs(p.collectionCr), pendingRs: rs(p.pendingCr) });
        rows.push([ownerName(p.owner), ...PROJECT_COLS.map(([f]) => vals[f]), p.status].map(q).join(","));
      }
      download(`meetings-tracker-projects-${todayStr()}.csv`, "\ufeff" + rows.join("\n"), "text/csv");
    };
    bindOwnerTabs();
    $("#p-filter").onchange = (e) => { pipeFilter = e.target.value; render(); };
    $("#p-owner").onchange = (e) => { $("#p-acc").innerHTML = `<option value="">—</option>${accountOpts(e.target.value)}`; };
    $("#p-acc").onchange = (e) => { if (e.target.value && !$("#p-cust").value) $("#p-cust").value = accName(e.target.value); };
    $("#p-add").onclick = () => {
      const name = $("#p-name").value.trim(); if (!name) return toast("Enter a project name");
      const accId = $("#p-acc").value;
      S.projects.push({ id: uid(), owner: $("#p-owner").value, name, accountId: accId, customer: $("#p-cust").value.trim() || (accId ? accName(accId) : ""), segment: $("#p-seg").value,
        value: num($("#p-val").value), stage: $("#p-stage").value, qualified: $("#p-qual").checked, closeDate: $("#p-close").value,
        status: "open", stageDate: D, createdAt: D, dm: "", competitor: "", pricePos: "", nextMove: "" });
      save(); render();
    };
    const P = (id) => S.projects.find((p) => p.id === id);
    $$("[data-pv]").forEach((i) => i.onchange = () => { P(i.dataset.pv).value = num(i.value); save(); });
    $$("[data-ps]").forEach((i) => i.onchange = () => { const p = P(i.dataset.ps); p.stage = i.value; p.stageDate = D; save(); render(); });
    $$("[data-pq]").forEach((i) => i.onchange = () => { P(i.dataset.pq).qualified = i.checked; save(); });
    $$("[data-pn]").forEach((i) => i.onchange = () => { P(i.dataset.pn).nextMove = i.value.trim(); save(); });
    $$("[data-pwon]").forEach((b) => b.onclick = () => {
      const p = P(b.dataset.pwon); const v = prompt(`Order value for "${p.name}" (Rs Cr), booked on ${fmtD(D)}:`, p.value);
      if (v === null) return; p.status = "won"; p.wonDate = D;
      S.orders.push({ id: uid(), owner: p.owner, date: D, customer: p.customer, project: p.name, value: num(v), projectId: p.id }); save(); render();
    });
    $$("[data-plost]").forEach((b) => b.onclick = () => { const p = P(b.dataset.plost); const why = prompt("Reason lost (for the record):"); if (why === null) return; p.status = "lost"; p.lostReason = why; p.lostDate = D; save(); render(); });
    $$("[data-preopen]").forEach((b) => b.onclick = () => { const p = P(b.dataset.preopen); if (p.status === "won" && !confirm("Reopening removes the booked order. Continue?")) return; S.orders = S.orders.filter((o) => o.projectId !== p.id); p.status = "open"; p.stageDate = D; save(); render(); });
    $$("[data-pdel]").forEach((b) => b.onclick = () => { if (confirm("Delete this project?")) { S.projects = S.projects.filter((p) => p.id !== b.dataset.pdel); save(); render(); } });
  };

  // ----- Orders ledger -----
  function orders() {
    const Q = quarter(D);
    const ow0 = selOwner === "all" ? me() : selOwner;
    const list = S.orders.filter((x) => selOwner === "all" || x.owner === selOwner).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
    const acc = (x) => (x.accountId ? S.accounts.find((a) => a.id === x.accountId) : null);
    return `${ownerTabs(true)}
    <div class="card"><h2>Orders${selOwner === "all" ? " · team" : " · " + esc(ownerName(selOwner))}</h2>
      <p class="small">${Q.label}: <b>${list.filter((x) => x.date >= Q.start && x.date <= Q.end).length}</b> order(s) · <b>${cr(sumV(list.filter((x) => x.date >= Q.start && x.date <= Q.end)))}</b></p>
      <div class="table-wrap"><table class="order-table"><thead><tr><th>Date</th>${selOwner === "all" ? "<th>Owner</th>" : ""}<th>Customer</th><th>Project</th><th>PO / ref</th><th class="num">Value</th><th></th></tr></thead><tbody>
      ${list.map((x) => { const pr = x.projectId ? S.projects.find((y) => y.id === x.projectId) : null;
        return `<tr><td data-label="Date">${fmtD(x.date)}</td>${selOwner === "all" ? `<td data-label="Owner">${esc(ownerName(x.owner))}</td>` : ""}
          <td data-label="Customer">${esc(acc(x) ? accLabel(acc(x)) : x.customer)}</td><td data-label="Project">${esc(x.project || "–")}${x.source === "import" ? ` <span class="small muted">(SPELT import)</span>` : ""}${pr && pr.pendingCr ? `<span class="cell-val">pending collection ${cr(pr.pendingCr)}</span>` : ""}</td>
          <td data-label="PO / ref">${esc(x.ref || "–")}</td><td data-label="Value" class="num"><b>${cr(num(x.value))}</b></td><td class="del"><button class="small danger" data-odel="${x.id}" aria-label="Delete order">×</button></td></tr>`; }).join("") || `<tr><td colspan="7" class="muted">No orders yet.</td></tr>`}
      </tbody></table></div>
      <p class="small muted">Orders booked here appear under <b>Retain – Orders</b> in Daily visits for that customer.</p></div>

    <div class="card no-print"><h2>Book an order</h2><div class="form">
      ${isOfficer() ? "" : `<label>Sales officer<select id="o-owner">${ownerOpts(ow0)}</select></label>`}
      <label>Customer (Master Plan)<select id="o-acc">${orderAccOpts(ow0)}</select></label>
      <label id="o-cust-l" hidden>New customer name<input id="o-cust" placeholder="Name of the new customer" /></label>
      <label>Project<select id="o-prj">${orderProjOpts(null)}</select></label>
      <label>Order date<input id="o-date" type="date" value="${D}" /></label>
      <label>Value (Rs Cr)<input id="o-val" type="number" step="0.01" min="0" /></label>
      <label>PO / reference no.<input id="o-ref" /></label>
      <button id="o-add" type="button">Book order</button></div>
      <p class="small muted">Choosing a project marks it Won. A customer not in the Master Plan is added to it.</p></div>

    ${isOfficer() ? "" : `<div class="card"><h2>Orders by sales officer · ${Q.label}</h2>
      <div class="table-wrap"><table><thead><tr><th>Sales officer</th><th class="num">Orders this quarter</th><th class="num">Value this quarter</th><th class="num">Booked incl. opening</th><th class="num">Quarter target</th><th class="num">Q3+Q4 booked</th></tr></thead><tbody>
      ${team().map((o) => { const qo = S.orders.filter((x) => x.owner === o.id && x.date >= Q.start && x.date <= Q.end); const m = metrics(o.id, D);
        const h2 = PERIOD.qs.reduce((t, q) => t + bookedInQuarter(o.id, Q.fy, q, PERIOD.end), 0);
        return `<tr><td>${esc(o.name)}</td><td class="num">${qo.length}</td><td class="num">${cr(sumV(qo))}</td><td class="num"><b>${cr(m.booked)}</b></td><td class="num">${cr(m.eff)}</td><td class="num">${cr(h2)} of ${cr(num(o.annual))}</td></tr>`; }).join("")}
      </tbody></table></div></div>`}`;
  }
  const orderAccOpts = (o) => `<option value="">— choose customer —</option>${accountOpts(o)}<option value="__new">+ Not in Master Plan…</option>`;
  function orderProjOpts(a) {
    const ps = a ? accountProjects(a).filter((x) => x.status !== "lost" && !S.orders.some((y) => y.projectId === x.id)) : [];
    return `<option value="">${a ? (ps.length ? "— no specific project —" : "— no open projects —") : "— choose the customer first —"}</option>${ps.map((x) => `<option value="${x.id}">${esc(x.name)} · ${projStatus(x)}${num(x.value) ? " · " + cr(num(x.value)) : ""}</option>`).join("")}`;
  }
  bind.orders = () => {
    bindOwnerTabs();
    const ownerSel = () => ($("#o-owner") ? $("#o-owner").value : me());
    if ($("#o-owner")) $("#o-owner").onchange = () => { $("#o-acc").innerHTML = orderAccOpts(ownerSel()); $("#o-prj").innerHTML = orderProjOpts(null); $("#o-cust-l").hidden = true; };
    $("#o-acc").onchange = () => {
      const v = $("#o-acc").value; $("#o-cust-l").hidden = v !== "__new"; if (v === "__new") $("#o-cust").focus();
      const a = S.accounts.find((x) => x.id === v); $("#o-prj").innerHTML = orderProjOpts(a || null);
      if (a) { const pr = accountProjects(a)[0]; if (pr && !$("#o-val").value && num(pr.value)) $("#o-val").placeholder = String(num(pr.value)); }
    };
    $("#o-prj").onchange = () => { const pr = S.projects.find((x) => x.id === $("#o-prj").value); if (pr && !$("#o-val").value && num(pr.value)) $("#o-val").value = num(pr.value); };
    $("#o-add").onclick = () => {
      const o = ownerSel(); const v = num($("#o-val").value); let accId = $("#o-acc").value;
      if (!accId) return toast("Choose the customer");
      if (v <= 0) return toast("Enter the order value");
      if (accId === "__new") {
        const nm = $("#o-cust").value.trim(); if (!nm) return toast("Enter the new customer's name");
        let a = S.accounts.find((x) => x.owner === o && !x.archived && x.name.toLowerCase() === nm.toLowerCase());
        if (!a) { a = { id: uid(), owner: o, name: nm, type: "Other", potential: "Medium", stage: "Sprouting", stageDate: D, history: [], createdAt: D, updatedAt: localStamp(),
          nextAction: "", nextDate: "", contact: "", city: "", notes: "Added from Orders" }; S.accounts.push(a); }
        accId = a.id;
      }
      const a = S.accounts.find((x) => x.id === accId); const pr = S.projects.find((x) => x.id === $("#o-prj").value);
      const date = $("#o-date").value || D;
      S.orders.push({ id: uid(), owner: o, date, accountId: accId, customer: a.name, project: pr ? pr.name : "", projectId: pr ? pr.id : undefined, value: v, ref: $("#o-ref").value.trim() });
      if (pr && pr.status === "open") { pr.status = "won"; pr.wonDate = date; }
      save(); toast(`Order booked: ${a.name} · ${cr(v)}`); selOwner = selOwner === "all" ? "all" : o; render();
    };
    $$("[data-odel]").forEach((b) => b.onclick = () => { if (!confirm("Delete this order?")) return; const o = S.orders.find((x) => x.id === b.dataset.odel);
      if (o.projectId) { const p = S.projects.find((p) => p.id === o.projectId); if (p && p.status === "won") { p.status = "open"; p.stageDate = D; } }
      S.orders = S.orders.filter((x) => x.id !== b.dataset.odel); save(); render(); });
  };

  // ----- Collections (due list) -----
  let duesFilter = "open";
  function dues() {
    const list = S.dues.filter((x) => (selOwner === "all" || x.owner === selOwner) && (duesFilter === "all" || outstanding(x) > 0.0001))
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    const B = S.settings.bands;
    return `${ownerTabs(true)}
    <div class="card no-print"><h2>Add invoice / due</h2><div class="form">
      <label>Owner<select id="d-owner">${ownerOpts(selOwner === "all" ? S.settings.deviceOwner : selOwner)}</select></label>
      <label>Customer<input id="d-cust" /></label><label>Invoice / ref<input id="d-inv" /></label>
      <label>Amount (Rs Cr)<input id="d-amt" type="number" step="0.01" min="0" /></label><label>Due date (per payment terms)<input id="d-due" type="date" /></label>
      <label class="check"><input id="d-priv" type="checkbox" checked /> Private customer</label><button id="d-add" type="button">Add</button></div></div>
    <div class="card"><div class="row"><h2>Due list</h2><span class="spacer"></span>
      <select id="d-filter"><option value="open" ${duesFilter === "open" ? "selected" : ""}>Outstanding</option><option value="all" ${duesFilter === "all" ? "selected" : ""}>All</option></select></div>
      <div class="table-wrap"><table><thead><tr><th>Owner</th><th>Customer</th><th>Invoice</th><th>Due</th><th class="num">Amount</th><th class="num">Received</th><th class="num">Outstanding</th><th>Status</th><th></th></tr></thead><tbody>
      ${list.map((x) => { const out = outstanding(x, D); const late = diffDays(D, x.dueDate);
        const st = out <= 0.0001 ? "g" : late <= 0 ? "g" : (x.private && late > B.privRed) || late > B.collA ? "r" : "a";
        const lastPaid = (x.receipts || []).slice(-1)[0];
        return `<tr><td>${esc(ownerName(x.owner))}</td><td>${esc(x.customer)}${x.private ? "" : " <span class='muted small'>(govt/PSU)</span>"}</td><td>${esc(x.invoice)}</td><td>${fmtD(x.dueDate)}</td>
        <td class="num">${cr(num(x.amount))}</td><td class="num">${cr(received(x))}${lastPaid ? `<span class="cell-val">last ${fmtD(lastPaid.date)}</span>` : ""}</td><td class="num">${cr(outstanding(x))}</td>
        <td>${out <= 0.0001 ? chip("g", "paid") : chip(st, late > 0 ? late + " days late" : late === 0 ? "due today" : "due in " + -late + "d")}</td>
        <td class="row"><button class="small" data-dpay="${x.id}">Record payment</button><button class="small danger" data-ddel="${x.id}">×</button></td></tr>`; }).join("") || `<tr><td colspan="9" class="muted">Nothing here.</td></tr>`}
      </tbody></table></div>
      <p class="small muted">Green paid by due date · Amber up to ${B.collA} days late · Red over ${B.collA} days, or any private customer over ${B.privRed} days.</p></div>`;
  }
  bind.dues = () => {
    bindOwnerTabs();
    $("#d-filter").onchange = (e) => { duesFilter = e.target.value; render(); };
    $("#d-add").onclick = () => { const a = num($("#d-amt").value); const c = $("#d-cust").value.trim(); const dd = $("#d-due").value;
      if (!c || a <= 0 || !dd) return toast("Enter customer, amount and due date");
      S.dues.push({ id: uid(), owner: $("#d-owner").value, customer: c, invoice: $("#d-inv").value.trim(), amount: a, dueDate: dd, private: $("#d-priv").checked, receipts: [] }); save(); render(); };
    $$("[data-dpay]").forEach((b) => b.onclick = () => { const x = S.dues.find((y) => y.id === b.dataset.dpay);
      const a = prompt(`Amount received from ${x.customer} (Rs Cr):`, outstanding(x).toFixed(2)); if (a === null) return;
      const d = prompt("Date received (YYYY-MM-DD):", D); if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return toast("Date must be YYYY-MM-DD");
      x.receipts.push({ date: d, amount: num(a) }); save(); render(); });
    $$("[data-ddel]").forEach((b) => b.onclick = () => { if (confirm("Delete this due?")) { S.dues = S.dues.filter((y) => y.id !== b.dataset.ddel); save(); render(); } });
  };

  // ----- Offers / submissions -----
  function subs() {
    const list = S.subs.filter((x) => selOwner === "all" || x.owner === selOwner).sort((a, b) => b.dueDate.localeCompare(a.dueDate));
    return `${ownerTabs(true)}
    <div class="card no-print"><h2>Log an offer / BOQ / submission</h2><div class="form">
      <label>Owner<select id="s-owner">${ownerOpts(selOwner === "all" ? S.settings.deviceOwner : selOwner)}</select></label>
      <label>Customer / project<input id="s-cust" /></label><label>What<select id="s-what">${["Offer", "BOQ", "Technical submission", "Revised offer", "Invoice"].map((x) => `<option>${x}</option>`).join("")}</select></label>
      <label>Due date<input id="s-due" type="date" value="${D}" /></label><button id="s-add" type="button">Add</button></div></div>
    <div class="card"><h2>Submissions</h2><div class="table-wrap"><table><thead><tr><th>Owner</th><th>Customer</th><th>What</th><th>Due</th><th>Sent</th><th>First Time Right?</th><th>Status</th><th></th></tr></thead><tbody>
    ${list.map((x) => { const late = x.sentDate ? x.sentDate > x.dueDate : x.dueDate < D; const st = late || x.ftr === "no" ? "r" : x.sentDate ? "g" : "a";
      return `<tr><td>${esc(ownerName(x.owner))}</td><td>${esc(x.customer)}</td><td>${esc(x.what)}</td><td>${fmtD(x.dueDate)}</td>
      <td><input type="date" data-ssent="${x.id}" value="${x.sentDate || ""}" /></td>
      <td><select data-sftr="${x.id}">${[["", "–"], ["yes", "Yes"], ["no", "No – rework"]].map(([v, l]) => `<option value="${v}" ${x.ftr === v ? "selected" : ""}>${l}</option>`).join("")}</select></td>
      <td>${chip(st, late ? "late" : x.ftr === "no" ? "not FTR" : x.sentDate ? "on time" : "pending")}</td><td><button class="small danger" data-sdel="${x.id}">×</button></td></tr>`; }).join("") || `<tr><td colspan="8" class="muted">No submissions logged.</td></tr>`}
    </tbody></table></div><p class="small muted">A slip = sent after the due date, still pending past due, or not First Time Right. Weekly: 0 Green · 1 Amber · 2+ Red.</p></div>`;
  }
  bind.subs = () => {
    bindOwnerTabs();
    $("#s-add").onclick = () => { const c = $("#s-cust").value.trim(); if (!c) return toast("Enter customer");
      S.subs.push({ id: uid(), owner: $("#s-owner").value, customer: c, what: $("#s-what").value, dueDate: $("#s-due").value || D, sentDate: "", ftr: "" }); save(); render(); };
    const X = (id) => S.subs.find((x) => x.id === id);
    $$("[data-ssent]").forEach((i) => i.onchange = () => { X(i.dataset.ssent).sentDate = i.value; save(); render(); });
    $$("[data-sftr]").forEach((i) => i.onchange = () => { X(i.dataset.sftr).ftr = i.value; save(); render(); });
    $$("[data-sdel]").forEach((b) => b.onclick = () => { if (confirm("Delete?")) { S.subs = S.subs.filter((x) => x.id !== b.dataset.sdel); save(); render(); } });
  };

  // ----- Saturday shortfall review -----
  function review() {
    const wk = weekStart(D); const wkEnd = addDays(wk, 5); const key = wk; const R = S.reviews[key] = S.reviews[key] || {};
    const asOf = D < wkEnd ? D : wkEnd;
    return `<div class="card"><div class="row"><h2>Saturday shortfall review · week ${fmtD(wk)} – ${fmtD(wkEnd)}</h2><span class="spacer"></span><button id="r-print" type="button" class="secondary">Print / PDF</button></div>
      <p class="small muted">Numbers as of ${fmtDay(asOf)}. Every gap gets a named fix before Monday.</p></div>
    ${team().map((o) => { const m = metrics(o.id, asOf); const r = R[o.id] = R[o.id] || {};
      const moves = S.projects.filter((p) => p.owner === o.id && p.stageDate >= wk && p.stageDate <= asOf && p.createdAt !== p.stageDate).length;
      const visitTarget = 4 * workDaysBetween(wk, wkEnd);
      const rows = [
        ["reach", "Master Plan (Reach)", (() => { const x = reach(o.id, asOf); return `${x.accs.length} accounts (${STAGES.map((st) => st[0] + st.slice(1, 3) + " " + x.byStage[st].length).join(" · ")}); ${x.movesWeek} forward move(s) this week; ${x.untouched.length} not met in ${S.settings.touchGapDays}+ days`; })(),
          (() => { const x = reach(o.id, asOf); return !x.accs.length || x.untouched.filter((a) => a.potential === "High").length > 1 ? "r" : x.movesWeek === 0 || x.untouched.length ? "a" : "g"; })(), "Add SOM accounts; plan visits to stale high-potential accounts"],
        ["saydo", "Say/Do (plan vs actual)", (() => { let pl = 0, mt = 0; const why = {};
            for (let d = wk; d <= asOf; d = addDays(d, 1)) { if (!isWork(d) || d < S.settings.sayDoStart) continue; const x = planOutcome(o.id, d);
              if (x.planned) { pl += x.planned; mt += x.met; x.items.filter((i) => !i.met).forEach((i) => { const k = i.reason || "no reason given"; why[k] = (why[k] || 0) + 1; }); } else { pl += 4; why["no plan made"] = (why["no plan made"] || 0) + 1; } }
            const top = Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ×${v}`).join(", ");
            return pl ? `${mt} of ${pl} planned visits met (${pct(mt / pl * 100)})${top ? "; missed: " + top : ""}` : "Starts " + fmtD(S.settings.sayDoStart); })(),
          m.st.saydo, "Plan only visits you will make; confirm appointments the evening before"],
        ["deck", "LT Deck use", m.tWin.length ? `${pct(m.deckPct)} of ${m.tWin.length} meetings (last 6 working days)` : "No meetings logged", m.st.deck, "Show corporate video / credentials in every meeting"],
        ["sales", "Sales", `Booked ${cr(m.booked)} vs pro-rata ${cr(m.proRata)} (${pct(m.bookPct)}). Need ${cr(m.runRate)} per working day.`, m.st.book, "Pull forward late-stage deals"],
        ["orders", "Projects (Convert)", `${moves} stage move(s) this week; ${m.stuck.length} stuck ${S.settings.stuckDays}+ days${m.stuck.length ? ": " + m.stuck.map((p) => esc(p.name)).join(", ") : ""}`, m.stuck.length ? (m.stuck.length > 1 ? "r" : "a") : "g", "Demos and factory visits"],
        ["pipeline", "Pipeline", m.remaining > 0 ? `${m.coverage.toFixed(1)}× remaining (${cr(m.pipe)} vs ${cr(m.remaining * 5)} needed)` : "Target met", m.st.pipe, "Hunting days: segments, tenders"],
        ["coll", "Collections", m.overdue.length ? m.overdue.map((x) => `${esc(x.customer)} ${cr(x.out)} · ${x.days}d`).join("; ") : "Nothing overdue", m.st.coll, "Same-day written reminder; escalate"],
        ["visits", "Visits", `${Object.keys(S.daily).filter((d) => d >= wk && d <= asOf).reduce((t, d) => t + num(S.daily[d][o.id]?.visitCount), 0)} vs ${visitTarget} this week`, m.st.visits, "Find the cause; reset the plan"],
        ["subs", "Submissions", `${m.slips.length} slip(s)`, m.st.subs, "Checklist before send; second pair of eyes"],
      ];
      return `<div class="card"><h3 style="margin-top:0">${esc(o.name)}</h3><div class="table-wrap"><table><thead><tr><th>Area</th><th>Where we are</th><th>Status</th><th style="width:35%">Named fix (owner, by when)</th></tr></thead><tbody>
      ${rows.map(([k, l, txt, st, hint]) => `<tr><td><b>${l}</b></td><td class="small">${txt}</td><td>${chip(st)}</td><td><textarea data-rv="${o.id}|${k}" placeholder="${st === "g" ? "–" : hint}" rows="2">${esc(r[k])}</textarea></td></tr>`).join("")}
      </tbody></table></div></div>`; }).join("")}`;
  }
  bind.review = () => {
    const wk = weekStart(D);
    $$("[data-rv]").forEach((t) => t.onchange = () => { const [o, k] = t.dataset.rv.split("|"); S.reviews[wk][o][k] = t.value; save(); toast("Saved"); });
    $("#r-print").onclick = () => window.print();
  };

  // ----- Work ethic evidence -----
  function ethics() {
    const list = S.ethics.filter((x) => selOwner === "all" || x.owner === selOwner).sort((a, b) => b.date.localeCompare(a.date));
    const Q = quarter(D);
    return `${ownerTabs(true)}
    <div class="card"><h2>Evidence summary · ${PERIOD.label}</h2>
      <p class="small muted">20% of the annual increment: Work Ethic Principles 10% · LT Values 5% · LT Ethos 5%. Raise gaps the same week, with one example and one expected change.</p>
      <div class="table-wrap"><table><thead><tr><th>Owner</th>${PRINCIPLES.map((p) => `<th class="num">${p}</th>`).join("")}</tr></thead><tbody>
      ${S.owners.map((o) => `<tr><td>${esc(o.name)}</td>${PRINCIPLES.map((p) => { const xs = S.ethics.filter((x) => x.owner === o.id && x.principle === p && x.date >= PERIOD.start);
        const g = xs.filter((x) => x.kind === "good").length; const b = xs.length - g; return `<td class="num">${g ? `<span title="positive">+${g}</span>` : ""} ${b ? `<b style="color:#9b1f1f" title="gaps">−${b}</b>` : ""}${!g && !b ? "·" : ""}</td>`; }).join("")}</tr>`).join("")}
      </tbody></table></div></div>
    <div class="card no-print"><h2>Log evidence</h2><div class="form">
      <label>Owner<select id="e-owner">${ownerOpts(selOwner === "all" ? "umesh" : selOwner)}</select></label>
      <label>Principle<select id="e-pr">${PRINCIPLES.map((p) => `<option>${p}</option>`).join("")}</select></label>
      <label>Type<select id="e-kind"><option value="good">Good example</option><option value="gap">Gap</option></select></label>
      <label>Date<input id="e-date" type="date" value="${D}" /></label></div>
      <label class="field">Example (what happened)<textarea id="e-ex"></textarea></label>
      <label class="field">Expected change (for gaps)<textarea id="e-ch"></textarea></label>
      <button id="e-add" type="button">Add</button></div>
    <div class="card"><h2>Log</h2><div class="table-wrap"><table><thead><tr><th>Date</th><th>Owner</th><th>Principle</th><th>Type</th><th>Example</th><th>Expected change</th><th></th></tr></thead><tbody>
      ${list.map((x) => `<tr><td>${fmtD(x.date)}</td><td>${esc(ownerName(x.owner))}</td><td>${esc(x.principle)}</td><td>${x.kind === "good" ? chip("g", "good") : chip("r", "gap")}</td><td class="small">${esc(x.example)}</td><td class="small">${esc(x.change)}</td><td><button class="small danger" data-edel="${x.id}">×</button></td></tr>`).join("") || `<tr><td colspan="7" class="muted">Nothing logged yet.</td></tr>`}
    </tbody></table></div></div>`;
  }
  bind.ethics = () => {
    bindOwnerTabs();
    $("#e-add").onclick = () => { const ex = $("#e-ex").value.trim(); if (!ex) return toast("Describe the example");
      S.ethics.push({ id: uid(), owner: $("#e-owner").value, principle: $("#e-pr").value, kind: $("#e-kind").value, date: $("#e-date").value || D, example: ex, change: $("#e-ch").value.trim() }); save(); render(); };
    $$("[data-edel]").forEach((b) => b.onclick = () => { if (confirm("Delete?")) { S.ethics = S.ethics.filter((x) => x.id !== b.dataset.edel); save(); render(); } });
  };

  // ----- Sync (WhatsApp files): the Head's phone is the master copy -----
  const headId = () => (S.owners.find((o) => o.isHead) || {}).id;
  const SETTINGS_SHARED = ["trackerStart", "workDays", "holidays", "bands", "jointPerWeek", "stuckDays", "touchGapDays", "sayDoStart"];
  function buildSync(oid, setup) {
    const data = {}; for (const c of SYNC_COLS) data[c] = S[c].filter((r) => r.owner === oid);
    const daily = {}; for (const d of Object.keys(S.daily)) if (S.daily[d][oid]) daily[d] = S.daily[d][oid];
    const p = { poTrackerSync: 1, owner: oid, from: me(), fromRole: isOfficer() ? "officer" : "head", at: new Date().toISOString(),
      data, daily, deleted: (S.deleted || []).filter((t) => t.owner === oid) };
    if (!isOfficer()) { p.ownerInfo = owner(oid); p.settings = Object.fromEntries(SETTINGS_SHARED.map((k) => [k, S.settings[k]])); if (setup) p.setup = true; }
    return p;
  }
  async function shareFile(name, text, title) {
    const file = new File([text], name, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title }); return "shared"; } catch (e) { if (e.name === "AbortError") return "cancelled"; }
    }
    download(name, text, "application/json"); return "downloaded";
  }
  async function sendUpdate(oid, setup) {
    const p = buildSync(oid, setup); const n = SYNC_COLS.reduce((t, c) => t + p.data[c].length, 0) + Object.keys(p.daily).length;
    const who = oid === me() ? "my" : ownerName(oid).split(" ")[0];
    const name = `po-${setup ? "setup" : "update"}-${who.toLowerCase()}-${todayStr()}.json`;
    const how = await shareFile(name, JSON.stringify(p), setup ? `Meetings Tracker setup for ${ownerName(oid)}` : `Meetings Tracker update – ${ownerName(oid)}`);
    if (how === "cancelled") return;
    S.syncLog[oid] = { ...(S.syncLog[oid] || {}), sent: p.at, sentN: n }; save();
    toast(how === "shared" ? `Sent ${n} records – choose WhatsApp and the person` : `Saved ${name} – attach it in WhatsApp`); render();
  }
  function applySync(p) {
    if (p && p.poTrackerSync === 1 && !owner(p.owner) && p.ownerInfo && p.fromRole === "head" && isOfficer() && p.owner === me()) S.owners.push({ ...p.ownerInfo, isHead: false });
    if (!p || p.poTrackerSync !== 1 || !owner(p.owner)) throw new Error("This is not a Meetings Tracker update file.");
    const oid = p.owner;
    if (isOfficer()) {
      if (oid !== me()) throw new Error(`This update is for ${ownerName(oid)}, not for this phone.`);
      if (p.fromRole !== "head") throw new Error("Only your manager's updates can be imported here.");
    } else {
      if (p.setup) throw new Error("This is a phone set-up file – open it on the sales officer's phone.");
      if (oid === me()) throw new Error("This update came from your own phone.");
    }
    const res = { added: 0, updated: 0, removed: 0 };
    const tomb = new Set((S.deleted || []).filter((t) => t.owner === oid).map((t) => t.k));
    for (const c of SYNC_COLS) for (const r of (p.data && p.data[c]) || []) {
      if (r.owner !== oid) continue; // an update can only change that person's own records
      const i = S[c].findIndex((x) => x.id === r.id);
      if (i < 0) { if (!tomb.has(c + "|" + r.id)) { S[c].push(r); res.added++; } }
      else if ((r._t || "") > (S[c][i]._t || "")) { S[c][i] = r; res.updated++; }
    }
    for (const [d, e] of Object.entries(p.daily || {})) {
      S.daily[d] = S.daily[d] || {}; const cur = S.daily[d][oid];
      if (!cur) { S.daily[d][oid] = e; res.added++; } else if ((e._t || "") > (cur._t || "")) { S.daily[d][oid] = e; res.updated++; }
    }
    for (const t of p.deleted || []) {
      if (t.owner !== oid) continue;
      const [c, ...rest] = t.k.split("|");
      if (c === "daily") { const [d, o] = rest; const cur = S.daily[d] && S.daily[d][o]; if (cur && (cur._t || "") <= t._t) { delete S.daily[d][o]; res.removed++; } }
      else if (SYNC_COLS.includes(c)) { const i = S[c].findIndex((x) => x.id === rest.join("|")); if (i >= 0 && (S[c][i]._t || "") <= t._t) { S[c].splice(i, 1); res.removed++; } }
      if (!(S.deleted || []).some((x) => x.k === t.k)) (S.deleted = S.deleted || []).push(t);
    }
    if (p.fromRole === "head" && p.ownerInfo) { // targets and shared settings come from the Head
      const o = owner(oid); for (const k of ["name", "annual", "q", "opening", "aovLakh"]) if (p.ownerInfo[k] != null) o[k] = p.ownerInfo[k];
      for (const [k, v] of Object.entries(p.settings || {})) if (v != null) S.settings[k] = v;
    }
    S.syncLog[oid] = { ...(S.syncLog[oid] || {}), received: p.at, receivedN: res.added + res.updated };
    saveMerged();
    return res;
  }
  function setupPhone(p) { // officer phone: becomes that officer's module and keeps only their data
    if (!p || p.poTrackerSync !== 1 || !p.setup || !(owner(p.owner) || p.ownerInfo)) throw new Error("This is not a phone set-up file.");
    const hasOther = S.accounts.length || S.projects.length || Object.keys(S.daily).length;
    if (hasOther && !confirm(`Set this phone up for ${ownerName(p.owner)}? Data already on this phone will be replaced.`)) return null;
    const pin = S.settings.pinHash;
    S = defaults(); S.settings.role = "officer"; S.settings.deviceOwner = p.owner; S.settings.testMemberAdded = true; if (pin) S.settings.pinHash = pin;
    if (!owner(p.owner)) S.owners.push({ ...p.ownerInfo, isHead: false });
    stampChanges(true);
    const res = applySync({ ...p, setup: false });
    selOwner = p.owner; return res;
  }
  function sync() {
    const head = ownerName(headId());
    if (isOfficer()) {
      const log = S.syncLog[me()] || {};
      return `<div class="card"><h2>Sync with ${esc(head)}</h2>
        <p>Your phone keeps your own module. ${esc(head)}'s phone holds the master copy for the whole team.</p>
        <ol class="small"><li>Every evening after your close, tap <b>Send my update</b> and pick ${esc(head)} in WhatsApp.</li>
          <li>When ${esc(head)} sends you an update file, save it and import it below.</li></ol>
        <div class="row"><button id="sy-send" type="button">Send my update to ${esc(head)}</button></div>
        <p class="small muted">Last sent: ${log.sent ? new Date(log.sent).toLocaleString("en-IN") : "never"} · last update from ${esc(head)}: ${log.received ? new Date(log.received).toLocaleString("en-IN") : "never"}</p></div>
      ${syncImportCard(`Import an update from ${head}`)}`;
    }
    return `<div class="card"><h2>Team sync · this phone is the master copy</h2>
      <p class="small muted">No cloud: updates travel as files over WhatsApp. Each officer's phone shows only their own module.
      When you import an officer's update, newer changes win record by record, and an update can only change that officer's own data.</p>
      <div class="table-wrap"><table><thead><tr><th>Sales officer</th><th>Last update received</th><th>Last sent to them</th><th></th></tr></thead><tbody>
      ${members().map((o) => { const l = S.syncLog[o.id] || {}; const age = l.received ? diffDays(todayStr(), l.received.slice(0, 10)) : null;
        return `<tr><td><b>${esc(o.name)}</b></td>
          <td>${l.received ? `${new Date(l.received).toLocaleString("en-IN")} ${age >= 2 ? tag("a", `${age} days ago`) : ""}<span class="cell-val">${l.receivedN || 0} change(s)</span>` : tag("na", "Not yet")}</td>
          <td>${l.sent ? new Date(l.sent).toLocaleString("en-IN") : "–"}</td>
          <td class="row"><button class="small secondary" data-sy-setup="${o.id}">Set up their phone</button><button class="small" data-sy-send="${o.id}">Send their latest data</button></td></tr>`; }).join("")}
      </tbody></table></div>
      <h3>First time for each officer</h3>
      <ol class="small"><li>Tap <b>Set up their phone</b> and send the file to them on WhatsApp.</li>
        <li>On their phone they open ${esc(location.origin + location.pathname)} (and install it), go to <b>Sync</b>, and import that file.</li>
        <li>Their app then shows only their module, with their accounts, projects and targets.</li></ol>
      <p class="small muted">After that: they tap <b>Send my update</b> every evening; you import it here. Use <b>Send their latest data</b> after you change their targets, accounts or projects.</p></div>
    ${syncImportCard("Import team updates")}`;
  }
  function syncImportCard(title) {
    return `<div class="card no-print"><h2>${esc(title)}</h2>
      <div class="form"><label>Update file(s)${!isOfficer() || !S.accounts.length ? " or set-up file" : ""}<input id="sy-file" type="file" multiple accept=".json,application/json,text/plain" /></label></div>
      <textarea id="sy-text" placeholder="…or paste the file's text here"></textarea>
      <div class="row"><button id="sy-imp" type="button">Import</button></div>
      ${importMsg.sync ? `<p class="small">${esc(importMsg.sync)}</p>` : ""}</div>`;
  }
  bind.sync = () => {
    if ($("#sy-send")) $("#sy-send").onclick = () => sendUpdate(me());
    $$("[data-sy-send]").forEach((b) => b.onclick = () => sendUpdate(b.dataset.sySend));
    $$("[data-sy-setup]").forEach((b) => b.onclick = () => sendUpdate(b.dataset.sySetup, true));
    $("#sy-imp").onclick = async () => {
      const texts = [...await Promise.all([...$("#sy-file").files].map((f) => f.text())), ...($("#sy-text").value.trim() ? [$("#sy-text").value] : [])];
      if (!texts.length) return toast("Choose a file or paste its text first");
      const msgs = [];
      for (const t of texts) {
        try {
          const p = JSON.parse(t.trim());
          if (p.setup) { if (!isOfficer() && S.accounts.length) throw new Error("This is a phone set-up file – open it on the sales officer's phone.");
            const r = setupPhone(p); if (r) msgs.push(`This phone is now ${ownerName(p.owner)}'s module: ${r.added} records loaded`); continue; }
          const r = applySync(p);
          msgs.push(`${ownerName(p.owner)}: ${r.added} new, ${r.updated} updated${r.removed ? `, ${r.removed} removed` : ""} (sent ${new Date(p.at).toLocaleString("en-IN")})`);
        } catch (e) { msgs.push(e instanceof SyntaxError ? "Could not read one file – is it a Meetings Tracker update?" : e.message); }
      }
      importMsg.sync = msgs.join(" · "); toast(importMsg.sync); render();
    };
  };

  // ----- Settings -----
  function pinCard() {
    return `<div class="card no-print"><h2>App PIN</h2>
      <p class="small muted">${S.settings.pinHash ? "A PIN is set. It is asked each time the app is opened." : "Optional: ask for a PIN each time the app is opened on this phone."}</p>
      <div class="form"><label>New PIN (4–8 digits)<input id="pin-new" type="password" inputmode="numeric" maxlength="8" /></label>
        <button id="pin-set" type="button">${S.settings.pinHash ? "Change PIN" : "Set PIN"}</button>
        ${S.settings.pinHash ? `<button id="pin-clear" type="button" class="secondary">Remove PIN</button>` : ""}</div></div>`;
  }
  function settings() {
    const s = S.settings; const B = s.bands; const Q = quarter(D);
    const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    if (isOfficer()) {
      const o = owner(me());
      return `<div class="card"><h2>This phone</h2>
        <p>Set up as the <b>sales officer module for ${esc(o.name)}</b>. It shows only your own accounts, projects, orders, collections and scorecard.
        Your updates go to ${esc(ownerName((S.owners.find((x) => x.isHead) || {}).id))} from the <a href="#sync">Sync</a> tab.</p>
        <table class="small"><tbody>
          <tr><td>Target Q3+Q4</td><td class="num">${cr(num(o.annual))}</td></tr>
          <tr><td>Q3 / Q4 target</td><td class="num">${cr(num(o.q[2]))} / ${cr(num(o.q[3]))}</td></tr>
          <tr><td>Q3 booked before tracker</td><td class="num">${cr(num(o.opening[2]))}</td></tr></tbody></table>
        <p class="small muted">Targets and scorecard bands are set by your manager and arrive with their updates.</p></div>
      ${pinCard()}
      <div class="card no-print"><h2>Backup</h2>
        <div class="row"><button id="bk-exp" type="button">Export backup (JSON)</button>
        <button id="off-reset" type="button" class="danger">Remove this phone's setup (erases its data)</button></div></div>`;
    }
    return `<div class="card"><h2>Team and targets (Rs Cr) · ${PERIOD.label}</h2>
      <p class="small muted">The tracker covers Q3 (Oct–Dec 2026) and Q4 (Jan–Mar 2027) only. Targets start split equally between Q3 and Q4 – type in your own Q3 and Q4 figures. "Q3 booked before tracker" is the order value booked from 1 Oct to ${fmtD(addDays(s.trackerStart, -1))}. Any Q3 shortfall rolls into Q4.</p>
      <div class="table-wrap"><table><thead><tr><th>Name</th><th class="num">Target Q3+Q4</th><th class="num">Q3 target</th><th class="num">Q4 target</th><th class="num">Q3 booked before tracker</th><th class="num">Avg order (lakh)</th></tr></thead><tbody>
      ${S.owners.map((o) => `<tr><td><input data-on="${o.id}" value="${esc(o.name)}" /></td><td class="num"><input type="number" step="0.01" data-oa="${o.id}" value="${num(o.annual)}" style="width:5rem"/></td>
        ${PERIOD.qs.map((i) => `<td class="num"><input type="number" step="0.01" data-oq="${o.id}|${i}" value="${num(o.q[i])}" style="width:5rem"/></td>`).join("")}
        <td class="num"><input type="number" step="0.01" data-oo="${o.id}|2" value="${num(o.opening[2])}" style="width:5rem"/></td>
        <td class="num"><input type="number" step="1" data-oaov="${o.id}" value="${num(o.aovLakh)}" style="width:4.5rem"/></td></tr>`).join("")}
      </tbody></table></div>
      <p class="small" id="q-check"></p>
      <button id="split-btn" type="button" class="secondary">Split each target equally between Q3 and Q4</button>
      <h3>Team members</h3>
      <div class="table-wrap"><table class="small"><tbody>${S.owners.filter((o) => !o.isHead).map((o) => `<tr><td>${esc(o.name)}${o.test ? " " + tag("na", "Test") : ""}</td>
        <td class="right"><button type="button" class="small danger" data-rm-owner="${o.id}">Remove</button></td></tr>`).join("")}</tbody></table></div>
      <div class="form" style="margin-top:.5rem"><label>New team member<input id="nm-name" placeholder="Full name" /></label>
        <label>Target Q3+Q4 (Rs Cr)<input id="nm-target" type="number" step="0.01" min="0" value="6" /></label>
        <button id="nm-add" type="button" class="secondary">Add team member</button></div></div>

    <div class="card"><h2>This device</h2><div class="form">
      <label>This phone/computer belongs to<select id="st-dev">${ownerOpts(s.deviceOwner)}</select></label>
      <label>Tracker start date<input id="st-start" type="date" value="${s.trackerStart}" /></label>
      <label>Joint visits per member per week<input id="st-joint" type="number" min="0" value="${s.jointPerWeek}" /></label>
      <label>Deal "stuck" after (days in one stage)<input id="st-stuck" type="number" min="1" value="${s.stuckDays}" /></label>
      <label>Master Plan account needs a visit after (days)<input id="st-gap" type="number" min="1" value="${s.touchGapDays}" /></label></div>
      <div class="field" style="margin-top:.6rem">Working days<div class="row">${DAYS.map((d, i) => `<label class="check" style="display:flex;gap:.25rem"><input type="checkbox" data-wd="${i}" ${s.workDays.includes(i) ? "checked" : ""}/>${d}</label>`).join("")}</div></div>
      <label class="field" style="margin-top:.6rem">Holidays (YYYY-MM-DD, comma or new line)<textarea id="st-hol">${s.holidays.join("\n")}</textarea></label></div>

    <div class="card"><h2>Scorecard bands</h2><p class="small muted">Starting points from the kick-off deck – tune after the first month.</p><div class="form">
      <label>Visits/day Green from<input type="number" step="0.5" data-b="visitsG" value="${B.visitsG}" /></label>
      <label>Visits/day Amber from<input type="number" step="0.5" data-b="visitsA" value="${B.visitsA}" /></label>
      <label>Pipeline Green from (×)<input type="number" step="0.5" data-b="pipeG" value="${B.pipeG}" /></label>
      <label>Pipeline Amber from (×)<input type="number" step="0.5" data-b="pipeA" value="${B.pipeA}" /></label>
      <label>Booking Green from (% pro-rata)<input type="number" data-b="bookG" value="${B.bookG}" /></label>
      <label>Booking Amber from (%)<input type="number" data-b="bookA" value="${B.bookA}" /></label>
      <label>Collections Amber up to (days late)<input type="number" data-b="collA" value="${B.collA}" /></label>
      <label>Private customer always Red after (days)<input type="number" data-b="privRed" value="${B.privRed}" /></label>
      <label>Submission slips/week still Amber<input type="number" data-b="subsA" value="${B.subsA}" /></label>
      <label>LT Deck use Green from (% of meetings)<input type="number" data-b="deckG" value="${B.deckG}" /></label>
      <label>LT Deck use Amber from (%)<input type="number" data-b="deckA" value="${B.deckA}" /></label>
      <label>Say/Do Green from (% of planned visits met)<input type="number" data-b="sayDoG" value="${B.sayDoG}" /></label>
      <label>Say/Do Amber from (%)<input type="number" data-b="sayDoA" value="${B.sayDoA}" /></label></div>
      <div class="form" style="margin-top:.5rem"><label>Daily visits measured from<input id="st-sdstart" type="date" value="${s.sayDoStart}" /></label></div>
      <p class="small muted">The visits scorecard counts working days from this date. A working day with no morning plan counts as 0 of 4 for Say/Do.</p></div>

    <div class="card no-print"><h2>Backup</h2>
      <p class="small muted">Data is stored only in this browser. Export a backup regularly (and before clearing browser data).</p>
      <div class="row"><button id="bk-exp" type="button">Export backup (JSON)</button>
      <label class="button secondary" for="bk-imp">Import backup</label><input id="bk-imp" type="file" accept=".json,application/json" hidden />
      <button id="csv-exp" type="button" class="secondary">Export daily log (CSV)</button>
      <button id="csv-mp" type="button" class="secondary">Export Master Plan &amp; meetings (CSV)</button>
      <button id="bk-reset" type="button" class="danger">Erase all data</button></div></div>
    ${pinCard()}`;
  }
  async function sha(t) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("po-tracker|" + t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }
  function bindPin() {
    $("#pin-set").onclick = async () => { const v = $("#pin-new").value.trim(); if (!/^\d{4,8}$/.test(v)) return toast("PIN must be 4–8 digits");
      S.settings.pinHash = await sha(v); sessionStorage.setItem("po-unlocked", "1"); save(); toast("PIN set"); render(); };
    if ($("#pin-clear")) $("#pin-clear").onclick = () => { if (!confirm("Remove the PIN?")) return; delete S.settings.pinHash; save(); render(); };
  }
  bind.settings = () => {
    const s = S.settings;
    bindPin();
    $("#bk-exp").onclick = () => download(`meetings-tracker-backup-${todayStr()}.json`, JSON.stringify(S, null, 1), "application/json");
    if (isOfficer()) {
      $("#off-reset").onclick = () => { if (!confirm("Remove the officer setup and erase all data on this phone? Send your latest update first.") || !confirm("Really erase?")) return;
        S = defaults(); stampChanges(true); save(); location.hash = "#master"; render(); };
      return;
    }
    const qcheck = () => { $("#q-check").innerHTML = S.owners.map((o) => { const t = num(o.q[2]) + num(o.q[3]);
      return Math.abs(t - num(o.annual)) > 0.01 ? `<span class="chip a">Check</span> ${esc(o.name)}: Q3 + Q4 add up to ${cr(t)}, target is ${cr(num(o.annual))}` : ""; }).filter(Boolean).join("<br>"); };
    qcheck();
    const O = (id) => owner(id);
    $$("[data-on]").forEach((i) => i.onchange = () => { O(i.dataset.on).name = i.value.trim() || O(i.dataset.on).name; save(); });
    $$("[data-oa]").forEach((i) => i.onchange = () => { O(i.dataset.oa).annual = num(i.value); save(); qcheck(); });
    $$("[data-oq]").forEach((i) => i.onchange = () => { const [o, q] = i.dataset.oq.split("|"); O(o).q[q] = num(i.value); save(); qcheck(); });
    $$("[data-oo]").forEach((i) => i.onchange = () => { const [o, q] = i.dataset.oo.split("|"); O(o).opening[q] = num(i.value); save(); });
    $$("[data-oaov]").forEach((i) => i.onchange = () => { O(i.dataset.oaov).aovLakh = num(i.value) || 25; save(); });
    $("#split-btn").onclick = () => { for (const o of S.owners) o.q = half(num(o.annual)); save(); render(); };
    $("#nm-add").onclick = () => {
      const name = $("#nm-name").value.trim(); if (!name) return toast("Enter the name");
      if (S.owners.some((o) => o.name.toLowerCase() === name.toLowerCase())) return toast("Already in the team");
      let id = name.toLowerCase().split(/\s+/)[0].replace(/[^a-z0-9]/g, "") || "member"; const base = id; let i = 2;
      while (owner(id) || id === "all") id = base + i++;
      const t = num($("#nm-target").value);
      S.owners.push({ id, name, isHead: false, annual: t, q: half(t), opening: [0, 0, 0, 0], aovLakh: 25 }); save(); toast(`${name} added`); render();
    };
    $$("[data-rm-owner]").forEach((b) => b.onclick = () => {
      const id = b.dataset.rmOwner; const o = owner(id);
      const n = SYNC_COLS.reduce((t, c) => t + S[c].filter((r) => r.owner === id).length, 0);
      if (!confirm(`Remove ${o.name} from the team${n ? ` and delete their ${n} record(s)` : ""}? This cannot be undone – export a backup first if unsure.`)) return;
      for (const c of [...SYNC_COLS, "ethics"]) S[c] = S[c].filter((r) => r.owner !== id);
      for (const d of Object.keys(S.daily)) delete S.daily[d][id];
      for (const k of ["syncLog", "reviews"]) for (const x of Object.values(S[k] || {})) if (x && typeof x === "object") delete x[id];
      delete S.syncLog[id]; for (const d of Object.keys(S.snapshots)) delete S.snapshots[d][id];
      S.deleted = (S.deleted || []).filter((t) => t.owner !== id);
      S.owners = S.owners.filter((x) => x.id !== id); if (selOwner === id) selOwner = "all";
      saveMerged(); toast(`${o.name} removed`); render();
    });
    $("#st-dev").onchange = (e) => { s.deviceOwner = e.target.value; selOwner = s.deviceOwner; save(); };
    $("#st-start").onchange = (e) => { if (e.target.value) { s.trackerStart = e.target.value; save(); } };
    $("#st-joint").onchange = (e) => { s.jointPerWeek = num(e.target.value); save(); };
    $("#st-stuck").onchange = (e) => { s.stuckDays = num(e.target.value) || 14; save(); };
    $("#st-gap").onchange = (e) => { s.touchGapDays = num(e.target.value) || 30; save(); };
    $("#st-sdstart").onchange = (e) => { if (e.target.value) { s.sayDoStart = e.target.value; save(); } };
    $$("[data-wd]").forEach((c) => c.onchange = () => { s.workDays = $$("[data-wd]").filter((x) => x.checked).map((x) => +x.dataset.wd); save(); });
    $("#st-hol").onchange = (e) => { s.holidays = e.target.value.split(/[\s,]+/).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)); save(); };
    $$("[data-b]").forEach((i) => i.onchange = () => { s.bands[i.dataset.b] = num(i.value); save(); });
    $("#bk-exp").onclick = () => download(`meetings-tracker-backup-${todayStr()}.json`, JSON.stringify(S, null, 1), "application/json");
    $("#bk-imp").onchange = async (e) => { const f = e.target.files[0]; if (!f) return;
      try { const d = migrate(JSON.parse(await f.text())); if (d.version !== 3 || !Array.isArray(d.owners)) throw 0;
        if (!confirm("Replace all data on this device with the backup?")) return; localStorage.setItem(KEY, JSON.stringify(d)); S = load(); toast("Backup restored"); render();
      } catch { toast("Not a Meetings Tracker backup"); } };
    $("#csv-mp").onclick = () => {
      const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [["Owner", ...IMPORT_COLS.map(([, l]) => l), "Last met", "Meetings", "With LT Deck"].join(",")];
      for (const a of S.accounts.filter((a) => !a.archived)) { const ts = S.touches.filter((t) => t.accountId === a.id);
        rows.push([ownerName(a.owner), ...IMPORT_COLS.map(([f]) => f === "leadCr" || f === "actualCr" ? (num(a[f]) || "") : f === "debut" ? (a.debut ? "Yes" : "") : a[f]), lastTouch(a.id), ts.length, ts.filter((t) => (t.deck || []).length).length].map(q).join(",")); }
      rows.push("", ["Date", "Owner", "Account", "Meeting", "LT Deck shown", "Stage before", "Stage after", "New project", "Outcome"].join(","));
      for (const t of [...S.touches].sort((a, b) => a.date.localeCompare(b.date))) rows.push([t.date, ownerName(t.owner), accName(t.accountId), t.type, deckTxt(t.deck), t.stageFrom, t.stageTo, t.newProject ? "yes" : "", t.outcome].map(q).join(","));
      download(`meetings-tracker-master-plan-${todayStr()}.csv`, rows.join("\n"), "text/csv");
    };
    $("#csv-exp").onclick = () => {
      const cols = ["date", "owner", "visitCount", "newQualified", "specApprovals", "pos", "offersSent", "offersFTR", "collReceived", "collPromised", "closedAt", "visitNames", "plan", "help", "tomorrow"];
      const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const rows = [cols.join(",")];
      for (const d of Object.keys(S.daily).sort()) for (const o of Object.keys(S.daily[d])) { const e = S.daily[d][o]; rows.push(cols.map((c) => q(c === "date" ? d : c === "owner" ? ownerName(o) : e[c])).join(",")); }
      download(`meetings-tracker-daily-${todayStr()}.csv`, rows.join("\n"), "text/csv");
    };
    $("#bk-reset").onclick = () => { if (confirm("Erase ALL tracker data on this device? Export a backup first.") && confirm("Really erase?")) { S = defaults(); save(); render(); } };
  };
  function download(name, text, type) { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

  // ---------- boot ----------
  if (S.settings.pinHash && !sessionStorage.getItem("po-unlocked")) {
    const lock = document.createElement("div"); lock.className = "modal lock";
    lock.innerHTML = `<div class="modal-box"><h2>Meetings Tracker</h2><p class="small muted">Enter your PIN</p>
      <div class="row"><input id="lock-pin" type="password" inputmode="numeric" maxlength="8" autofocus /><button id="lock-go" type="button">Open</button></div>
      <p id="lock-msg" class="small"></p></div>`;
    document.body.appendChild(lock);
    const tryPin = async () => { if ((await sha($("#lock-pin").value.trim())) === S.settings.pinHash) { sessionStorage.setItem("po-unlocked", "1"); lock.remove(); }
      else { $("#lock-msg").textContent = "Wrong PIN"; $("#lock-pin").value = ""; } };
    $("#lock-go").onclick = tryPin; $("#lock-pin").onkeydown = (e) => { if (e.key === "Enter") tryPin(); };
  }
  $("#as-of").min = PERIOD.start; $("#as-of").max = PERIOD.end;
  $("#as-of").onchange = (e) => { if (e.target.value) { D = clampD(e.target.value); render(); } };
  window.addEventListener("hashchange", () => { distPop = null; render(); });
  render();

  let deferred;
  // Install: use the browser prompt when offered, otherwise show the manual steps for this device.
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if (!standalone) $("#install-btn").hidden = false;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; });
  window.addEventListener("appinstalled", () => { $("#install-btn").hidden = true; $("#install-help").hidden = true; toast("Installed"); });
  $("#install-btn").onclick = async () => {
    if (deferred) { deferred.prompt(); const r = await deferred.userChoice; deferred = null; if (r.outcome === "accepted") $("#install-btn").hidden = true; return; }
    const ua = navigator.userAgent; const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const android = /Android/.test(ua); const inApp = /FBAN|FBAV|Instagram|WhatsApp|Line\//.test(ua);
    let steps;
    if (inApp) steps = "<li>This page is open inside another app (e.g. WhatsApp). Tap ⋮ or the share icon and choose <b>Open in Chrome</b> (Android) or <b>Open in Safari</b> (iPhone), then tap Install app again.</li>";
    else if (ios) steps = "<li>Open this page in <b>Safari</b> (or Chrome on iPhone).</li><li>Tap the <b>Share</b> button (square with an arrow).</li><li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li>";
    else if (android) steps = "<li>Open this page in <b>Chrome</b>.</li><li>Tap the <b>⋮</b> menu at the top right.</li><li>Tap <b>Install app</b> or <b>Add to Home screen</b>, then <b>Install</b>.</li><li>If neither appears, reload the page once and try again.</li>";
    else steps = "<li>Use <b>Chrome</b> or <b>Edge</b>.</li><li>Click the install icon at the right end of the address bar, or open the <b>⋮ / …</b> menu → <b>Cast, save and share → Install page as app</b> (Chrome) or <b>Apps → Install this site as an app</b> (Edge).</li><li>If it isn't offered, reload the page once and try again.</li>";
    $("#install-help").innerHTML = `<div class="row"><b>Install Meetings Tracker</b><span class="spacer"></span><button type="button" class="small secondary" id="ih-close">Close</button></div><ol>${steps}</ol>`;
    $("#install-help").hidden = false; $("#ih-close").onclick = () => ($("#install-help").hidden = true);
  };
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js");
})();
