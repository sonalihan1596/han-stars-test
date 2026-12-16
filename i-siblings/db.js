// =============================================================
//  I Siblings – Stars & Rewards
//  db.js : the app's "notebook" (database), saved on this phone.
//  Stage 3. Every list below is a "table". Every row has an "id".
//  Rows point to each other by id (for example childId), which is
//  how the lists are linked ("relationships").
// =============================================================

const DB_KEY = "i-siblings-db";
const DB_VERSION = 1;

// ---------- 1. The tables, and the rules for each ----------
// required : fields every row must have
// links    : fields that must point to a real row in another table
// unique   : fields (or field groups) no two rows may share
const SCHEMA = {
  users:              { required: ["id", "name", "role"], links: { childId: "children" } },
  children:           { required: ["id", "name", "kind"] },
  activities:         { required: ["id", "name", "stars", "type"] },
  assignedActivities: { required: ["id", "childId", "activityId"], links: { childId: "children", activityId: "activities" }, unique: [["childId", "activityId"]] },
  taskSubmissions:    { required: ["id", "childId", "activityId", "date", "status"], links: { childId: "children", activityId: "activities" }, unique: [["childId", "activityId", "date"]] },
  starTransactions:   { required: ["id", "childId", "amount", "kind", "createdAt"], links: { childId: "children", submissionId: "taskSubmissions", rewardRequestId: "rewardRequests", contributionId: "teamContributions", teamChallengeId: "teamChallenges" }, unique: [["submissionId"], ["rewardRequestId"], ["contributionId"], ["bondKey"]] },
  rewards:            { required: ["id", "name", "cost"] },
  rewardRequests:     { required: ["id", "childId", "rewardId", "status", "createdAt"], links: { childId: "children", rewardId: "rewards" } },
  badges:             { required: ["id", "name"] },
  childAchievements:  { required: ["id", "childId", "badgeId", "week"], links: { childId: "children", badgeId: "badges" }, unique: [["childId", "badgeId", "week"]] },
  weeklySchedules:    { required: ["id", "day", "theme"], unique: [["day"]] },
  monthlyChallenges:  { required: ["id", "week", "theme"], unique: [["week"]] },
  teamChallenges:     { required: ["id", "name", "goal", "stars", "status"] },
  bondEntries:        { required: ["id", "challengeId", "childId", "status", "createdAt"], links: { challengeId: "teamChallenges", childId: "children" } },
  teamContributions:  { required: ["id", "by", "amount", "createdAt"], links: { childId: "children" } },
  familyStarBank:     { required: ["id", "name", "goal"] },
  notifications:      { required: ["id", "text", "createdAt"] },
  parentSettings:     { required: ["id"] },
};

// ---------- 2. Your starting content ----------
function makeStarterData() {
  const d = { version: DB_VERSION, nextId: 1 };
  for (const t in SCHEMA) d[t] = [];

  // Family: no children yet. Amma adds each child in Profiles.
  d.users.push({ id: "parent", name: "Parent", role: "parent" });

  const dailyTasks = {};
  for (const childId in dailyTasks) {
    dailyTasks[childId].forEach(([name, stars], i) => {
      const id = `task-${childId}-${i + 1}`;
      d.activities.push({ id, name, stars, type: "daily", active: true });
      d.assignedActivities.push({ id: `assign-${childId}-${i + 1}`, childId, activityId: id, repeat: "daily" });
    });
  }

  const goodDeeds = [["Helping without being asked", 5], ["Respecting elders", 4], ["Sharing toys", 4],
    ["Helping a sibling", 5], ["Telling the truth", 5], ["Speaking politely", 3], ["Saying sorry sincerely", 3],
    ["Controlling anger", 4], ["Solving arguments peacefully", 5], ["Showing kindness", 5],
    ["Taking responsibility", 4], ["Being patient", 3]];
  goodDeeds.forEach(([name, stars], i) => {
    const id = `deed-${i + 1}`;
    d.activities.push({ id, name, stars, type: "good_deed", active: true });
    for (const childId of [])
      d.assignedActivities.push({ id: `assign-${childId}-deed-${i + 1}`, childId, activityId: id, repeat: "any time" });
  });

  const rewards = [[15, "Choose bedtime story"], [20, "Choose family music"], [25, "Choose favourite game"],
    [35, "Choose weekend activity"], [40, "Extra 15 minutes playtime"], [45, "Choose special snack"],
    [60, "One-on-one outing with parent"], [70, "Choose family movie"], [120, "Special family outing"],
    [180, "Choose new toy or book"], [250, "Special surprise gift"]];
  rewards.forEach(([cost, name], i) =>
    d.rewards.push({ id: `reward-${i + 1}`, name, cost, description: "", available: true }));

  [["Monday", "Responsibility"], ["Tuesday", "Learning"], ["Wednesday", "Helping"],
   ["Thursday", "Respect and kindness"], ["Friday", "Homework"], ["Saturday", "Teamwork"],
   ["Sunday", "Family bonding and weekly review"]]
    .forEach(([day, theme]) => d.weeklySchedules.push({ id: `day-${day.toLowerCase()}`, day, theme }));

  [[1, "Responsibility"], [2, "Learning"], [3, "Kindness"], [4, "Teamwork"]]
    .forEach(([week, theme]) => d.monthlyChallenges.push({ id: `week-${week}`, week, theme }));

  [["Morning Champion", "🌅"], ["Homework Hero", "📚"], ["Helping Hands", "🤝"],
   ["Kindness Star", "💖"], ["Best Sibling", "👦"], ["Little Leader", "👑"]]
    .forEach(([name, icon], i) => d.badges.push({ id: `badge-${i + 1}`, name, icon }));

  d.familyStarBank.push({ id: "bank", name: "Family Treasure Bank", goal: 200, goalName: "Special family outing" });
  seedChallenges(d);
  d.parentSettings.push({ id: "settings", appName: "I Siblings – Stars & Rewards", starterKidsRemoved: true, createdOn: new Date().toISOString() });
  return d;
}

// Practice family for the "Run safety tests" button only (never saved, never shown).
function makePracticeData() {
  const d = makeStarterData();
  // Family
  d.children.push(
    { id: "laksshan", name: "Laksshan", age: 9, kind: "child", avatar: "🚀", colour: "#16357a", theme: "space" },
    { id: "rihan",    name: "Rihan",    age: 7, kind: "child", avatar: "🦸", colour: "#334155", theme: "hero" },
    { id: "viyouhan", name: "Viyouhan", age: "4 months", kind: "baby", avatar: "🌙", colour: "#cfe6fb", theme: "sky" }
  );
  // Who can log in (PINs are set on first use, Stage 4)
  d.users.push(
    { id: "u-laksshan", name: "Laksshan", role: "child",  childId: "laksshan" },
    { id: "u-rihan",    name: "Rihan",    role: "child",  childId: "rihan" }
  );

  const dailyTasks = {
    laksshan: [["Make bed", 2], ["Brush and get ready", 2], ["Pack school bag", 2], ["Complete homework", 4],
               ["Read 20 minutes", 3], ["Practise handwriting", 2], ["Organise books and toys", 2],
               ["Help parents", 3], ["Speak respectfully", 3], ["Help Rihan", 3], ["Brush before bed", 1]],
    rihan:    [["Make bed", 2], ["Brush teeth", 1], ["Get ready for school", 2], ["Complete homework", 3],
               ["Read 15 minutes", 2], ["Pack school bag", 2], ["Arrange toys", 2],
               ["Put clothes in laundry basket", 1], ["Share with brother", 3], ["Help parents", 3], ["Brush before bed", 1]],
  };
  for (const childId in dailyTasks) {
    dailyTasks[childId].forEach(([name, stars], i) => {
      const id = `task-${childId}-${i + 1}`;
      d.activities.push({ id, name, stars, type: "daily", active: true });
      d.assignedActivities.push({ id: `assign-${childId}-${i + 1}`, childId, activityId: id, repeat: "daily" });
    });
  }

  for (const a of d.activities.filter(a => a.type === "good_deed"))
    for (const childId of ["laksshan", "rihan"])
      d.assignedActivities.push({ id: `assign-${childId}-${a.id}`, childId, activityId: a.id, repeat: "any time" });
  return d;
}

// Stage 10: starter Brother Bond challenges
function seedChallenges(d) {
  [["Help each other", "🤝"], ["Share toys", "🧸"], ["Play peacefully together", "🕊️"], ["Support each other", "💪"]]
    .forEach(([name, icon], i) => d.teamChallenges.push({ id: `bond-${i + 1}`, name, icon, goal: 5, stars: 5, status: "active" }));
  d.parentSettings[0] && (d.parentSettings[0].bondSeeded = true);
}

// ---------- 3. Checking a row before it is saved ----------
function checkRow(d, table, row) {
  const s = SCHEMA[table];
  if (!s) return `There is no list called "${table}".`;
  for (const f of s.required)
    if (row[f] === undefined || row[f] === null || row[f] === "") return `"${f}" is missing.`;
  for (const f in s.links || {})
    if (row[f] != null && !d[s.links[f]].some(r => r.id === row[f]))
      return `"${f}" points to "${row[f]}", which does not exist.`;
  if (d[table].some(r => r.id === row.id)) return `A row with id "${row.id}" already exists.`;
  for (const group of s.unique || []) {
    if (group.some(f => row[f] == null)) continue;
    // A task sent back with "Not yet" doesn't count, so he can try again.
    if (d[table].some(r => r.status !== "returned" && group.every(f => r[f] === row[f])))
      return `Duplicate blocked: ${group.join(" + ")} already used.`;
  }
  if (table === "activities" && !(Number.isInteger(row.stars) && row.stars > 0))
    return "Star value must be a whole number above 0.";
  if (table === "rewards" && !(Number.isInteger(row.cost) && row.cost > 0))
    return "Reward cost must be a whole number above 0.";
  if (table === "starTransactions") {
    if (!Number.isInteger(row.amount) || row.amount === 0) return "Star amount must be a whole number, not 0.";
    // No automatic deductions: stars only go down for an approved reward or a parent correction.
    if (row.kind === "correction" && !String(row.note || "").trim()) return "Please write a reason for the change.";
    if (row.amount < 0 && !["reward", "correction", "bank"].includes(row.kind))
      return "Stars can only be taken away for a reward or a parent correction.";
    if (row.kind === "reward") {
      const req = d.rewardRequests.find(x => x.id === row.rewardRequestId);
      if (!req) return "A reward must point to a reward request.";
      if (req.status !== "approved") return "Stars are only spent after Amma approves.";
      if (req.childId !== row.childId) return "Only the child who asked can pay.";
      if (row.amount !== -req.cost) return "The stars must match the reward's price.";
    }
    if (row.amount < 0 && DB.balance(d, row.childId) + row.amount < 0) return "Not enough stars.";
    if (row.kind === "task") {
      const sub = d.taskSubmissions.find(x => x.id === row.submissionId);
      if (!sub) return "A task star must point to a task submission.";
      if (sub.status !== "approved") return "Stars are only given after the parent approves.";
      if (sub.childId !== row.childId) return "The star must go to the child who did the task.";
      const act = d.activities.find(a => a.id === sub.activityId);
      if (row.amount !== act.stars) return "The stars must match the task's star value.";
    }
  }
  return null; // all good
}

// ---------- 4. Load, save, add ----------
// The phone's big storage (IndexedDB), with simple get and set.
const Store = {
  ok: false, queue: Promise.resolve(), lastError: null, _db: null,
  open() {
    return this._db || (this._db = new Promise((res, rej) => {
      const r = indexedDB.open("i-siblings", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
  },
  async get(key) {
    const db = await this.open();
    return new Promise((res, rej) => { const q = db.transaction("kv").objectStore("kv").get(key); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  },
  async set(key, value) {
    const db = await this.open();
    return new Promise((res, rej) => { const tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").put(value, key); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
  },
};

// Stage 15: each child's theme. bg = his page header, ink = text on it,
// circle = his picture circle, accent = edge colour on his cards.
const THEMES = {
  space: { name: "Space Explorer", icon: "🚀", bg: "linear-gradient(135deg,#0b1a3a 0%,#16357a 70%,#1d4ed8 100%)", ink: "#ffffff", circle: "#16357a", accent: "#38bdf8" },
  hero:  { name: "Super Hero",     icon: "🦸", bg: "linear-gradient(135deg,#1e293b 0%,#334155 60%,#7f1d1d 100%)", ink: "#ffffff", circle: "#334155", accent: "#ef4444" },
  sky:   { name: "Soft Sky",       icon: "🌙", bg: "linear-gradient(135deg,#e0f2fe 0%,#bfdbfe 100%)", ink: "#1e3a5f", circle: "#cfe6fb", accent: "#7fb8e6" },
};
const FIRST_THEMES = { laksshan: "space", rihan: "hero", viyouhan: "sky" };   // Amma's choice, Dec 2026

const DB = {
  // Brings data saved by an older version up to date: adds any new lists.
  upgrade(d) {
    for (const t in SCHEMA) if (!d[t]) d[t] = [];
    const st = d.parentSettings[0];
    if (st && !st.bondSeeded && !d.teamChallenges.length) { seedChallenges(d); }
    if (st) st.bondSeeded = true;
    // Stage 15: give each child his theme once. Photos, stars and names are not touched.
    if (st && !st.themesSet) {
      for (const c of d.children) { const t = THEMES[FIRST_THEMES[c.id]]; if (t) { c.theme = FIRST_THEMES[c.id]; c.avatar = t.icon; c.colour = t.circle; } }
      st.themesSet = true;
    }
    // I Siblings: take away the starting children (copied from Amma's app) once,
    // but only if they have no stars or history yet.
    if (st && !st.starterKidsRemoved) {
      const used = id => ["taskSubmissions", "starTransactions", "rewardRequests", "childAchievements", "bondEntries", "teamContributions"]
        .some(t => d[t].some(x => x.childId === id || x.by === id));
      for (const id of ["laksshan", "rihan", "viyouhan"]) {
        if (!d.children.some(c => c.id === id) || used(id)) continue;
        d.children = d.children.filter(c => c.id !== id);
        d.users = d.users.filter(u => u.childId !== id);
        d.assignedActivities = d.assignedActivities.filter(a => a.childId !== id);
        d.activities = d.activities.filter(a => !a.id.startsWith(`task-${id}-`) || d.assignedActivities.some(x => x.activityId === a.id));
      }
      st.starterKidsRemoved = true;
    }
    const bank = d.familyStarBank[0]; if (bank && !bank.goalName) bank.goalName = "Special family outing";
    return d;
  },
  // Old way (Stages 3 to 10): the browser's small "localStorage", about 5 MB.
  load() {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return makeStarterData();
    return this.upgrade(JSON.parse(raw));
  },
  // Stage 11: the data now lives in IndexedDB, the browser's big storage, so years of stars fit.
  // The first time, it moves the data across from localStorage.
  async loadAsync() {
    try {
      const raw = await Store.get("db");
      if (raw) { Store.ok = true; Backup.autoSnapshot(raw).catch(() => {}); return this.upgrade(JSON.parse(raw)); }
      const d = this.load();                       // older data, or a fresh start
      await Store.set("db", JSON.stringify(d));
      if ((await Store.get("db")) && localStorage.getItem(DB_KEY)) {
        localStorage.setItem(DB_KEY + "-moved", "yes");
        localStorage.removeItem(DB_KEY);           // moved safely, free the small storage
      }
      Store.ok = true;
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      return d;
    } catch (e) {
      Store.ok = false;                            // IndexedDB not available: keep using localStorage
      return this.load();
    }
  },
  save(d) {
    if (d.notifications.length > 100) d.notifications = d.notifications.slice(-100);   // keep only the latest 100
    const json = JSON.stringify(d);
    if (Store.ok) Store.queue = Store.queue.then(() => Store.set("db", json)).catch(e => { Store.lastError = String(e); });
    else localStorage.setItem(DB_KEY, json);
  },
  // Adds a row if it passes every rule. Returns { ok, error, row }.
  add(d, table, row) {
    row = { ...row };
    if (!row.id) row.id = `${table}-${d.nextId++}`;
    const error = checkRow(d, table, row);
    if (error) return { ok: false, error };
    d[table].push(row);
    return { ok: true, row };
  },
  // A child's balance is always worked out from their star history, never typed in.
  balance(d, childId) {
    return d.starTransactions.filter(t => t.childId === childId).reduce((sum, t) => sum + t.amount, 0);
  },
  tasksFor(d, childId) {
    return d.assignedActivities.filter(a => a.childId === childId)
      .map(a => d.activities.find(x => x.id === a.activityId))
      .filter(a => a && a.active !== false);
  },
  starter: makeStarterData,
  practice: makePracticeData,
  schema: SCHEMA,
};

// =============================================================
//  Stage 4: PINs and locks
//  PINs are never saved as they are. They are scrambled ("hashed")
//  with a random "salt" first, so nobody can read them back.
// =============================================================
const MAX_TRIES = 5;             // wrong PINs before the app waits
const WAIT_MS = 60 * 1000;       // how long it waits (1 minute)
const IDLE_MS = 5 * 60 * 1000;   // auto-lock after 5 minutes of no use

const Auth = {
  hex: buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join(""),
  newSalt() { return this.hex(crypto.getRandomValues(new Uint8Array(16))); },
  async hash(secret, salt) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256);
    return this.hex(bits);
  },
  // Returns an error message, or null if the PIN is OK to use.
  pinProblem(pin, length) {
    if (!new RegExp(`^\\d{${length}}$`).test(pin)) return `The PIN must be exactly ${length} numbers.`;
    if (/^(\d)\1+$/.test(pin)) return "Too easy to guess: all the numbers are the same.";
    if ("01234567890".includes(pin) || "09876543210".includes(pin)) return "Too easy to guess: the numbers are in a row.";
    return null;
  },
  // Stage 13: every new PIN is 4 numbers. Only Amma uses a PIN now; the boys tap their name.
  NEW_PIN_LENGTH: 4,
  // How many numbers the SAVED PIN has. An Amma PIN saved before Stage 13 has 6.
  pinLength: user => user.pinLen || (user.role === "parent" && user.pinHash ? 6 : 4),
  // True when Amma still has an old 6-number PIN and should choose a new 4-number one.
  needsNewPin(user) { return !!user && user.role === "parent" && !!user.pinHash && this.pinLength(user) !== this.NEW_PIN_LENGTH; },
  async setPin(d, userId, pin) {
    const u = d.users.find(x => x.id === userId);
    const problem = this.pinProblem(pin, this.NEW_PIN_LENGTH);
    if (problem) return problem;
    u.pinLen = this.NEW_PIN_LENGTH;
    u.pinSalt = this.newSalt();
    u.pinHash = await this.hash(pin, u.pinSalt);
    delete u.pin;
    u.failedTries = 0; u.waitUntil = 0;
    return null;
  },
  // Checks a PIN. Returns { ok } or { ok:false, error, waitMs }.
  async checkPin(d, userId, pin, now = Date.now()) {
    const u = d.users.find(x => x.id === userId);
    if (!u || !u.pinHash) return { ok: false, error: "No PIN set." };
    if (u.waitUntil && now < u.waitUntil) return { ok: false, error: "Too many tries. Please wait.", waitMs: u.waitUntil - now };
    if (await this.hash(pin, u.pinSalt) === u.pinHash) { u.failedTries = 0; u.waitUntil = 0; return { ok: true }; }
    u.failedTries = (u.failedTries || 0) + 1;
    if (u.failedTries >= MAX_TRIES) { u.failedTries = 0; u.waitUntil = now + WAIT_MS; return { ok: false, error: "Too many tries. Please wait 1 minute.", waitMs: WAIT_MS }; }
    return { ok: false, error: `Wrong PIN. ${MAX_TRIES - u.failedTries} tries left.` };
  },
  newRecoveryCode() {
    const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";   // no 0/O or 1/I/L, to avoid mix-ups
    const r = crypto.getRandomValues(new Uint8Array(8));
    const s = [...r].map(n => abc[n % abc.length]).join("");
    return s.slice(0, 4) + "-" + s.slice(4);
  },
  cleanCode: c => c.toUpperCase().replace(/[^A-Z0-9]/g, ""),
  async setRecovery(d, code) {
    const st = d.parentSettings[0];
    st.recoverySalt = this.newSalt();
    st.recoveryHash = await this.hash(this.cleanCode(code), st.recoverySalt);
  },
  async checkRecovery(d, code) {
    const st = d.parentSettings[0];
    return !!st.recoveryHash && (await this.hash(this.cleanCode(code), st.recoverySalt)) === st.recoveryHash;
  },
  // Which pages each person may open. The parent may open everything.
  canOpen(user, page, childId) {
    if (!user) return page === "who";
    if (user.role === "parent") return true;
    return page === "child" && childId === user.childId;
  },
};

// Who is using the app right now. Kept only until the app is closed.
const Session = {
  KEY: "i-siblings-session",
  get() {
    const s = JSON.parse(sessionStorage.getItem(this.KEY) || "null");
    if (s && Date.now() - s.lastActive > IDLE_MS) { this.end(); return null; }
    return s;
  },
  start(userId) { sessionStorage.setItem(this.KEY, JSON.stringify({ userId, lastActive: Date.now() })); },
  touch() { const s = this.get(); if (s) { s.lastActive = Date.now(); sessionStorage.setItem(this.KEY, JSON.stringify(s)); } },
  end() { sessionStorage.removeItem(this.KEY); },
};

// =============================================================
//  Stage 6: tasks and approvals
//  Child taps "I did it!"  ->  submission is "pending"
//  Amma approves           ->  "approved" + one star transaction
//  Amma says "Not yet"     ->  "returned", no stars taken, he can try again
// =============================================================
const today = (t = new Date()) =>
  `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;

const Flow = {
  // Today's submission for this child and task (ignores ones sent back).
  todayFor(d, childId, activityId, date = today()) {
    return d.taskSubmissions.find(s => s.childId === childId && s.activityId === activityId && s.date === date && s.status !== "returned");
  },
  // Stage 11: a missed task can be marked for up to 7 days back (today and the 6 days before).
  BACK_DAYS: 7,
  dateAllowed(date) { return date <= today() && date > addDays(today(), -this.BACK_DAYS); },
  submit(d, childId, activityId, date = today()) {
    if (!this.dateAllowed(date)) return { ok: false, error: "Tasks can only be marked for the last 7 days." };
    if (!d.assignedActivities.some(a => a.childId === childId && a.activityId === activityId))
      return { ok: false, error: "That task isn't on this child's list." };
    const res = DB.add(d, "taskSubmissions", { childId, activityId, date, status: "pending", createdAt: new Date().toISOString() });
    if (res.ok) {
      const c = d.children.find(x => x.id === childId), a = d.activities.find(x => x.id === activityId);
      DB.add(d, "notifications", { text: `${c.name}: ${a.name}`, createdAt: new Date().toISOString(), submissionId: res.row.id });
    }
    return res;
  },
  pending: d => d.taskSubmissions.filter(s => s.status === "pending"),
  approve(d, submissionId) {
    const sub = d.taskSubmissions.find(s => s.id === submissionId);
    if (!sub) return { ok: false, error: "Not found." };
    if (sub.status !== "pending") return { ok: false, error: "This one was already dealt with." };
    const act = d.activities.find(a => a.id === sub.activityId);
    sub.status = "approved"; sub.approvedAt = new Date().toISOString();
    const res = DB.add(d, "starTransactions", { childId: sub.childId, amount: act.stars, kind: "task", submissionId: sub.id,
      note: act.name, createdAt: sub.approvedAt });
    if (!res.ok) { sub.status = "pending"; delete sub.approvedAt; }   // undo if the stars were refused
    return res;
  },
  returnIt(d, submissionId) {
    const sub = d.taskSubmissions.find(s => s.id === submissionId);
    if (!sub || sub.status !== "pending") return { ok: false, error: "This one was already dealt with." };
    sub.status = "returned"; sub.returnedAt = new Date().toISOString();
    return { ok: true };
  },
  // Amma gives a good deed directly, without the child asking.
  give(d, childId, activityId, date = today()) {
    const existing = this.todayFor(d, childId, activityId, date);
    if (existing && existing.status === "approved") return { ok: false, error: "Already given today." };
    const sub = existing || this.submit(d, childId, activityId, date).row;
    if (!sub) return { ok: false, error: "Could not record it." };
    sub.byParent = !existing;
    return this.approve(d, sub.id);
  },
  // ---- Editing tasks (parent only) ----
  checkTask(name, stars) {
    if (!String(name || "").trim()) return "Please type a task name.";
    if (!(Number.isInteger(stars) && stars > 0 && stars <= 100)) return "Stars must be a whole number from 1 to 100.";
    return null;
  },
  addTask(d, { name, stars, type, childIds }) {
    const problem = this.checkTask(name, stars); if (problem) return { ok: false, error: problem };
    const res = DB.add(d, "activities", { name: name.trim(), stars, type, active: true });
    if (!res.ok) return res;
    for (const childId of childIds)
      DB.add(d, "assignedActivities", { childId, activityId: res.row.id, repeat: type === "daily" ? "daily" : "any time" });
    return res;
  },
  editTask(d, activityId, { name, stars, active }) {
    const a = d.activities.find(x => x.id === activityId);
    const problem = this.checkTask(name, stars); if (problem) return { ok: false, error: problem };
    a.name = name.trim(); a.stars = stars; a.active = active;   // past stars stay as they were earned
    return { ok: true, row: a };
  },
};

// =============================================================
//  Stage 7: star history, totals, corrections and starting fresh
// =============================================================
// ---------- Stage 17: each child's profile (name, birthday, age) ----------
const Profile = {
  // Age worked out from the birthday, so it goes up by itself every year.
  // Under 1 year it says months. Without a birthday it shows the age Amma typed before.
  ageText(c, on = new Date()) {
    if (c.birthday) {
      const b = new Date(c.birthday + "T00:00:00");
      let months = (on.getFullYear() - b.getFullYear()) * 12 + (on.getMonth() - b.getMonth());
      if (on.getDate() < b.getDate()) months--;
      if (months < 0) return "";
      if (months < 12) return months === 1 ? "1 month" : `${months} months`;
      const y = Math.floor(months / 12);
      return y === 1 ? "1 year" : `${y} years`;
    }
    if (typeof c.age === "number") return c.age === 1 ? "1 year" : `${c.age} years`;
    return c.age ? String(c.age) : "";
  },
  isBirthday(c, on = new Date()) {
    if (!c.birthday) return false;
    const [, m, dd] = c.birthday.split("-").map(Number);
    return on.getMonth() + 1 === m && on.getDate() === dd;
  },
  // Checks a name and birthday. Gives back the tidy name, or an error.
  check(d, childId, name, birthday) {
    name = String(name || "").trim().replace(/\s+/g, " ");
    if (!name) return { error: "Please type a name." };
    if (name.length > 20) return { error: "Please keep the name to 20 letters or fewer." };
    if (name.toLowerCase() === "amma") return { error: "That name is kept for Amma." };
    if (d.children.some(x => x.id !== childId && x.name.toLowerCase() === name.toLowerCase()))
      return { error: "Another child already has that name." };
    if (birthday) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(birthday) || isNaN(new Date(birthday + "T00:00:00"))) return { error: "That birthday doesn't look right." };
      if (birthday > today()) return { error: "The birthday can't be in the future." };
      if (birthday < "1990-01-01") return { error: "That birthday is too long ago." };
    }
    return { name };
  },
  // Stage 18: Amma adds another child. He gets his own card, stars and all the good deeds.
  // Daily tasks are added for him in Edit tasks.
  MAX_CHILDREN: 10,
  addChild(d, { name, birthday }) {
    const ck = this.check(d, null, name, birthday); if (ck.error) return { ok: false, error: ck.error };
    if (d.children.filter(c => c.kind === "child").length >= this.MAX_CHILDREN) return { ok: false, error: `You can have up to ${this.MAX_CHILDREN} children.` };
    const LOOKS = [["🦁", "#fff3c4"], ["🐼", "#e5f4e4"], ["🦄", "#ffe3ef"], ["🐬", "#d4f1ff"], ["🦊", "#ffe5d0"], ["🐸", "#d6f5f0"], ["🐨", "#e8dcff"]];
    const [avatar, colour] = LOOKS[d.children.length % LOOKS.length];
    let n = 1; while (d.children.some(c => c.id === `kid-${n}`)) n++;
    const id = `kid-${n}`;
    const row = { id, name: ck.name, kind: "child", avatar, colour, added: true };
    if (birthday) row.birthday = birthday;
    let r = DB.add(d, "children", row); if (!r.ok) return r;
    r = DB.add(d, "users", { id: `u-${id}`, name: ck.name, role: "child", childId: id });
    if (!r.ok) { d.children = d.children.filter(c => c.id !== id); return r; }
    for (const a of d.activities.filter(a => a.type === "good_deed"))
      DB.add(d, "assignedActivities", { childId: id, activityId: a.id, repeat: "any time" });
    return { ok: true, row: d.children.find(c => c.id === id) };
  },
  // Only a child Amma added, and only before he has any stars or tasks done, can be removed.
  // That way no star history is ever lost.
  canRemove(d, childId) {
    const c = d.children.find(x => x.id === childId);
    if (!c || !c.added) return false;
    const used = ["taskSubmissions", "starTransactions", "rewardRequests", "childAchievements", "bondEntries", "teamContributions"]
      .some(t => d[t].some(x => x.childId === childId));
    return !used;
  },
  removeChild(d, childId) {
    if (!this.canRemove(d, childId)) return { ok: false, error: "This child already has stars, so he can't be removed." };
    const c = d.children.find(x => x.id === childId);
    d.children = d.children.filter(x => x.id !== childId);
    d.users = d.users.filter(u => u.childId !== childId);
    d.assignedActivities = d.assignedActivities.filter(a => a.childId !== childId);
    return { ok: true, row: c };
  },
  // Amma saves a new name and/or birthday. Stars, tasks and history stay linked by id, so nothing is lost.
  save(d, childId, { name, birthday }) {
    const c = d.children.find(x => x.id === childId);
    if (!c) return { ok: false, error: "Child not found." };
    const ck = this.check(d, childId, name, birthday); if (ck.error) return { ok: false, error: ck.error };
    name = ck.name;
    c.name = name;
    if (birthday) c.birthday = birthday; else delete c.birthday;
    d.users.filter(u => u.childId === childId).forEach(u => { u.name = name; });   // his login card shows the new name too
    return { ok: true, row: c };
  },
};

const Stars = {
  // Newest first, each entry with the balance just after it.
  history(d, childId) {
    let run = 0;
    return d.starTransactions.filter(t => t.childId === childId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map(t => ({ ...t, after: (run += t.amount) }))
      .reverse();
  },
  // Stars earned (positive entries only) from a date, "YYYY-MM-DD", up to now.
  // The day a star belongs to: a task's stars count on the day the task was done, even if marked late.
  dayOf(d, t) {
    if (t.submissionId) { const s = d.taskSubmissions.find(x => x.id === t.submissionId); if (s) return s.date; }
    return today(new Date(t.createdAt));
  },
  earnedSince(d, childId, fromDate) {
    // Counts stars earned, minus Amma's fixes. Spending on rewards doesn't lower it.
    return d.starTransactions.filter(t => t.childId === childId && (t.amount > 0 || t.kind === "correction") && this.dayOf(d, t) >= fromDate)
      .reduce((n, t) => n + t.amount, 0);
  },
  weekStart(t = new Date()) { const x = new Date(t); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return today(x); }, // Monday
  monthStart(t = new Date()) { return today(new Date(t.getFullYear(), t.getMonth(), 1)); },
  // Amma adds or removes stars. A reason is required, and the balance can't go below 0.
  correct(d, childId, amount, note, correctsId) {
    if (!Number.isInteger(amount) || amount === 0) return { ok: false, error: "Type a whole number of stars, like 3 or -2." };
    if (DB.balance(d, childId) + amount < 0) return { ok: false, error: `That would take the balance below 0 (it is ${DB.balance(d, childId)}).` };
    return DB.add(d, "starTransactions", { childId, amount, kind: "correction", note: String(note || "").trim(), correctsId,
      by: "parent", createdAt: new Date().toISOString() });
  },
  // Undo = a new entry that cancels the old one. The old one stays, so the history is honest.
  undo(d, txId, note) {
    const t = d.starTransactions.find(x => x.id === txId);
    if (!t) return { ok: false, error: "Not found." };
    if (t.kind === "correction" && t.correctsId) return { ok: false, error: "This entry is already an undo." };
    if (t.kind === "bank") return { ok: false, error: "Treasure Bank deposits can't be undone here." };
    if (d.starTransactions.some(x => x.correctsId === txId)) return { ok: false, error: "Already undone." };
    const res = this.correct(d, t.childId, -t.amount, note || `Undo: ${t.note || t.kind}`, txId);
    // An undone task goes back, so he can do it again.
    const sub = res.ok && t.submissionId && d.taskSubmissions.find(s => s.id === t.submissionId);
    if (sub) { sub.status = "returned"; sub.undone = true; }
    const req = res.ok && t.rewardRequestId && d.rewardRequests.find(r => r.id === t.rewardRequestId);
    if (req) { req.status = "refunded"; }
    return res;
  },
  // Start fresh: clears stars and their history. Tasks, rewards, PINs and looks stay.
  resetAll(d) {
    for (const t of ["taskSubmissions", "starTransactions", "rewardRequests", "childAchievements", "teamContributions", "bondEntries", "notifications"]) d[t] = [];
    d.teamChallenges.forEach(c => { c.status = "active"; });
    d.children.forEach(c => { c.seenTx = 0; });
    if (d.parentSettings[0]) d.parentSettings[0].countFrom = today();
  },
};

// =============================================================
//  Stage 8: the reward shop
//  Child taps "I want this!"  ->  request is "pending" (no stars taken)
//  Amma approves              ->  "approved" + stars taken off once
//  Amma says "Not now"        ->  "declined", nothing taken
// =============================================================
const Shop = {
  pending: d => d.rewardRequests.filter(r => r.status === "pending"),
  // Stars he can still ask with: balance minus rewards already waiting for Amma.
  spendable(d, childId) {
    return DB.balance(d, childId) - d.rewardRequests.filter(r => r.childId === childId && r.status === "pending").reduce((n, r) => n + r.cost, 0);
  },
  waitingFor: (d, childId, rewardId) => d.rewardRequests.find(r => r.childId === childId && r.rewardId === rewardId && r.status === "pending"),
  request(d, childId, rewardId) {
    const rw = d.rewards.find(r => r.id === rewardId);
    if (!rw || !rw.available) return { ok: false, error: "This reward isn't available right now." };
    if (this.waitingFor(d, childId, rewardId)) return { ok: false, error: "Already waiting for Amma's OK." };
    if (this.spendable(d, childId) < rw.cost) return { ok: false, error: "Not enough stars yet." };
    const res = DB.add(d, "rewardRequests", { childId, rewardId, cost: rw.cost, status: "pending", createdAt: new Date().toISOString() });
    if (res.ok) {
      const c = d.children.find(x => x.id === childId);
      DB.add(d, "notifications", { text: `${c.name} wants: ${rw.name}`, createdAt: new Date().toISOString(), rewardRequestId: res.row.id });
    }
    return res;
  },
  approve(d, requestId) {
    const req = d.rewardRequests.find(r => r.id === requestId);
    if (!req) return { ok: false, error: "Not found." };
    if (req.status !== "pending") return { ok: false, error: "This one was already dealt with." };
    const rw = d.rewards.find(r => r.id === req.rewardId);
    req.status = "approved"; req.approvedAt = new Date().toISOString();
    const res = DB.add(d, "starTransactions", { childId: req.childId, amount: -req.cost, kind: "reward", rewardRequestId: req.id,
      note: rw.name, createdAt: req.approvedAt });
    if (!res.ok) { req.status = "pending"; delete req.approvedAt; }
    return res;
  },
  decline(d, requestId) {
    const req = d.rewardRequests.find(r => r.id === requestId);
    if (!req || req.status !== "pending") return { ok: false, error: "This one was already dealt with." };
    req.status = "declined"; req.declinedAt = new Date().toISOString();
    return { ok: true };
  },
  // ---- Editing rewards (parent only) ----
  checkReward(name, cost) {
    if (!String(name || "").trim()) return "Please type a reward name.";
    if (!(Number.isInteger(cost) && cost > 0 && cost <= 10000)) return "The price must be a whole number from 1 to 10000.";
    return null;
  },
  addReward(d, { name, cost, description }) {
    const problem = this.checkReward(name, cost); if (problem) return { ok: false, error: problem };
    return DB.add(d, "rewards", { name: name.trim(), cost, description: String(description || "").trim(), available: true });
  },
  editReward(d, rewardId, { name, cost, description, available }) {
    const r = d.rewards.find(x => x.id === rewardId);
    const problem = this.checkReward(name, cost); if (problem) return { ok: false, error: problem };
    Object.assign(r, { name: name.trim(), cost, description: String(description || "").trim(), available });
    return { ok: true, row: r };   // requests already waiting keep the price they were asked at
  },
};

// =============================================================
//  Stage 9: planner (themes and task days) and reports
//  Days are numbered Monday = 0 ... Sunday = 6.
// =============================================================
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const parseDay = s => { const [y, m, dd] = s.split("-").map(Number); return new Date(y, m - 1, dd); };
const addDays = (s, n) => { const x = parseDay(s); x.setDate(x.getDate() + n); return today(x); };

const Plan = {
  dayIndex: s => (parseDay(s).getDay() + 6) % 7,
  isOn: (a, dateStr) => !a.days || a.days.includes(Plan.dayIndex(dateStr)),
  // A child's daily tasks that are switched on for that date.
  tasksOn(d, childId, dateStr = today()) {
    return DB.tasksFor(d, childId).filter(a => a.type === "daily" && this.isOn(a, dateStr));
  },
  setDays(d, activityId, days) {
    const clean = [...new Set(days)].filter(n => Number.isInteger(n) && n >= 0 && n <= 6).sort();
    if (!clean.length) return { ok: false, error: "Pick at least one day." };
    const a = d.activities.find(x => x.id === activityId);
    if (clean.length === 7) delete a.days; else a.days = clean;
    return { ok: true, row: a };
  },
  daysLabel(a) {
    if (!a.days) return "Every day";
    const k = a.days.join(",");
    if (k === "0,1,2,3,4") return "School days";
    if (k === "5,6") return "Weekends";
    return a.days.map(i => DAY_NAMES[i].slice(0, 3)).join(", ");
  },
  setThemes(d, dayThemes, weekThemes) {
    if ([...dayThemes, ...weekThemes].some(t => !String(t || "").trim())) return { ok: false, error: "Every theme needs a name." };
    d.weeklySchedules.forEach(w => { w.theme = String(dayThemes[DAY_NAMES.indexOf(w.day)]).trim(); });
    d.monthlyChallenges.forEach(m => { m.theme = String(weekThemes[m.week - 1]).trim(); });
    return { ok: true };
  },
};

const Report = {
  range(kind, now = new Date()) {
    const t = today(now), wk = Stars.weekStart(now), mo = Stars.monthStart(now);
    if (kind === "lastWeek") return { from: addDays(wk, -7), to: addDays(wk, -1), label: "Last week" };
    if (kind === "thisMonth") return { from: mo, to: t, label: "This month" };
    if (kind === "lastMonth") { const s = Stars.monthStart(new Date(now.getFullYear(), now.getMonth() - 1, 1)); return { from: s, to: addDays(mo, -1), label: "Last month" }; }
    return { from: wk, to: addDays(wk, 6), label: "This week" };
  },
  dates(from, to) { const out = []; for (let x = from; x <= to; x = addDays(x, 1)) out.push(x); return out; },
  forChild(d, childId, from, to) {
    const inRange = s => s >= from && s <= to;
    const tx = d.starTransactions.filter(t => t.childId === childId && inRange(Stars.dayOf(d, t)));
    const perDay = {};
    for (const day of this.dates(from, to)) perDay[day] = 0;
    for (const t of tx) if (t.amount > 0 || t.kind === "correction") perDay[Stars.dayOf(d, t)] += t.amount;
    const earned = Object.values(perDay).reduce((a, b) => a + b, 0);
    const spent = -tx.filter(t => t.kind === "reward").reduce((n, t) => n + t.amount, 0);
    const subs = d.taskSubmissions.filter(s => s.childId === childId && s.status === "approved" && inRange(s.date));
    const typeOf = s => (d.activities.find(a => a.id === s.activityId) || {}).type;
    const tasksDone = subs.filter(s => typeOf(s) === "daily").length;
    const deeds = subs.filter(s => typeOf(s) === "good_deed").length;
    // Tasks possible are counted from the day the app started (or the last Start fresh), up to today.
    const st = d.parentSettings[0] || {};
    const started = st.countFrom || (st.createdOn ? today(new Date(st.createdOn)) : from);
    const first = from > started ? from : started;
    const last = to < today() ? to : today();
    const possible = first > last ? 0 : this.dates(first, last).reduce((n, day) => n + Plan.tasksOn(d, childId, day).length, 0);
    const best = Object.entries(perDay).sort((a, b) => b[1] - a[1])[0];
    return { earned, spent, tasksDone, possible, pct: possible ? Math.round(tasksDone / possible * 100) : 0, deeds, perDay,
             bestDay: best && best[1] > 0 ? best[0] : null };
  },
};

// =============================================================
//  Stage 10: Mystery Star Box, Brother Bond Challenge,
//  Family Treasure Bank and weekly badges
// =============================================================
const Mystery = {
  // Amma packs a box with a surprise number of stars (1 to 5). The stars count straight away;
  // the boy gets to unwrap the box on his page.
  pack(d, childId, reason, min = 1, max = 5) {
    if (!String(reason || "").trim()) return { ok: false, error: "Write what the good deed was." };
    const n = min + Math.floor(Math.random() * (max - min + 1));
    return DB.add(d, "starTransactions", { childId, amount: n, kind: "mystery", note: String(reason).trim(), opened: false, createdAt: new Date().toISOString() });
  },
  unopened: (d, childId) => d.starTransactions.filter(t => t.childId === childId && t.kind === "mystery" && !t.opened),
  open(d, txId) { const t = d.starTransactions.find(x => x.id === txId); if (t) t.opened = true; return t; },
};

const Bond = {
  active: d => d.teamChallenges.filter(c => c.status === "active"),
  progress: (d, challengeId) => d.bondEntries.filter(e => e.challengeId === challengeId && e.status === "approved").length,
  waiting: (d, challengeId) => d.bondEntries.find(e => e.challengeId === challengeId && e.status === "pending"),
  pending: d => d.bondEntries.filter(e => e.status === "pending"),
  // Either boy taps "We did it together!"
  log(d, challengeId, childId) {
    const ch = d.teamChallenges.find(c => c.id === challengeId);
    if (!ch || ch.status !== "active") return { ok: false, error: "This challenge isn't running." };
    if (this.waiting(d, challengeId)) return { ok: false, error: "Already waiting for Amma's OK." };
    return DB.add(d, "bondEntries", { challengeId, childId, status: "pending", createdAt: new Date().toISOString() });
  },
  // Amma approves one step. When the bar is full, both boys get the bonus once.
  approve(d, entryId) {
    const e = d.bondEntries.find(x => x.id === entryId);
    if (!e || e.status !== "pending") return { ok: false, error: "This one was already dealt with." };
    const ch = d.teamChallenges.find(c => c.id === e.challengeId);
    e.status = "approved"; e.approvedAt = new Date().toISOString();
    let finished = false;
    if (ch.status === "active" && this.progress(d, ch.id) >= ch.goal) {
      ch.status = "done"; ch.doneAt = e.approvedAt; finished = true;
      for (const c of d.children.filter(c => c.kind === "child"))
        DB.add(d, "starTransactions", { childId: c.id, amount: ch.stars, kind: "bond", teamChallengeId: ch.id, bondKey: `${ch.id}:${c.id}:${ch.round || 1}`,
          note: `Brother Bond: ${ch.name}`, createdAt: e.approvedAt });
    }
    return { ok: true, finished, challenge: ch };
  },
  returnIt(d, entryId) {
    const e = d.bondEntries.find(x => x.id === entryId);
    if (!e || e.status !== "pending") return { ok: false, error: "This one was already dealt with." };
    e.status = "returned"; return { ok: true };
  },
  // Amma's tools
  check(name, goal, stars) {
    if (!String(name || "").trim()) return "Please type a challenge name.";
    if (!(Number.isInteger(goal) && goal >= 1 && goal <= 50)) return "Times must be a whole number from 1 to 50.";
    if (!(Number.isInteger(stars) && stars >= 1 && stars <= 100)) return "Stars must be a whole number from 1 to 100.";
    return null;
  },
  add(d, { name, goal, stars }) {
    const problem = this.check(name, goal, stars); if (problem) return { ok: false, error: problem };
    return DB.add(d, "teamChallenges", { name: name.trim(), icon: "🌟", goal, stars, status: "active" });
  },
  // Start a finished challenge again (a new round). Old progress stays in the history.
  restart(d, challengeId) {
    const ch = d.teamChallenges.find(c => c.id === challengeId);
    d.bondEntries.filter(e => e.challengeId === challengeId && e.status === "approved").forEach(e => { e.status = "archived"; });
    ch.round = (ch.round || 1) + 1; ch.status = "active";
    return { ok: true };
  },
  stop(d, challengeId) { const ch = d.teamChallenges.find(c => c.id === challengeId); ch.status = "stopped"; return { ok: true }; },
};

const Bank = {
  info: d => d.familyStarBank[0],
  total: d => d.teamContributions.reduce((n, c) => n + c.amount, 0),
  // A boy puts some of his own stars in.
  deposit(d, childId, amount) {
    if (!Number.isInteger(amount) || amount <= 0) return { ok: false, error: "Choose how many stars." };
    if (Shop.spendable(d, childId) < amount) return { ok: false, error: "Not enough stars." };
    const now = new Date().toISOString();
    const c = DB.add(d, "teamContributions", { by: childId, childId, amount, createdAt: now });
    if (!c.ok) return c;
    const t = DB.add(d, "starTransactions", { childId, amount: -amount, kind: "bank", contributionId: c.row.id, note: "Put in the Family Treasure Bank", createdAt: now });
    if (!t.ok) d.teamContributions = d.teamContributions.filter(x => x !== c.row);
    return t.ok ? c : t;
  },
  // Amma adds stars, for herself or for Viyouhan's happy moments.
  parentAdd(d, by, amount, note) {
    if (!Number.isInteger(amount) || amount <= 0 || amount > 100) return { ok: false, error: "Stars must be a whole number from 1 to 100." };
    if (by === "viyouhan" && !String(note || "").trim()) return { ok: false, error: "Write the happy moment." };
    return DB.add(d, "teamContributions", { by, childId: by === "viyouhan" ? "viyouhan" : undefined, amount, note: String(note || "").trim(), createdAt: new Date().toISOString() });
  },
  // When the jar reaches the goal, Amma celebrates and the jar starts again.
  spend(d) {
    const b = this.info(d);
    if (this.total(d) < b.goal) return { ok: false, error: "The jar isn't full yet." };
    return DB.add(d, "teamContributions", { by: "spend", amount: -b.goal, note: b.goalName, createdAt: new Date().toISOString() });
  },
  setGoal(d, goalName, goal) {
    if (!String(goalName || "").trim()) return { ok: false, error: "Type what the family is saving for." };
    if (!(Number.isInteger(goal) && goal >= 10 && goal <= 5000)) return { ok: false, error: "The goal must be a whole number from 10 to 5000." };
    Object.assign(this.info(d), { goalName: goalName.trim(), goal });
    return { ok: true };
  },
};

const Badges = {
  weekKey: (t = new Date()) => Stars.weekStart(t),     // a badge is "for the week starting Monday ..."
  give(d, childId, badgeId, week = this.weekKey()) {
    return DB.add(d, "childAchievements", { childId, badgeId, week, createdAt: new Date().toISOString() });
  },
  thisWeek: (d, childId) => d.childAchievements.filter(a => a.childId === childId && a.week === Badges.weekKey()),
  count: (d, childId, badgeId) => d.childAchievements.filter(a => a.childId === childId && a.badgeId === badgeId).length,
};

// =============================================================
//  Stage 12: backups
//  A backup is one file with everything in it. Keep it in Google Drive
//  or send it to yourself on WhatsApp. To restore, choose that file.
// =============================================================
const APP_ID = "han-brothers-stars";
const Backup = {
  fileName: () => `i-siblings-backup-${today()}.json`,
  make(d) {
    return JSON.stringify({ app: APP_ID, format: 1, savedAt: new Date().toISOString(), data: d });
  },
  summary(d) {
    const kids = d.children.filter(c => c.kind === "child").map(c => `${c.name} ${DB.balance(d, c.id)} ⭐`).join(", ");
    const last = d.starTransactions.map(t => t.createdAt).sort().pop();
    return { kids, entries: d.starTransactions.length, tasks: d.activities.length, rewards: d.rewards.length,
             lastActivity: last ? new Date(last).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "none" };
  },
  // Reads a backup file and checks it really is one of ours before anything is replaced.
  check(text) {
    let f;
    try { f = JSON.parse(text); } catch (e) { return { ok: false, error: "This isn't a backup file (it can't be read)." }; }
    if (!f || f.app !== APP_ID || !f.data) return { ok: false, error: "This file isn't an I Siblings backup." };
    const d = f.data;
    for (const t of ["users", "children", "activities", "starTransactions", "rewards", "parentSettings"])
      if (!Array.isArray(d[t])) return { ok: false, error: `The backup is damaged (the "${t}" list is missing).` };
    if (!d.users.some(u => u.role === "parent" && u.pinHash)) return { ok: false, error: "The backup has no parent PIN, so it can't be used." };
    DB.upgrade(d);
    return { ok: true, data: d, savedAt: f.savedAt, summary: this.summary(d) };
  },
  // Replaces the app's data with a checked backup. The data from just before is kept as a safety copy.
  async restore(d) {
    const before = await Store.get("db");
    if (before) await Store.set("db-before-restore", before);
    await Store.set("db", JSON.stringify(d));
  },
  // Every 7 days the app keeps a copy on the phone. The 4 newest are kept.
  async autoSnapshot(json) {
    const snaps = (await Store.get("snapshots")) || [];
    const last = snaps[snaps.length - 1];
    if (last && Date.now() - new Date(last.at).getTime() < 7 * 864e5) return;
    snaps.push({ at: new Date().toISOString(), json });
    while (snaps.length > 4) snaps.shift();
    await Store.set("snapshots", snaps);
  },
  daysSince(d) {
    const st = d.parentSettings[0];
    return st && st.lastBackup ? Math.floor((Date.now() - new Date(st.lastBackup).getTime()) / 864e5) : null;
  },
};
