// =============================================================
//  I Siblings – Stars & Rewards
//  app.js : all the screens. db.js holds the data rules.
// =============================================================
  localStorage.removeItem("han-stars-test");
  let db = window.__db;          // loaded from the phone's storage before this file runs (see index.html)
  const save = () => DB.save(db);
  const $app = document.getElementById("app");
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
  const settings = () => db.parentSettings[0];
  const userById = id => db.users.find(u => u.id === id);
  const childOf = u => db.children.find(c => c.id === u.childId);
  // Stage 14: a child's face: his photo if Amma added one, otherwise his animal.
  const face = (c, cls = "avatar") => c.photo
    ? `<div class="${cls} photo" style="background:${c.colour}"><img src="${esc(c.photo)}" alt=""></div>`
    : `<div class="${cls}" style="background:${c.colour}">${c.avatar}</div>`;
  // Stage 17: age next to the name, e.g. "Laksshan · 9 years" (and a cake on his birthday).
  const ageTag = c => { const a = Profile.ageText(c); return (a ? ` <span class="age">· ${a}</span>` : "") + (Profile.isBirthday(c) ? " 🎂" : ""); };
  const currentUser = () => { const s = Session.get(); return s ? userById(s.userId) : null; };
  document.getElementById("ver").textContent = db.version;

  // ---------- Page switcher, with the lock check ----------
  function go(page, arg) {
    Session.touch();
    if (!settings().pinsReady) return showSetup();
    const me = currentUser();
    if (page !== "who" && page !== "pin" && page !== "forgot" && !Auth.canOpen(me, page, arg)) return showWho();
    ({ who: showWho, pin: showPin, forgot: showForgot, child: showChild, parent: showParent, changePins: showChangePins, look: showLook, give: showGive, editTasks: showEditTasks, history: showHistory, reset: showReset, editRewards: showEditRewards, planner: showPlanner, reports: showReports, mystery: showMystery, bond: showBond, bank: showBank, badge: showBadge, backup: showBackup }[page])(arg);
    window.scrollTo(0, 0);
  }
  function lock() { Session.end(); go("who"); }

  // ---------- PIN pad (used by setup, login and changing PINs) ----------
  function pinPad({ title, length, onDone, extra = "" }) {
    let typed = "";
    $app.innerHTML = `
      <div class="box center"><div class="name">${title}</div>
        <div class="dots" id="dots">${"<span class='dot'></span>".repeat(length)}</div>
        <div class="msg" id="msg"></div>
        <div class="pad">${[1,2,3,4,5,6,7,8,9].map(n => `<button class="key" data-k="${n}">${n}</button>`).join("")}
          <button class="key blank"></button><button class="key" data-k="0">0</button><button class="key" data-k="del">⌫</button></div>
        ${extra}
      </div>`;
    const dots = () => document.querySelectorAll(".dot").forEach((d, i) => d.classList.toggle("on", i < typed.length));
    const api = {
      msg(text, bad = true) { const m = document.getElementById("msg"); m.textContent = text; m.className = "msg " + (bad ? "bad" : "ok"); },
      shake() { const el = document.getElementById("dots"); el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); },
      clear() { typed = ""; dots(); },
      busy: false,
    };
    $app.querySelectorAll(".key[data-k]").forEach(b => b.onclick = async () => {
      if (api.busy) return;
      const k = b.dataset.k;
      if (k === "del") typed = typed.slice(0, -1); else if (typed.length < length) typed += k;
      dots();
      if (typed.length === length) { api.busy = true; const pin = typed; await onDone(pin, api); api.busy = false; }
    });
    return api;
  }

  // ---------- First-time setup ----------
  function showSetup() {
    const steps = [
      { userId: "parent", title: "Choose YOUR Amma PIN (4 numbers)" },
    ];
    let i = 0, first = null;
    const chosen = {};
    $app.innerHTML = "";
    function ask() {
      const step = steps[i], len = Auth.NEW_PIN_LENGTH;
      pinPad({
        title: first === null ? step.title : "Type it again to check",
        length: len,
        extra: `<p class="note">Welcome! Let's set up your Amma PIN. The children don't need one: they just tap their name. Add them later in Profiles.</p>`,
        onDone: async (pin, pad) => {
          if (first === null) {
            const problem = Auth.pinProblem(pin, len);
            if (problem) { pad.shake(); pad.msg(problem); pad.clear(); return; }
            if (step.userId === "u-rihan" && pin === chosen["u-laksshan"]) {
              pad.shake(); pad.msg("Rihan's PIN must be different from Laksshan's."); pad.clear(); return; }
            first = pin; ask(); return;
          }
          if (pin !== first) { first = null; ask(); setTimeout(() => document.getElementById("msg") && (document.getElementById("msg").textContent = "They didn't match. Let's try again."), 0); return; }
          chosen[step.userId] = pin; first = null; i++;
          if (i < steps.length) return ask();
          for (const id in chosen) await Auth.setPin(db, id, chosen[id]);
          showRecovery(true);
        },
      });
    }
    ask();
  }

  // Shows a new recovery code once. firstTime finishes the setup.
  async function showRecovery(firstTime) {
    const code = Auth.newRecoveryCode();
    await Auth.setRecovery(db, code);
    if (firstTime) settings().pinsReady = true;
    save();
    $app.innerHTML = `
      <div class="box center">
        <div class="name">🔑 Your recovery code</div>
        <p>If you ever forget your Amma PIN, this code lets you set a new one.</p>
        <div class="code">${code}</div>
        <p><b>Write it down on paper now</b> and keep it somewhere safe. The app will not show it again.</p>
        <button class="btn" id="done">I've written it down</button>
      </div>`;
    document.getElementById("done").onclick = () => { if (firstTime) Session.end(); go(firstTime ? "who" : "parent"); };
  }

  // ---------- Who's using the app? ----------
  function showWho() {
    // Stars shown before login (Mystery Box stars stay a surprise until he opens the box).
    const shownStars = childId => DB.balance(db, childId) - Mystery.unopened(db, childId).reduce((n, t) => n + t.amount, 0);
    const baby = db.children.find(c => c.kind === "baby");
    const babyStars = db.teamContributions.filter(x => x.by === "viyouhan").reduce((n, x) => n + x.amount, 0);
    const people = [
      ...db.users.filter(u => u.role === "child").map(u => { const c = childOf(u); return { id: u.id, child: c, name: c.name, stars: `⭐ ${shownStars(c.id)}`, sub: "stars" }; }),
      { id: "parent", child: { avatar: "👩", colour: "#e6f4fa" }, name: "Amma", stars: "", sub: waitingCount() ? `🔔 ${waitingCount()} waiting for your OK` : "Approvals and settings" },
    ];
    const bank = Bank.info(db);
    const edge = c => THEMES[c.theme] ? ` style="border-left:6px solid ${THEMES[c.theme].accent}"` : "";
    const card = p => `
      <button class="card" data-u="${p.id}"${edge(p.child)}>
        ${face(p.child)}
        <div class="info"><div class="name">${esc(p.name)}${p.child.kind ? ageTag(p.child) : ""}</div><div class="small">${p.sub === "stars" ? (THEMES[p.child.theme] ? THEMES[p.child.theme].icon + " " + THEMES[p.child.theme].name : "Tap to open") : p.sub}</div></div>
        ${p.stars ? `<div class="whostars">${p.stars}</div>` : ""}${p.id === "parent" ? "<div>🔒</div>" : ""}
      </button>`;
    // Order (Stage 14): Laksshan, Rihan, Viyouhan, then Amma last.
    $app.innerHTML = `<h2 class="center">Who's using the app?</h2>` + people.filter(p => p.id !== "parent").map(card).join("") +
      (baby ? `<div class="card"${edge(baby)}>${face(baby)}
        <div class="info"><div class="name">${esc(baby.name)}${ageTag(baby)}</div><div class="small">Happy moments, in the Treasure Bank</div></div>
        <div class="whostars">💛 ${babyStars}</div></div>` : "") +
      card(people.find(p => p.id === "parent")) +
      (bank ? `<div class="box center small">🏦 Family Treasure Bank: <b>${Bank.total(db)} / ${bank.goal} ⭐</b> for ${esc(bank.goalName)}</div>` : "");
    // Stage 13: the boys open their page straight away. Only Amma types a PIN.
    $app.querySelectorAll("[data-u]").forEach(b => b.onclick = () => {
      const u = userById(b.dataset.u);
      if (u.role === "child") { Session.start(u.id); return go("child", u.childId); }
      go("pin", u.id);
    });
  }

  // ---------- Enter PIN ----------
  function showPin(userId) {
    const u = userById(userId);
    const label = u.role === "parent" ? "Amma" : childOf(u).name;
    let timer;
    const pad = pinPad({
      title: `Hi ${esc(label)}! Type your PIN`,
      length: Auth.pinLength(u),
      extra: `<p>${u.role === "parent" ? `<button class="link" id="forgot">Forgot PIN?</button>` : ""}<button class="link" id="back">Back</button></p>`,
      onDone: async (pin, pad) => {
        const res = await Auth.checkPin(db, userId, pin);
        save();
        if (res.ok && Auth.needsNewPin(u)) { clearInterval(timer); return newPinFor(userId, "upgrade"); }
        if (res.ok) { Session.start(userId); return go(u.role === "parent" ? "parent" : "child", u.childId); }
        pad.shake(); pad.clear(); pad.msg(res.error);
        if (res.waitMs) countdown();
      },
    });
    function countdown() {
      clearInterval(timer);
      timer = setInterval(() => {
        const left = Math.ceil(((userById(userId).waitUntil || 0) - Date.now()) / 1000);
        if (!document.getElementById("msg")) return clearInterval(timer);
        if (left <= 0) { clearInterval(timer); pad.msg("You can try again now.", false); }
        else pad.msg(`Too many tries. Please wait ${left} seconds.`);
      }, 500);
    }
    if (u.waitUntil && Date.now() < u.waitUntil) countdown();
    document.getElementById("back").onclick = () => { clearInterval(timer); go("who"); };
    const f = document.getElementById("forgot"); if (f) f.onclick = () => { clearInterval(timer); go("forgot"); };
  }

  // ---------- Forgot parent PIN ----------
  function showForgot() {
    $app.innerHTML = `
      <div class="box center">
        <div class="name">🔑 Forgot your Amma PIN?</div>
        <p>Type the recovery code you wrote down.</p>
        <input class="codein" id="code" placeholder="ABCD-EFGH" autocomplete="off">
        <div class="msg" id="cmsg"></div>
        <p><button class="btn" id="check">Check code</button> <button class="link" id="back">Back</button></p>
      </div>`;
    document.getElementById("back").onclick = () => go("who");
    document.getElementById("check").onclick = async () => {
      const ok = await Auth.checkRecovery(db, document.getElementById("code").value);
      if (!ok) { const m = document.getElementById("cmsg"); m.textContent = "That code isn't right."; m.className = "msg bad"; return; }
      newPinFor("parent", "recovery");
    };
  }

  // Asks for a new PIN twice, then saves it.
  // mode: false = from Change PINs, "recovery" = after the recovery code, "upgrade" = old 6-number PIN.
  function newPinFor(userId, mode) {
    const afterRecovery = mode === "recovery" || mode === true, upgrade = mode === "upgrade";
    const u = userById(userId), len = Auth.NEW_PIN_LENGTH;
    const label = u.role === "parent" ? "your new Amma PIN" : `${childOf(u).name}'s new PIN`;
    let first = null;
    const ask = note => pinPad({
      title: first === null ? `Choose ${label} (${len} numbers)` : "Type it again to check",
      length: len,
      extra: (upgrade && first === null ? `<p class="note">Your PIN is now shorter: 4 numbers instead of 6. Please choose a new one.</p>` : "")
        + `<p><button class="link" id="back">Cancel</button></p>`,
      onDone: async (pin, pad) => {
        if (first === null) {
          const problem = Auth.pinProblem(pin, len);
          if (problem) { pad.shake(); pad.msg(problem); pad.clear(); return; }
          first = pin; ask(); bindBack(); return;
        }
        if (pin !== first) { first = null; ask(); bindBack(); document.getElementById("msg").textContent = "They didn't match. Let's try again."; return; }
        await Auth.setPin(db, userId, pin); save();
        if (afterRecovery) { Session.start("parent"); return showRecovery(false); }
        if (upgrade) { Session.start("parent"); return go("parent"); }
        go("changePins", `${label.replace("your ", "Your ")} is saved ✅`);
      },
    });
    const bindBack = () => document.getElementById("back").onclick = () => (afterRecovery || upgrade) ? go("who") : go("changePins");
    ask(); bindBack();
  }

  // ---------- Child's own page (Stage 5 dashboard) ----------
  const todayStr = () => today();
  function todayThemes(date = new Date()) {
    const day = date.toLocaleDateString("en-GB", { weekday: "long" });
    const week = Math.min(4, Math.ceil(date.getDate() / 7));
    return { day, dayTheme: db.weeklySchedules.find(w => w.day === day)?.theme || "",
             week, weekTheme: db.monthlyChallenges.find(m => m.week === week)?.theme || "" };
  }
  // The cheapest reward still out of reach, or null if he can afford them all.
  function nextReward(balance) {
    const open = db.rewards.filter(r => r.available).sort((a, b) => a.cost - b.cost);
    return { next: open.find(r => r.cost > balance) || null, affordable: open.filter(r => r.cost <= balance).length };
  }
  function bar(pct, colour) {
    return `<div class="bar"><div class="fill" style="width:${Math.max(0, Math.min(100, pct))}%;background:${colour}"></div></div>`;
  }
  function countUp(el, to) {
    const start = performance.now(), dur = 900;
    const step = now => { const k = Math.min(1, (now - start) / dur); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  // Day chips: today and the 6 days before.
  const childDay = {};
  const dayLabel = ds => ds === today() ? "Today" : ds === addDays(today(), -1) ? "Yesterday" : parseDay(ds).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  function dayStrip(selected) {
    const days = []; for (let i = 0; i < Flow.BACK_DAYS; i++) days.push(addDays(today(), -i));
    return `<div class="daystrip">${days.map(ds => `<button class="dchip ${ds === selected ? "sel" : ""}" data-day="${ds}">${ds === today() ? "Today" : ds === addDays(today(), -1) ? "Yesterday" : parseDay(ds).toLocaleDateString("en-GB", { weekday: "short" }) + "<br>" + parseDay(ds).getDate()}</button>`).join("")}</div>`;
  }
  function showChild(childId) {
    const c = db.children.find(x => x.id === childId);
    const boxes = Mystery.unopened(db, childId);
    const bal = DB.balance(db, childId) - boxes.reduce((n, t) => n + t.amount, 0);   // box stars show once unwrapped
    // Which day he is marking: today, or up to 6 days back for a task he forgot.
    if (!childDay[childId] || !Flow.dateAllowed(childDay[childId])) childDay[childId] = today();
    const day = childDay[childId], isToday = day === today();
    const tasks = Plan.tasksOn(db, childId, day);
    const isSunday = Plan.dayIndex(today()) === 6;
    const wkRep = Report.forChild(db, childId, Stars.weekStart(), addDays(Stars.weekStart(), 6));
    const deeds = DB.tasksFor(db, childId).filter(a => a.type === "good_deed");
    const stateOf = a => Flow.todayFor(db, childId, a.id, day);
    const doneToday = tasks.filter(a => stateOf(a)?.status === "approved").length;
    const waitingToday = tasks.filter(a => stateOf(a)?.status === "pending").length;
    // Celebrate stars Amma approved since he last looked.
    const myTx = db.starTransactions.filter(t => t.childId === childId);
    const newTx = myTx.slice(c.seenTx || 0);
    const newStars = newTx.filter(t => !(t.kind === "mystery" && !t.opened)).reduce((n, t) => n + Math.max(0, t.amount), 0);
    const newBond = newTx.filter(t => t.kind === "bond").map(t => t.note.replace("Brother Bond: ", ""));
    const newRewards = newTx.filter(t => t.kind === "reward").map(t => t.note);
    if (newTx.length) { c.seenTx = myTx.length; save(); }
    const taskRow = (a, deed) => {
      const st = stateOf(a);
      const right = !st ? `<button class="btn small-btn" data-do="${a.id}">${deed ? "I did this!" : "I did it!"}</button>`
        : st.status === "pending" ? `<span class="pill wait">Waiting for Amma's OK ⏳</span>`
        : `<span class="pill done">✅ +${a.stars} ⭐</span>`;
      return `<li class="task ${st ? st.status : ""}"><div><b>${esc(a.name)}</b><div class="small">${a.stars} ⭐</div></div>${right}</li>`;
    };
    const th = todayThemes();
    const { next, affordable } = nextReward(bal);
    const spend = Shop.spendable(db, childId);
    const earned = new Set(db.childAchievements.filter(a => a.childId === childId).map(a => a.badgeId));
    $app.innerHTML = `
      ${newRewards.length ? `<div class="celebrate">🎁 Amma said YES to: <b>${newRewards.map(esc).join(", ")}</b>! Enjoy!</div>` : ""}
      ${boxes.map(t => `<button class="mbox" data-box="${t.id}"><span class="gift">🎁</span><b>You have a Mystery Star Box from Amma!</b><br>Tap to open it</button>`).join("")}
      ${newBond.length ? `<div class="celebrate">🤝 Brother Bond done: <b>${newBond.map(esc).join(", ")}</b>! Great teamwork!</div>` : ""}
      ${newStars ? `<div class="celebrate">🎉 Amma approved! <b>+${newStars} ⭐</b></div>` : ""}
      <div class="hero" style="${THEMES[c.theme] ? `background:${THEMES[c.theme].bg};color:${THEMES[c.theme].ink}` : `background:${c.colour}`}">
        <div class="topbar"><div class="hello">Hi ${esc(c.name)}!</div><button class="btn grey" id="lock">🏠 Home</button></div>
        ${c.photo ? `<div class="bigavatar photo"><img src="${esc(c.photo)}" alt=""></div>` : `<div class="bigavatar">${c.avatar}</div>`}
        ${Profile.ageText(c) ? `<div class="small">${Profile.isBirthday(c) ? "🎂 Happy birthday! You are " : ""}${Profile.ageText(c)}${Profile.isBirthday(c) ? " today!" : " old"}</div>` : ""}
        <div class="bigstar"><span>⭐</span><b id="bal">0</b></div>
        <div>my stars</div>
      </div>

      <div class="box theme">
        <div>📅 <b>${th.day}:</b> ${esc(th.dayTheme)} day</div>
        <div>🗓️ <b>This week:</b> ${esc(th.weekTheme)}</div>
      </div>

      <div class="box">
        <div class="row"><b>✅ Today's tasks</b><span>${doneToday} of ${tasks.length}</span></div>
        ${bar(tasks.length ? doneToday / tasks.length * 100 : 0, "linear-gradient(90deg,#8ce99a,#38d9a9)")}
        ${waitingToday ? `<div class="small">⏳ ${waitingToday} waiting for Amma's OK</div>` : ""}
      </div>

      <div class="box">
        ${next ? `<div class="row"><b>🎁 My next reward</b><span>${bal} / ${next.cost} ⭐</span></div>
          ${bar(bal / next.cost * 100, "linear-gradient(90deg,#ffe066,#ffc828)")}
          <div class="small"><b>${next.cost - bal} more stars</b> to ${esc(next.name)}</div>`
        : `<div><b>🎁 Wow! You have enough stars for every reward!</b></div>`}
        ${affordable ? `<div class="small">🎉 You have enough stars for ${affordable} reward${affordable > 1 ? "s" : ""}.</div>` : ""}
      </div>

      <h2>🏅 My badges</h2>
      <div class="shelf">${db.badges.map(b => { const n = Badges.count(db, childId, b.id); return `<div class="badge ${earned.has(b.id) ? "earned" : ""}"><div class="bicon">${b.icon}</div><div>${esc(b.name)}${n > 1 ? ` ×${n}` : ""}</div></div>`; }).join("")}</div>

      <h2>🤝 Brother Bond</h2>
      ${Bond.active(db).map(ch => { const n = Bond.progress(db, ch.id), w = Bond.waiting(db, ch.id);
        return `<div class="box"><div class="row"><b>${ch.icon || "🌟"} ${esc(ch.name)}</b><span>${n} / ${ch.goal}</span></div>
          ${bar(n / ch.goal * 100, "linear-gradient(90deg,#74c0fc,#b197fc)")}
          <div class="row"><span class="small">Both boys get +${ch.stars} ⭐</span>
          ${w ? `<span class="pill wait">Waiting for Amma's OK ⏳</span>` : `<button class="btn small-btn" data-bond="${ch.id}">We did it together! 🤝</button>`}</div></div>`; }).join("") || `<p class="small center">No challenges right now.</p>`}

      <h2>🏦 Family Treasure Bank</h2>
      <div class="box"><div class="row"><b>🏺 ${esc(Bank.info(db).goalName)}</b><span>${Bank.total(db)} / ${Bank.info(db).goal} ⭐</span></div>
        ${bar(Bank.total(db) / Bank.info(db).goal * 100, "linear-gradient(90deg,#ffd43b,#ff922b)")}
        <div class="small">Put in some of your stars to help the whole family!</div>
        <div class="row" style="justify-content:flex-start;gap:8px;margin-top:6px">${[1, 5, 10].map(n => `<button class="btn small-btn ${spend >= n ? "" : "grey"}" data-bank="${n}" ${spend >= n ? "" : "disabled"}>Put in ${n} ⭐</button>`).join("")}</div></div>

      <div class="box">
        <div class="row"><b>${isSunday ? "🌟 Weekly review" : "📈 My week"}</b><span>+${wkRep.earned} ⭐</span></div>
        ${weekBars(wkRep.perDay)}
        ${isSunday ? `<div class="small">This week you did ${wkRep.tasksDone} tasks and ${wkRep.deeds} good deeds${wkRep.bestDay ? `. Best day: ${DAY_NAMES[Plan.dayIndex(wkRep.bestDay)]}` : ""}. Well done! 🎉</div>` : ""}
      </div>

      <h2>📋 ${isToday ? "My tasks today" : "My tasks on " + dayLabel(day)}</h2>
      ${dayStrip(day)}
      ${isToday ? "" : `<p class="note">Forgot to mark something on ${dayLabel(day)}? Tap it now. Amma still checks it. <button class="link" data-day="${today()}">Back to today</button></p>`}
      ${tasks.length ? "" : `<p class="small center">No tasks that day. Enjoy! 🌈</p>`}
      <ul class="tasks">${tasks.map(a => taskRow(a, false)).join("")}</ul>
      <details><summary>💖 Good deeds (${deeds.length})</summary>
        <p class="small">Did something kind? Tell Amma!</p>
        <ul class="tasks">${deeds.map(a => taskRow(a, true)).join("")}</ul></details>
      <details><summary>📜 My star history</summary>${historyList(childId, false)}</details>
      <h2>🛍️ Reward shop</h2>
      ${spend < bal ? `<div class="small center">⏳ ${bal - spend} stars are saved for rewards waiting for Amma.</div>` : ""}
      <ul class="tasks">${db.rewards.filter(r => r.available).sort((a, b) => a.cost - b.cost).map(r => {
        const w = Shop.waitingFor(db, childId, r.id);
        const right = w ? `<span class="pill wait">Waiting for Amma's OK ⏳</span>`
          : r.cost <= spend ? `<button class="btn small-btn" data-want="${r.id}">I want this!</button>`
          : `<span class="pill need">${r.cost - spend} more ⭐</span>`;
        return `<li class="task ${w ? "pending" : r.cost <= spend ? "can" : ""}"><div><b>${esc(r.name)}</b><div class="small">${r.cost} ⭐${r.description ? " · " + esc(r.description) : ""}</div></div>${right}</li>`;
      }).join("")}</ul>`;
    document.getElementById("lock").onclick = lock;
    $app.querySelectorAll("[data-do]").forEach(b => b.onclick = () => {
      const res = Flow.submit(db, childId, b.dataset.do, day);
      if (res.ok) save();
      const y = window.scrollY; showChild(childId); window.scrollTo(0, y);
    });
    $app.querySelectorAll("[data-day]").forEach(b => b.onclick = () => { childDay[childId] = b.dataset.day; const y = window.scrollY; showChild(childId); window.scrollTo(0, y); });
    $app.querySelectorAll("[data-want]").forEach(b => b.onclick = () => {
      const res = Shop.request(db, childId, b.dataset.want);
      if (res.ok) save();
      const y = window.scrollY; showChild(childId); window.scrollTo(0, y);
    });
    const again = () => { const y = window.scrollY; showChild(childId); window.scrollTo(0, y); };
    $app.querySelectorAll("[data-bond]").forEach(b => b.onclick = () => { if (Bond.log(db, b.dataset.bond, childId).ok) save(); again(); });
    $app.querySelectorAll("[data-bank]").forEach(b => b.onclick = () => {
      const r = Bank.deposit(db, childId, +b.dataset.bank);
      if (r.ok) { save(); c.seenTx = db.starTransactions.filter(t => t.childId === childId).length; save(); again(); starRain(); }
    });
    $app.querySelectorAll("[data-box]").forEach(b => b.onclick = () => {
      const t = Mystery.open(db, b.dataset.box); save();
      $app.insertAdjacentHTML("afterbegin", `<div class="reveal" id="reveal"><div class="rcard"><div class="rbig">+${t.amount} ⭐</div>
        <div>Surprise from Amma for:</div><b>${esc(t.note)}</b><p><button class="btn" id="yay">Yay! 🎉</button></p></div></div>`);
      starRain();
      document.getElementById("yay").onclick = () => { showChild(childId); window.scrollTo(0, 0); };
    });
    countUp(document.getElementById("bal"), bal);
    if (newStars || newRewards.length || newBond.length) starRain();
  }

  // ---------- Change the boys' animal and colour (parent only) ----------
  const ANIMALS = ["🦁","🐼","🐯","🐻","🐨","🐰","🦊","🐸","🐵","🦄","🐶","🐱","🐧","🐢","🦖","🐬","🚀","⚽","🤖","🦸"];
  const COLOURS = ["#d4f1ff","#e5f4e4","#ffe3ef","#fff3c4","#e8dcff","#ffe5d0","#d6f5f0","#f0f0f0"];
  function showLook(message) {
    const boys = db.children;   // Stage 14: Viyouhan too, so he can have a photo
    $app.innerHTML = `
      <div class="topbar"><h2>👦 Profiles and looks</h2><button class="btn grey" id="back">Back</button></div>
      ${message ? `<p class="msg ok">${esc(message)}</p>` : ""}
      ${boys.map(c => `
        <div class="box">
          <div class="row"><div class="name">${esc(c.name)}${ageTag(c)}</div>${face(c)}</div>
          <div class="profile">
            <label class="small" for="nm-${c.id}">Name (shown on his card and his page)</label>
            <input class="tname" id="nm-${c.id}" maxlength="20" value="${esc(c.name)}" autocomplete="off">
            <label class="small" for="bd-${c.id}">Birthday (the age works itself out and goes up every year)</label>
            <input class="tname" type="date" id="bd-${c.id}" value="${esc(c.birthday || "")}" max="${today()}">
            ${!c.birthday && Profile.ageText(c) ? `<div class="small">Age now: ${esc(Profile.ageText(c))}. Add his birthday so it stays right.</div>` : ""}
            <p class="msg bad" id="perr-${c.id}" style="min-height:0;margin:4px 0"></p>
            <p class="center"><button class="btn" data-prof="${c.id}">💾 Save name and birthday</button></p>
          </div>
          <div class="small">Photo</div>
          <div class="picks"><label class="btn">📷 ${c.photo ? "Change photo" : "Add photo"}<input type="file" accept="image/*" data-photo="${c.id}" hidden></label>
            ${c.photo ? `<button class="btn grey" data-nophoto="${c.id}">Remove photo</button>` : ""}</div>
          <div class="small">Theme</div>
          <div class="picks">${Object.entries(THEMES).map(([k, t]) => `<button class="btn ${k === c.theme ? "" : "grey"}" data-c="${c.id}" data-theme="${k}">${t.icon} ${t.name}</button>`).join(" ")}</div>
          <div class="small">Animal ${c.photo ? "(shown if you remove the photo)" : ""}</div>
          <div class="picks">${ANIMALS.map(a => `<button class="pick ${a === c.avatar ? "sel" : ""}" data-c="${c.id}" data-a="${a}">${a}</button>`).join("")}</div>
          <div class="small">Colour</div>
          <div class="picks">${COLOURS.map(k => `<button class="pick swatch ${k === c.colour ? "sel" : ""}" style="background:${k}" data-c="${c.id}" data-k="${k}" aria-label="colour"></button>`).join("")}</div>
          ${Profile.canRemove(db, c.id) ? `<p class="center"><button class="btn grey" data-rm="${c.id}">🗑️ Remove ${esc(c.name)}</button></p>` : ""}
        </div>`).join("")}
      <div class="box edit new" id="addkid">
        <b>➕ Add another child</b>
        <div class="small">He or she gets a card on the first screen, stars, rewards and all the good deeds. Add daily tasks after in ✏️ Edit tasks.</div>
        <label class="small" for="nm-new">Name</label>
        <input class="tname" id="nm-new" maxlength="20" placeholder="e.g. Anu" autocomplete="off">
        <label class="small" for="bd-new">Birthday (you can leave it empty)</label>
        <input class="tname" type="date" id="bd-new" max="${today()}">
        <p class="msg bad" id="perr-new" style="min-height:0;margin:4px 0"></p>
        <p class="center"><button class="btn" id="addKid">➕ Add child</button></p>
      </div>`;
    document.getElementById("back").onclick = () => go("parent");
    document.getElementById("addKid").onclick = () => {
      const r = Profile.addChild(db, { name: document.getElementById("nm-new").value, birthday: document.getElementById("bd-new").value });
      if (!r.ok) { document.getElementById("perr-new").textContent = r.error; return; }
      save(); go("look", `${r.row.name} is added ✅ Now add a photo, and daily tasks in Edit tasks.`);
    };
    $app.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => {
      if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Tap again to remove for sure"; b.classList.remove("grey"); return; }
      const r = Profile.removeChild(db, b.dataset.rm);
      if (!r.ok) return go("look", r.error);
      save(); go("look", `${r.row.name} is removed`);
    });
    $app.querySelectorAll("[data-prof]").forEach(b => b.onclick = () => {
      const id = b.dataset.prof;
      const r = Profile.save(db, id, { name: document.getElementById("nm-" + id).value, birthday: document.getElementById("bd-" + id).value });
      if (!r.ok) { document.getElementById("perr-" + id).textContent = r.error; return; }
      save(); go("look", `${r.row.name}'s profile is saved ✅`);
    });
    $app.querySelectorAll(".pick").forEach(b => b.onclick = () => {
      const c = db.children.find(x => x.id === b.dataset.c);
      if (b.dataset.a) c.avatar = b.dataset.a; else { c.colour = b.dataset.k; delete c.theme; }   // a plain colour replaces the theme
      save(); go("look", `${c.name}'s look is saved ✅`);
    });
    $app.querySelectorAll("[data-theme]").forEach(b => b.onclick = () => {
      const c = db.children.find(x => x.id === b.dataset.c), t = THEMES[b.dataset.theme];
      c.theme = b.dataset.theme; c.avatar = t.icon; c.colour = t.circle;
      save(); go("look", `${c.name} is now ${t.name} ✅`);
    });
    $app.querySelectorAll("[data-photo]").forEach(inp => inp.onchange = async () => {
      const file = inp.files[0]; if (!file) return;
      const c = db.children.find(x => x.id === inp.dataset.photo);
      try { c.photo = await smallPhoto(file); save(); go("look", `${c.name}'s photo is saved ✅`); }
      catch (e) { go("look", "Sorry, that picture couldn't be opened. Please try another one."); }
    });
    $app.querySelectorAll("[data-nophoto]").forEach(b => b.onclick = () => {
      const c = db.children.find(x => x.id === b.dataset.nophoto);
      delete c.photo; save(); go("look", `${c.name}'s photo is removed`);
    });
  }

  // Shrinks a photo to a small square (240 x 240) so it takes very little space on the phone.
  async function smallPhoto(file) {
    const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = URL.createObjectURL(file); });
    const side = Math.min(img.naturalWidth, img.naturalHeight), size = 240;
    const cv = document.createElement("canvas"); cv.width = cv.height = size;
    cv.getContext("2d").drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
    URL.revokeObjectURL(img.src);
    return cv.toDataURL("image/jpeg", 0.8);
  }

  // ---------- Parent area ----------
  function showParent(message) {
    $app.innerHTML = `
      <div class="topbar"><h2>Parent area 👩</h2><button class="btn grey" id="lock">🔒 Lock</button></div>
      ${message ? `<p class="msg ok">${esc(message)}</p>` : ""}
      ${(() => { const n = Backup.daysSince(db); return n === null || n >= 7 ? `<button class="card remind" id="remind"><div class="avatar" style="background:#fff3c4">💾</div><div class="info"><b>${n === null ? "You haven't saved a backup yet" : `Last backup was ${n} days ago`}</b><div class="small">Tap to save one to Google Drive or WhatsApp</div></div></button>` : ""; })()}
      <div id="approvals"></div>
      <div id="family"></div>
      <p class="center"><button class="btn" id="give">💖 Mark done for a boy</button></p>
      <p class="center"><button class="btn" id="edit">✏️ Edit tasks</button> <button class="btn" id="erew">🎁 Edit rewards</button></p>
      <p class="center"><button class="btn" id="pins">🔑 Change PINs</button> <button class="btn" id="backupb">💾 Backups</button></p>
      <h2>✨ Special features</h2>
      <p class="center"><button class="btn" id="mystery">🎁 Mystery Star Box</button> <button class="btn" id="bondb">🤝 Brother Bond</button></p>
      <p class="center"><button class="btn" id="bankb">🏦 Treasure Bank</button> <button class="btn" id="badgeb">🏅 Give a badge</button></p>
      <h2>⚙️ Plans and settings</h2>
      <p class="center"><button class="btn" id="reports">📊 Reports</button> <button class="btn" id="planner">📅 Planner</button></p>
      <p class="center"><button class="btn" id="look">👦 Profiles: name, photo, age</button></p>
      <h2>🔍 Check my data</h2>
      <div class="box"><table id="counts"></table></div>
      <div id="lists"></div>
      <h2>🛡️ Safety tests</h2>
      <div class="note">These try to break the rules on a practice copy. Your real data and PINs are not changed.</div>
      <p class="center"><button class="btn" id="runTests">Run safety tests</button></p>
      <div class="box" id="tests" hidden></div>
      <h2>🧹 Start fresh</h2>
      <div class="note">Clears all stars and star history so the boys start from 0. Tasks, rewards, PINs, profiles and looks stay.</div>
      <p class="center"><button class="btn grey" id="reset">🧹 Start fresh…</button></p>`;
    document.getElementById("lock").onclick = lock;
    document.getElementById("reset").onclick = () => go("reset");
    document.getElementById("pins").onclick = () => go("changePins");
    document.getElementById("look").onclick = () => go("look");
    document.getElementById("give").onclick = () => go("give");
    document.getElementById("edit").onclick = () => go("editTasks");
    document.getElementById("erew").onclick = () => go("editRewards");
    document.getElementById("reports").onclick = () => go("reports");
    document.getElementById("backupb").onclick = () => go("backup");
    const rm = document.getElementById("remind"); if (rm) rm.onclick = () => go("backup");
    document.getElementById("mystery").onclick = () => go("mystery");
    document.getElementById("bondb").onclick = () => go("bond");
    document.getElementById("bankb").onclick = () => go("bank");
    document.getElementById("badgeb").onclick = () => go("badge");
    document.getElementById("planner").onclick = () => go("planner");
    renderApprovals();
    document.getElementById("runTests").onclick = runSafetyTests;

    const boys = db.children.filter(c => c.kind === "child");
    const total = boys.reduce((n, c) => n + DB.balance(db, c.id), 0);
    const wk = Stars.weekStart(), mo = Stars.monthStart(), td = today();
    document.getElementById("family").innerHTML = `<div class="box center total">👨‍👩‍👦‍👦 Total family stars: <b>${total} ⭐</b></div>` +
      db.children.map(c => c.kind === "baby"
      ? `<button class="card" data-baby="1">${face(c)}<div class="info"><div class="name">${esc(c.name)}${ageTag(c)}</div><div>Happy moments 💛 · ${db.teamContributions.filter(x => x.by === "viyouhan").length} saved</div><div class="small">💛 Tap to add a happy moment to the Treasure Bank</div></div></button>`
      : `<button class="card" data-hist="${c.id}">${face(c)}
        <div class="info"><div class="name">${esc(c.name)}${ageTag(c)}</div><div><b>${DB.balance(db, c.id)} ⭐</b></div>
          <div class="small">Earned: today +${Stars.earnedSince(db, c.id, td)} · this week +${Stars.earnedSince(db, c.id, wk)} · this month +${Stars.earnedSince(db, c.id, mo)}</div>
          <div class="small">📜 Tap for star history and Fix stars</div></div></button>`).join("");
    $app.querySelectorAll("[data-hist]").forEach(b => b.onclick = () => go("history", b.dataset.hist));
    $app.querySelectorAll("[data-baby]").forEach(b => b.onclick = () => go("bank"));

    // Lists that should never change size get a tick. The others just show how many there are.
    const expected = { badges:6, weeklySchedules:7, monthlyChallenges:4, familyStarBank:1, parentSettings:1 };
    const labels = { users:"Logins", children:"Family members", activities:"Tasks and good deeds",
      assignedActivities:"Task-to-child links", taskSubmissions:"Task submissions", starTransactions:"Star history",
      rewards:"Rewards", rewardRequests:"Reward requests", badges:"Badges", childAchievements:"Badges earned",
      weeklySchedules:"Weekly themes", monthlyChallenges:"Monthly themes", teamChallenges:"Brother Bond challenges",
      teamContributions:"Treasure Bank deposits", familyStarBank:"Family Treasure Bank", notifications:"Notifications",
      parentSettings:"Parent settings" };
    const pinsOk = !!userById("parent").pinHash;
    document.getElementById("counts").innerHTML = Object.keys(DB.schema).map(t => {
      const n = db[t].length, want = expected[t];
      if (want === undefined) return `<tr><td>${labels[t]}</td><td class="n">${n}</td></tr>`;
      return `<tr><td>${labels[t]}</td><td class="n ${n === want ? "ok" : "bad"}">${n} ${n === want ? "✅" : "❗ expected " + want}</td></tr>`;
    }).join("") + `<tr><td>Amma PIN set (scrambled)</td><td class="n ${pinsOk ? "ok" : "bad"}">${pinsOk ? "✅" : "❗"}</td></tr>`;

    const daily = id => DB.tasksFor(db, id).filter(a => a.type === "daily");  // all switched-on tasks, any day
    const sections = [
      ...boysList().map(c => [`${c.avatar} ${esc(c.name)}'s daily tasks`, "ol", daily(c.id).map(a => `${esc(a.name)} – ${a.stars} ⭐`)]),
      ["💖 Good deeds (all children)", "ol", db.activities.filter(a => a.type === "good_deed").map(a => `${esc(a.name)} – ${a.stars} ⭐`)],
      ["🎁 Reward shop", "ol", db.rewards.map(r => `${esc(r.name)} – ${r.cost} ⭐`)],
      ["📅 Weekly themes", "ul", db.weeklySchedules.map(w => `<b>${w.day}</b>: ${esc(w.theme)}`)],
      ["🗓️ Monthly themes", "ul", db.monthlyChallenges.map(m => `<b>Week ${m.week}</b>: ${esc(m.theme)}`)],
      ["🏅 Badges", "ul", db.badges.map(b => `${b.icon} ${esc(b.name)}`)],
    ];
    document.getElementById("lists").innerHTML = sections.map(([title, tag, items]) =>
      `<details><summary>${title} (${items.length})</summary><${tag}>${items.map(x => `<li>${x}</li>`).join("")}</${tag}></details>`).join("");
  }

  // ---------- Star history ----------
  function txLabel(t) {
    if (t.kind === "task") {
      const sub = db.taskSubmissions.find(s => s.id === t.submissionId);
      const a = sub && db.activities.find(x => x.id === sub.activityId);
      return (a && a.type === "good_deed" ? "💖 " : "✅ ") + esc(t.note || (a ? a.name : "Task"));
    }
    if (t.kind === "correction") return (t.correctsId ? "↩️ " : "✏️ ") + "Amma: " + esc(t.note);
    if (t.kind === "reward") return "🎁 " + esc(t.note || "Reward");
    if (t.kind === "mystery") return "🎁 Mystery Star Box" + (t.opened || canUndoView ? ": " + esc(t.note) : " (not opened yet)");
    if (t.kind === "bond") return "🤝 " + esc(t.note);
    if (t.kind === "bank") return "🏦 Put in the Family Treasure Bank";
    return "⭐ " + esc(t.note || t.kind);
  }
  let canUndoView = false;
  function historyList(childId, canUndo) {
    canUndoView = canUndo;
    const h = Stars.history(db, childId);
    if (!h.length) return `<p class="small">No stars yet. They'll show here once Amma approves a task.</p>`;
    const undone = new Set(db.starTransactions.map(t => t.correctsId).filter(Boolean));
    return `<ul class="hist">${h.slice(0, canUndo ? 200 : 30).map(t => {
      const d = new Date(t.createdAt);
      const when = d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
      const undo = canUndo && !t.correctsId && !undone.has(t.id) ? `<button class="link" data-undo="${t.id}">Undo</button>` : (undone.has(t.id) ? `<span class="small">undone</span>` : "");
      return `<li class="${undone.has(t.id) ? "struck" : ""}"><div><div>${txLabel(t)}</div><div class="small">${when} · balance ${t.after}</div></div>
        <div class="amt ${t.amount > 0 ? "ok" : "bad"}">${t.amount > 0 ? "+" : ""}${t.amount}${undo ? "<br>" + undo : ""}</div></li>`;
    }).join("")}</ul>`;
  }
  function showHistory(childId, message) {
    const c = db.children.find(x => x.id === childId);
    const draw = msg => {
      $app.innerHTML = `
        <div class="topbar"><h2>📜 ${esc(c.name)}'s stars</h2><button class="btn grey" id="back">Back</button></div>
        ${msg ? `<p class="msg ${msg.ok ? "ok" : "bad"}">${esc(msg.text)}</p>` : ""}
        <div class="card">${face(c)}
          <div class="info"><div class="name">${DB.balance(db, childId)} ⭐</div>
          <div class="small">Earned this week +${Stars.earnedSince(db, childId, Stars.weekStart())} · this month +${Stars.earnedSince(db, childId, Stars.monthStart())}</div></div></div>
        <div class="box edit"><b>✏️ Fix stars</b>
          <div class="small">Use + to add (for example 3) or - to remove (for example -2). A reason is required and is saved in the history.</div>
          <div class="row"><label style="white-space:nowrap">⭐ <input class="tstars" id="amt" type="number" inputmode="numeric" placeholder="3"></label>
          <input class="tname" id="why" placeholder="Reason, e.g. Approved by mistake" style="margin:0"></div>
          <p class="center"><button class="btn small-btn" id="fix">Save</button></p></div>
        <h2>History (newest first)</h2>
        <div class="box">${historyList(childId, true)}</div>`;
      document.getElementById("back").onclick = () => go("parent");
      document.getElementById("fix").onclick = () => {
        const r = Stars.correct(db, childId, Number(document.getElementById("amt").value), document.getElementById("why").value);
        if (r.ok) save();
        draw(r.ok ? { ok: true, text: `Saved: ${r.row.amount > 0 ? "+" : ""}${r.row.amount} ⭐ ✅` } : { ok: false, text: r.error });
      };
      $app.querySelectorAll("[data-undo]").forEach(b => b.onclick = () => {
        const r = Stars.undo(db, b.dataset.undo);
        if (r.ok) save();
        draw(r.ok ? { ok: true, text: `Undone ✅ (${r.row.amount > 0 ? "+" : ""}${r.row.amount} ⭐)` } : { ok: false, text: r.error });
      });
    };
    draw(message ? { ok: true, text: message } : null);
  }

  // ---------- Start fresh (parent only, needs PIN + typing RESET) ----------
  function showReset() {
    pinPad({
      title: "🧹 Start fresh: type your Amma PIN",
      length: Auth.pinLength(userById("parent")),
      extra: `<p><button class="link" id="back">Cancel</button></p>`,
      onDone: async (pin, pad) => {
        const r = await Auth.checkPin(db, "parent", pin); save();
        if (!r.ok) { pad.shake(); pad.clear(); pad.msg(r.error); return; }
        $app.innerHTML = `
          <div class="box center"><div class="name">🧹 Start fresh?</div>
            <p>This clears <b>all stars, star history and task ticks</b> for both boys. It <b>can't be undone</b>.</p>
            <p>Tasks, good deeds, rewards, PINs, animals and colours stay.</p>
            <p>Type <b>RESET</b> to confirm:</p>
            <input class="codein" id="confirm" autocomplete="off">
            <div class="msg" id="rmsg"></div>
            <p><button class="btn" id="go">Start fresh</button> <button class="link" id="cancel">Cancel</button></p></div>`;
        document.getElementById("cancel").onclick = () => go("parent");
        document.getElementById("go").onclick = () => {
          if (document.getElementById("confirm").value.trim().toUpperCase() !== "RESET") {
            const m = document.getElementById("rmsg"); m.textContent = "Please type RESET to confirm."; m.className = "msg bad"; return; }
          Stars.resetAll(db); save(); go("parent", "All fresh! Both boys start from 0 ⭐");
        };
      },
    });
    document.getElementById("back").onclick = () => go("parent");
  }

  const waitingCount = () => Flow.pending(db).length + Shop.pending(db).length + Bond.pending(db).length;
  const boysList = () => db.children.filter(c => c.kind === "child");
  const pickBoys = (who) => `<div class="picks">${boysList().map(c => `<button class="btn ${c.id === who ? "" : "grey"}" data-who="${c.id}">${c.avatar} ${esc(c.name)}</button>`).join(" ")}</div>`;

  // ---------- Mystery Star Box (parent only) ----------
  function showMystery() {
    let who = boysList()[0].id;
    const draw = msg => {
      $app.innerHTML = `
        <div class="topbar"><h2>🎁 Mystery Star Box</h2><button class="btn grey" id="back">Back</button></div>
        ${msg ? `<p class="msg ${msg.ok ? "ok" : "bad"}">${esc(msg.text)}</p>` : ""}
        <p class="small">Saw an unexpected good deed? Pack a box with a surprise 1 to 5 stars. He unwraps it on his page.</p>
        ${pickBoys(who)}
        <div class="box edit"><input class="tname" id="why" placeholder="What did he do? e.g. Tidied up without being asked">
          <p class="center"><button class="btn" id="pack">🎁 Pack the box</button></p></div>`;
      document.getElementById("back").onclick = () => go("parent");
      $app.querySelectorAll("[data-who]").forEach(b => b.onclick = () => { who = b.dataset.who; draw(); });
      document.getElementById("pack").onclick = () => {
        const r = Mystery.pack(db, who, document.getElementById("why").value);
        if (r.ok) save();
        const c = db.children.find(x => x.id === who);
        draw(r.ok ? { ok: true, text: `Packed! ${c.name} will find ${r.row.amount} ⭐ inside. Shh, it's a surprise 🤫` } : { ok: false, text: r.error });
      };
    };
    draw(null);
  }

  // ---------- Brother Bond Challenge (parent only) ----------
  function showBond() {
    const draw = msg => {
      const label = { active: "Running", done: "🎉 Done", stopped: "Stopped" };
      $app.innerHTML = `
        <div class="topbar"><h2>🤝 Brother Bond</h2><button class="btn grey" id="back">Back</button></div>
        ${msg ? `<p class="msg ${msg.ok ? "ok" : "bad"}">${esc(msg.text)}</p>` : ""}
        <p class="small">Shared challenges. Either boy taps "We did it together!", you approve, and when the bar is full both boys get the stars.</p>
        ${db.teamChallenges.map(ch => { const n = Bond.progress(db, ch.id); return `<div class="box">
          <div class="row"><b>${ch.icon || "🌟"} ${esc(ch.name)}</b><span class="small">${label[ch.status]}</span></div>
          ${bar(n / ch.goal * 100, "linear-gradient(90deg,#74c0fc,#b197fc)")}
          <div class="row"><span class="small">${n} of ${ch.goal} times · +${ch.stars} ⭐ each</span>
          ${ch.status === "active" ? `<button class="link" data-stop="${ch.id}">Stop</button>` : `<button class="btn small-btn" data-again="${ch.id}">Start again</button>`}</div></div>`; }).join("")}
        <div class="box edit new"><b>➕ New challenge</b>
          <input class="tname" id="cname" placeholder="e.g. Tidy the room together">
          <div class="row"><label style="white-space:nowrap">Times <input class="tstars" id="cgoal" type="number" inputmode="numeric" value="5"></label>
          <label style="white-space:nowrap">⭐ each <input class="tstars" id="cstars" type="number" inputmode="numeric" value="5"></label>
          <button class="btn small-btn" id="cadd">Add</button></div></div>`;
      document.getElementById("back").onclick = () => go("parent");
      $app.querySelectorAll("[data-stop]").forEach(b => b.onclick = () => { Bond.stop(db, b.dataset.stop); save(); draw({ ok: true, text: "Stopped." }); });
      $app.querySelectorAll("[data-again]").forEach(b => b.onclick = () => { Bond.restart(db, b.dataset.again); save(); draw({ ok: true, text: "Started again from 0 ✅" }); });
      document.getElementById("cadd").onclick = () => {
        const r = Bond.add(db, { name: document.getElementById("cname").value, goal: Number(document.getElementById("cgoal").value), stars: Number(document.getElementById("cstars").value) });
        if (r.ok) save();
        draw(r.ok ? { ok: true, text: `Added: ${r.row.name} ✅` } : { ok: false, text: r.error });
      };
    };
    draw(null);
  }

  // ---------- Family Treasure Bank (parent only) ----------
  function showBank() {
    const draw = msg => {
      const b = Bank.info(db), total = Bank.total(db);
      const who = x => x.by === "viyouhan" ? "🐣 Viyouhan" : x.by === "amma" ? "👩 Amma" : x.by === "spend" ? "🎉 Spent on" : (db.children.find(c => c.id === x.by) || {}).name;
      $app.innerHTML = `
        <div class="topbar"><h2>🏦 Treasure Bank</h2><button class="btn grey" id="back">Back</button></div>
        ${msg ? `<p class="msg ${msg.ok ? "ok" : "bad"}">${esc(msg.text)}</p>` : ""}
        <div class="box"><div class="row"><b>🏺 ${esc(b.goalName)}</b><span>${total} / ${b.goal} ⭐</span></div>
          ${bar(total / b.goal * 100, "linear-gradient(90deg,#ffd43b,#ff922b)")}
          ${total >= b.goal ? `<p class="center"><button class="btn" id="spend">🎉 The jar is full! Celebrate and start again</button></p>` : ""}</div>
        ${db.children.some(c => c.id === "viyouhan") ? `<div class="box edit"><b>💛 Viyouhan's happy moment</b>
          <input class="tname" id="vnote" placeholder="e.g. First giggle with Rihan">
          <div class="row"><label style="white-space:nowrap">⭐ <input class="tstars" id="vamt" type="number" inputmode="numeric" value="3"></label><button class="btn small-btn" id="vadd">Add to the jar</button></div></div>` : ""}
        <div class="box edit"><b>👩 Amma adds stars</b>
          <div class="row"><label style="white-space:nowrap">⭐ <input class="tstars" id="aamt" type="number" inputmode="numeric" value="5"></label><button class="btn small-btn" id="aadd">Add to the jar</button></div></div>
        <div class="box edit"><b>🎯 Family goal</b>
          <input class="tname" id="gname" value="${esc(b.goalName)}">
          <div class="row"><label style="white-space:nowrap">⭐ <input class="tstars" id="ggoal" type="number" inputmode="numeric" value="${b.goal}"></label><button class="btn small-btn" id="gsave">💾</button></div></div>
        <h2>Who put stars in</h2>
        <div class="box"><ul class="hist">${db.teamContributions.slice().reverse().slice(0, 50).map(x => `<li><div>${esc(who(x) || "")}${x.note ? ": " + esc(x.note) : ""}<div class="small">${new Date(x.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</div></div><div class="amt ${x.amount > 0 ? "ok" : "bad"}">${x.amount > 0 ? "+" : ""}${x.amount}</div></li>`).join("") || `<li class="small">Nothing yet.</li>`}</ul></div>`;
      document.getElementById("back").onclick = () => go("parent");
      const done = (r, text) => { if (r.ok) save(); draw(r.ok ? { ok: true, text } : { ok: false, text: r.error }); };
      if (document.getElementById("vadd")) document.getElementById("vadd").onclick = () => done(Bank.parentAdd(db, "viyouhan", Number(document.getElementById("vamt").value), document.getElementById("vnote").value), "💛 Happy moment saved in the jar!");
      document.getElementById("aadd").onclick = () => done(Bank.parentAdd(db, "amma", Number(document.getElementById("aamt").value), ""), "Added to the jar ✅");
      document.getElementById("gsave").onclick = () => done(Bank.setGoal(db, document.getElementById("gname").value, Number(document.getElementById("ggoal").value)), "Goal saved ✅");
      const sp = document.getElementById("spend"); if (sp) sp.onclick = () => done(Bank.spend(db), "🎉 Enjoy your family treat! The jar starts again.");
    };
    draw(null);
  }

  // ---------- Weekly badges (parent only) ----------
  function showBadge() {
    let who = boysList()[0].id;
    const draw = msg => {
      const mine = new Set(Badges.thisWeek(db, who).map(a => a.badgeId));
      $app.innerHTML = `
        <div class="topbar"><h2>🏅 Give a badge</h2><button class="btn grey" id="back">Back</button></div>
        ${msg ? `<p class="msg ${msg.ok ? "ok" : "bad"}">${esc(msg.text)}</p>` : ""}
        <p class="small">Badges are for this week (from Monday). Each badge once a week per boy.</p>
        ${pickBoys(who)}
        <div class="shelf">${db.badges.map(b => `<button class="badge pickb ${mine.has(b.id) ? "earned" : ""}" data-badge="${b.id}" ${mine.has(b.id) ? "disabled" : ""}><div class="bicon">${b.icon}</div><div>${esc(b.name)}</div><div class="small">${mine.has(b.id) ? "✅ This week" : "Tap to give"}</div></button>`).join("")}</div>`;
      document.getElementById("back").onclick = () => go("parent");
      $app.querySelectorAll("[data-who]").forEach(b => b.onclick = () => { who = b.dataset.who; draw(); });
      $app.querySelectorAll("[data-badge]").forEach(b => b.onclick = () => {
        const r = Badges.give(db, who, b.dataset.badge); if (r.ok) save();
        const c = db.children.find(x => x.id === who), bd = db.badges.find(x => x.id === b.dataset.badge);
        draw(r.ok ? { ok: true, text: `${bd.icon} ${bd.name} given to ${c.name}!` } : { ok: false, text: "Already given this week." });
      });
    };
    draw(null);
  }

  // ---------- Backups (parent only) ----------
  function showBackup(message) {
    const draw = async msg => {
      const snaps = ((await Store.get("snapshots").catch(() => null)) || []).slice().reverse();
      const n = Backup.daysSince(db);
      $app.innerHTML = `
        <div class="topbar"><h2>💾 Backups</h2><button class="btn grey" id="back">Back</button></div>
        ${msg ? `<p class="msg ${msg.ok ? "ok" : "bad"}">${esc(msg.text)}</p>` : ""}
        <div class="box"><b>💾 Save a backup file</b>
          <p class="small">Saves everything (stars, history, tasks, rewards, PINs) in one file. Keep it in Google Drive, or send it to yourself on WhatsApp. Do this once a week.</p>
          <p class="small">Last backup: <b>${n === null ? "never" : n === 0 ? "today" : n + " days ago"}</b></p>
          <p class="center"><button class="btn" id="save">💾 Save backup now</button></p></div>
        <div class="box"><b>📂 Restore from a backup file</b>
          <p class="small">Use this on a new phone, or if the data was lost. It replaces everything on this phone with the backup.</p>
          <input type="file" id="file" accept=".json,application/json" class="filein">
          <div id="check"></div></div>
        <div class="box"><b>🕒 Automatic copies on this phone</b>
          <p class="small">The app keeps a copy every week (the 4 newest). These help if something goes wrong, but they are lost with the phone, so still save backup files.</p>
          <ul class="hist">${snaps.map((sn, i) => `<li><div>${new Date(sn.at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</div><button class="link" data-snap="${i}">Restore this</button></li>`).join("") || `<li class="small">The first copy is made next time the app opens.</li>`}</ul></div>`;
      document.getElementById("back").onclick = () => go("parent");
      document.getElementById("save").onclick = async () => {
        const json = Backup.make(db), name = Backup.fileName();
        const file = new File([json], name, { type: "application/json" });
        let shared = false;
        try {
          if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: "I Siblings backup" }); shared = true; }
        } catch (e) { if (e.name === "AbortError") return draw({ ok: false, text: "Not saved. Tap Save backup now to try again." }); }
        if (!shared) { const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
        settings().lastBackup = new Date().toISOString(); save();
        draw({ ok: true, text: shared ? `Backup shared ✅ (${name})` : `Backup saved to Downloads ✅ (${name})` });
      };
      const confirmRestore = (res, from) => {
        const s = res.summary;
        document.getElementById("check").innerHTML = `<div class="note">
          <b>This backup${res.savedAt ? " from " + new Date(res.savedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : ""}</b> has:<br>
          ${esc(s.kids)}<br>${s.entries} star entries · ${s.tasks} tasks and deeds · ${s.rewards} rewards<br>Last activity: ${s.lastActivity}
          <p>It will <b>replace everything</b> on this phone. Type <b>RESTORE</b> to confirm:</p>
          <input class="codein" id="rconfirm" autocomplete="off"><div class="msg" id="rmsg"></div>
          <p class="center"><button class="btn" id="dorestore">📂 Restore</button></p></div>`;
        if (from === "snap") window.scrollTo(0, document.body.scrollHeight);
        document.getElementById("dorestore").onclick = async () => {
          if (document.getElementById("rconfirm").value.trim().toUpperCase() !== "RESTORE") {
            const m = document.getElementById("rmsg"); m.textContent = "Please type RESTORE to confirm."; m.className = "msg bad"; return; }
          await Store.queue; await Backup.restore(res.data); Session.end(); location.reload();
        };
      };
      document.getElementById("file").onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        const res = Backup.check(await f.text());
        if (!res.ok) { document.getElementById("check").innerHTML = `<p class="msg bad">${esc(res.error)}</p>`; return; }
        confirmRestore(res, "file");
      };
      $app.querySelectorAll("[data-snap]").forEach(b => b.onclick = () => {
        const res = Backup.check(JSON.stringify({ app: APP_ID, format: 1, savedAt: snaps[+b.dataset.snap].at, data: JSON.parse(snaps[+b.dataset.snap].json) }));
        if (!res.ok) { document.getElementById("check").innerHTML = `<p class="msg bad">${esc(res.error)}</p>`; return; }
        confirmRestore(res, "snap");
      });
    };
    draw(message ? { ok: true, text: message } : null);
  }

  // ---------- Approvals (parent area) ----------
  function renderApprovals() {
    const list = Flow.pending(db).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const reqs = Shop.pending(db).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const el = document.getElementById("approvals");
    const bonds = Bond.pending(db);
    if (!list.length && !reqs.length && !bonds.length) { el.innerHTML = `<div class="box center">✨ Nothing waiting for approval.</div>`; return; }
    el.innerHTML = (bonds.length ? `<h2>🤝 Brother Bond (${bonds.length})</h2>` + bonds.map(e => {
      const c = db.children.find(x => x.id === e.childId), ch = db.teamChallenges.find(x => x.id === e.challengeId);
      return `<div class="box appr"><div class="row">${face(c, "avatar sm")}
        <div class="info"><b>${esc(c.name)}</b> says: we did "${esc(ch.name)}" together<div class="small">${Bond.progress(db, ch.id)} of ${ch.goal} so far · both get +${ch.stars} ⭐ when full</div></div></div>
        <div class="row btns"><button class="btn" data-bok="${e.id}">✅ Approve</button><button class="btn grey" data-bno="${e.id}">↩️ Not yet</button></div></div>`;
    }).join("") : "") + (reqs.length ? `<h2>🎁 Reward requests (${reqs.length})</h2>` + reqs.map(r => {
      const c = db.children.find(x => x.id === r.childId), rw = db.rewards.find(x => x.id === r.rewardId);
      const bal = DB.balance(db, r.childId);
      return `<div class="box appr"><div class="row">${face(c, "avatar sm")}
        <div class="info"><b>${esc(c.name)}</b> wants: ${esc(rw.name)}<div class="small">${r.cost} ⭐ · he has ${bal} ⭐ · after: ${bal - r.cost} ⭐</div></div></div>
        <div class="row btns"><button class="btn" data-rok="${r.id}">✅ Approve</button><button class="btn grey" data-rno="${r.id}">↩️ Not now</button></div></div>`;
    }).join("") : "") + (!list.length ? "" : `<h2>🔔 Waiting for approval (${list.length})</h2>` + list.map(s => {
      const c = db.children.find(x => x.id === s.childId), a = db.activities.find(x => x.id === s.activityId);
      const when = s.date === today() ? "today" : "for " + dayLabel(s.date) + " (marked late)";
      return `<div class="box appr"><div class="row">${face(c, "avatar sm")}
        <div class="info"><b>${esc(c.name)}</b>: ${esc(a.name)}<div class="small">${a.stars} ⭐ · ${a.type === "good_deed" ? "good deed" : "task"} · ${when}</div></div></div>
        <div class="row btns"><button class="btn" data-ok="${s.id}">✅ Approve</button><button class="btn grey" data-no="${s.id}">↩️ Not yet</button></div></div>`;
    }).join("") + (list.length > 1 ? `<p class="center"><button class="btn" id="okall">✅ Approve all ${list.length}</button></p>` : ""));
    const after = msg => { save(); showParent(msg); };
    el.querySelectorAll("[data-rok]").forEach(b => b.onclick = () => { const r = Shop.approve(db, b.dataset.rok); after(r.ok ? `Reward approved: ${r.row.amount} ⭐ for ${db.children.find(c => c.id === r.row.childId).name} 🎁` : r.error); });
    el.querySelectorAll("[data-rno]").forEach(b => b.onclick = () => { Shop.decline(db, b.dataset.rno); after("Not now. No stars were taken."); });
    el.querySelectorAll("[data-bok]").forEach(b => b.onclick = () => { const r = Bond.approve(db, b.dataset.bok); after(r.finished ? `🎉 "${r.challenge.name}" is complete! Both boys got +${r.challenge.stars} ⭐` : r.ok ? "Approved ✅ One step closer!" : r.error); });
    el.querySelectorAll("[data-bno]").forEach(b => b.onclick = () => { Bond.returnIt(db, b.dataset.bno); after("Sent back. No stars were taken."); });
    el.querySelectorAll("[data-ok]").forEach(b => b.onclick = () => { const r = Flow.approve(db, b.dataset.ok); after(r.ok ? `Approved: +${r.row.amount} ⭐ for ${db.children.find(c => c.id === r.row.childId).name}` : r.error); });
    el.querySelectorAll("[data-no]").forEach(b => b.onclick = () => { Flow.returnIt(db, b.dataset.no); after("Sent back. No stars were taken."); });
    const all = document.getElementById("okall");
    if (all) all.onclick = () => { let n = 0; list.forEach(s => { if (Flow.approve(db, s.id).ok) n++; }); after(`Approved ${n} ✅`); };
  }

  // A date in the current week for a day number (Monday = 0), used for the day chips.
  const dateOfDay = i => addDays(Stars.weekStart(), i);
  // Little coloured bars, one per day.
  function weekBars(perDay) {
    const entries = Object.entries(perDay), max = Math.max(5, ...entries.map(e => e[1]));
    const many = entries.length > 7;
    return `<div class="bars ${many ? "many" : ""}">${entries.map(([day, n]) => `<div class="bcol" title="${day}: ${n} ⭐">
      <div class="bval">${!many && n ? n : ""}</div><div class="bbar ${day === today() ? "today" : ""}" style="height:${Math.max(3, n / max * 70)}px"></div>
      <div class="blab">${many ? (parseDay(day).getDate() % 5 === 1 ? parseDay(day).getDate() : "") : DAY_NAMES[Plan.dayIndex(day)].slice(0, 2)}</div></div>`).join("")}</div>`;
  }

  // ---------- Planner: daily and monthly themes (parent only) ----------
  function showPlanner() {
    const draw = msg => {
      $app.innerHTML = `
        <div class="topbar"><h2>📅 Planner</h2><button class="btn grey" id="back">Back</button></div>
        ${msg ? `<p class="msg ${msg.ok ? "ok" : "bad"}">${esc(msg.text)}</p>` : ""}
        <div class="box edit"><b>Daily themes</b>
          ${DAY_NAMES.map(dn => `<label class="prow"><span>${dn.slice(0, 3)}</span><input class="tname dtheme" value="${esc(db.weeklySchedules.find(w => w.day === dn).theme)}"></label>`).join("")}</div>
        <div class="box edit"><b>Monthly themes</b>
          ${db.monthlyChallenges.map(m => `<label class="prow"><span>Week ${m.week}</span><input class="tname wtheme" value="${esc(m.theme)}"></label>`).join("")}
          <div class="small">Days 1–7 are week 1, 8–14 week 2, 15–21 week 3, and 22 onwards week 4.</div></div>
        <p class="center"><button class="btn" id="saveth">💾 Save themes</button></p>
        <p class="small center">To choose which days a task appears, go to ✏️ Edit tasks.</p>`;
      document.getElementById("back").onclick = () => go("parent");
      document.getElementById("saveth").onclick = () => {
        const r = Plan.setThemes(db, [...$app.querySelectorAll(".dtheme")].map(i => i.value), [...$app.querySelectorAll(".wtheme")].map(i => i.value));
        if (r.ok) save();
        draw(r.ok ? { ok: true, text: "Themes saved ✅" } : { ok: false, text: r.error });
      };
    };
    draw(null);
  }

  // ---------- Reports (parent only) ----------
  function showReports() {
    const kinds = [["thisWeek", "This week"], ["lastWeek", "Last week"], ["thisMonth", "This month"], ["lastMonth", "Last month"]];
    let k = "thisWeek";
    const draw = () => {
      const r = Report.range(k);
      const boys = db.children.filter(c => c.kind === "child");
      const reps = boys.map(c => [c, Report.forChild(db, c.id, r.from, r.to)]);
      const fmt = s => parseDay(s).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      $app.innerHTML = `
        <div class="topbar"><h2>📊 Reports</h2><button class="btn grey" id="back">Back</button></div>
        <div class="picks">${kinds.map(([id, label]) => `<button class="btn small-btn ${id === k ? "" : "grey"}" data-k="${id}">${label}</button>`).join(" ")}</div>
        <div class="box center total">${r.label}, ${fmt(r.from)} – ${fmt(r.to)}<br>👨‍👩‍👦‍👦 Family stars earned: <b>${reps.reduce((n, x) => n + x[1].earned, 0)} ⭐</b></div>
        ${reps.map(([c, x]) => `<div class="box">
          <div class="row"><div class="name">${c.avatar} ${esc(c.name)}</div><div class="name">+${x.earned} ⭐</div></div>
          <table>
            <tr><td>✅ Tasks done</td><td class="n">${x.tasksDone} of ${x.possible} (${x.pct}%)</td></tr>
            <tr><td colspan="2">${bar(x.pct, "linear-gradient(90deg,#8ce99a,#38d9a9)")}</td></tr>
            <tr><td>💖 Good deeds</td><td class="n">${x.deeds}</td></tr>
            <tr><td>🎁 Stars spent on rewards</td><td class="n">${x.spent}</td></tr>
            <tr><td>🌟 Best day</td><td class="n">${x.bestDay ? fmt(x.bestDay) + " (" + DAY_NAMES[Plan.dayIndex(x.bestDay)].slice(0, 3) + ")" : "–"}</td></tr>
          </table>
          ${weekBars(x.perDay)}</div>`).join("")}
        <p class="small center">"Tasks possible" counts each day's tasks up to today, using the task days set now.</p>`;
      document.getElementById("back").onclick = () => go("parent");
      $app.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { k = b.dataset.k; draw(); });
    };
    draw();
  }

  // ---------- Edit rewards (parent only) ----------
  function showEditRewards() {
    const draw = msg => {
      $app.innerHTML = `
        <div class="topbar"><h2>🎁 Edit rewards</h2><button class="btn grey" id="back">Back</button></div>
        ${msg ? `<p class="msg ${msg.ok ? "ok" : "bad"}">${esc(msg.text)}</p>` : ""}
        <p class="small">Change a name, price or description, then tap 💾. Switching a reward off hides it from the shop.</p>
        ${db.rewards.slice().sort((a, b) => a.cost - b.cost).map(r => `<div class="box edit ${r.available ? "" : "off"}">
          <input class="tname" data-id="${r.id}" value="${esc(r.name)}" aria-label="Reward name">
          <input class="tname tdesc" data-id="${r.id}" value="${esc(r.description || "")}" placeholder="Description (optional)">
          <div class="row"><label style="white-space:nowrap">⭐ <input class="tstars" type="number" inputmode="numeric" min="1" data-id="${r.id}" value="${r.cost}"></label>
          <label><input type="checkbox" class="tact" data-id="${r.id}" ${r.available ? "checked" : ""}> On</label>
          <button class="btn small-btn" data-save="${r.id}">💾</button></div></div>`).join("")}
        <div class="box edit new"><b>➕ Add a new reward</b>
          <input class="tname" id="newName" placeholder="Name, e.g. Trip to the park">
          <input class="tname" id="newDesc" placeholder="Description (optional)">
          <div class="row"><label style="white-space:nowrap">⭐ <input class="tstars" id="newCost" type="number" inputmode="numeric" min="1" value="30"></label>
          <button class="btn small-btn" id="add">Add</button></div></div>`;
      document.getElementById("back").onclick = () => go("parent");
      const val = (sel, id) => $app.querySelector(`${sel}[data-id="${id}"]`);
      $app.querySelectorAll("[data-save]").forEach(b => b.onclick = () => {
        const id = b.dataset.save;
        const r = Shop.editReward(db, id, { name: val(".tname:not(.tdesc)", id).value, description: val(".tdesc", id).value,
          cost: Number(val(".tstars", id).value), available: val(".tact", id).checked });
        if (r.ok) save();
        draw(r.ok ? { ok: true, text: `Saved: ${r.row.name} ✅` } : { ok: false, text: r.error });
      });
      document.getElementById("add").onclick = () => {
        const r = Shop.addReward(db, { name: document.getElementById("newName").value, description: document.getElementById("newDesc").value,
          cost: Number(document.getElementById("newCost").value) });
        if (r.ok) save();
        draw(r.ok ? { ok: true, text: `Added: ${r.row.name} ✅` } : { ok: false, text: r.error });
      };
    };
    draw(null);
  }

  // ---------- Give a good deed directly (parent only) ----------
  function showGive(message) {
    const boys = db.children.filter(c => c.kind === "child");
    let who = boys[0].id, day = today();
    const draw = msg => {
      const tasks = Plan.tasksOn(db, who, day);
      const deeds = DB.tasksFor(db, who).filter(a => a.type === "good_deed");
      const row = a => { const st = Flow.todayFor(db, who, a.id, day); return `<li class="task ${st ? st.status : ""}"><div><b>${esc(a.name)}</b><div class="small">${a.stars} ⭐</div></div>
          ${st && st.status === "approved" ? `<span class="pill done">✅ Done</span>` : `<button class="btn small-btn" data-give="${a.id}">${st ? "Approve" : "Mark done"} +${a.stars} ⭐</button>`}</li>`; };
      $app.innerHTML = `
        <div class="topbar"><h2>💖 Mark done for a boy</h2><button class="btn grey" id="back">Back</button></div>
        ${msg ? `<p class="msg ok">${esc(msg)}</p>` : ""}
        <p class="small">Saw a good deed, or a task he forgot to tick? Pick the boy and the day (up to 6 days back). Stars are given straight away, once.</p>
        <div class="picks">${boys.map(c => `<button class="btn ${c.id === who ? "" : "grey"}" data-who="${c.id}">${c.avatar} ${esc(c.name)}</button>`).join(" ")}</div>
        ${dayStrip(day)}
        <h2>📋 Tasks on ${dayLabel(day)}</h2>
        <ul class="tasks">${tasks.map(row).join("") || `<li class="small">No tasks that day.</li>`}</ul>
        <h2>💖 Good deeds</h2>
        <ul class="tasks">${deeds.map(row).join("")}</ul>`;
      document.getElementById("back").onclick = () => go("parent");
      $app.querySelectorAll("[data-who]").forEach(b => b.onclick = () => { who = b.dataset.who; draw(); });
      $app.querySelectorAll("[data-day]").forEach(b => b.onclick = () => { day = b.dataset.day; draw(); });
      $app.querySelectorAll("[data-give]").forEach(b => b.onclick = () => {
        const r = Flow.give(db, who, b.dataset.give, day); save();
        const c = db.children.find(x => x.id === who);
        draw(r.ok ? `+${r.row.amount} ⭐ for ${c.name} (${dayLabel(day)}) 🎉` : r.error);
      });
    };
    draw(message);
  }

  // ---------- Edit tasks (parent only) ----------
  function showEditTasks(message) {
    const groups = [...boysList().map(c => [c.id, "daily", `${c.avatar} ${c.name}'s tasks`]), [null, "good_deed", "💖 Good deeds (everyone)"]];
    let g = 0;
    const draw = msg => {
      const [childId, type, title] = groups[g];
      const ids = new Set(db.assignedActivities.filter(x => !childId || x.childId === childId).map(x => x.activityId));
      const items = db.activities.filter(a => a.type === type && ids.has(a.id));
      $app.innerHTML = `
        <div class="topbar"><h2>✏️ Edit tasks</h2><button class="btn grey" id="back">Back</button></div>
        <div class="picks">${groups.map((x, i) => `<button class="btn ${i === g ? "" : "grey"}" data-g="${i}">${x[2]}</button>`).join(" ")}</div>
        ${msg ? `<p class="msg ${msg.ok ? "ok" : "bad"}">${esc(msg.text)}</p>` : ""}
        <p class="small">Change a name or star value, then tap 💾. Switching a task off hides it but keeps the stars already earned.</p>
        ${items.map(a => `<div class="box edit ${a.active === false ? "off" : ""}">
          <input class="tname" data-id="${a.id}" value="${esc(a.name)}" aria-label="Task name">
          <div class="row"><label>⭐ <input class="tstars" type="number" inputmode="numeric" min="1" max="100" data-id="${a.id}" value="${a.stars}"></label>
          <label><input type="checkbox" class="tact" data-id="${a.id}" ${a.active === false ? "" : "checked"}> On</label>
          <button class="btn small-btn" data-save="${a.id}">💾</button></div>
          ${type === "daily" ? `<div class="days">${DAY_NAMES.map((n, i) => `<label class="daychip"><input type="checkbox" class="tday" data-id="${a.id}" data-day="${i}" ${Plan.isOn(a, dateOfDay(i)) ? "checked" : ""}><span>${n.slice(0, 2)}</span></label>`).join("")}
            <span class="small">${Plan.daysLabel(a)}</span></div>` : ""}</div>`).join("")}
        <div class="box edit new"><b>➕ Add a new ${type === "daily" ? "task" : "good deed"}</b>
          <input class="tname" id="newName" placeholder="Name, e.g. Water the plants">
          <div class="row"><label>⭐ <input class="tstars" id="newStars" type="number" inputmode="numeric" min="1" max="100" value="2"></label>
          <button class="btn small-btn" id="add">Add</button></div></div>`;
      document.getElementById("back").onclick = () => go("parent");
      $app.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { g = +b.dataset.g; draw(); });
      const val = (cls, id) => $app.querySelector(`.${cls}[data-id="${id}"]`);
      $app.querySelectorAll("[data-save]").forEach(b => b.onclick = () => {
        const id = b.dataset.save;
        let r = Flow.editTask(db, id, { name: val("tname", id).value, stars: Number(val("tstars", id).value), active: val("tact", id).checked });
        const chips = [...$app.querySelectorAll(`.tday[data-id="${id}"]`)];
        if (r.ok && chips.length) { const dr = Plan.setDays(db, id, chips.filter(c => c.checked).map(c => +c.dataset.day)); if (!dr.ok) r = dr; }
        if (r.ok) save();
        draw(r.ok ? { ok: true, text: `Saved: ${r.row.name} ✅` } : { ok: false, text: r.error });
      });
      document.getElementById("add").onclick = () => {
        const r = Flow.addTask(db, { name: document.getElementById("newName").value, stars: Number(document.getElementById("newStars").value),
          type, childIds: childId ? [childId] : db.children.filter(c => c.kind === "child").map(c => c.id) });
        if (r.ok) save();
        draw(r.ok ? { ok: true, text: `Added: ${r.row.name} ✅` } : { ok: false, text: r.error });
      };
    };
    draw(message ? { ok: true, text: message } : null);
  }

  // A shower of stars for celebrations.
  function starRain() {
    for (let i = 0; i < 24; i++) {
      const s = document.createElement("div");
      s.className = "rain"; s.textContent = ["⭐", "🌟", "✨"][i % 3];
      s.style.left = Math.random() * 100 + "vw"; s.style.animationDelay = Math.random() * 0.8 + "s";
      document.body.appendChild(s); setTimeout(() => s.remove(), 2800);
    }
  }

  // ---------- Change PINs (parent only) ----------
  function showChangePins(message) {
    const people = [["parent", "👩 My Amma PIN (4 numbers)"]];
    $app.innerHTML = `
      <div class="topbar"><h2>🔑 Change PIN</h2><button class="btn grey" id="back">Back</button></div>
      ${message ? `<p class="msg ok">${esc(message)}</p>` : ""}
      ${people.map(([id, label]) => `<button class="card" data-u="${id}"><div class="info"><div class="name">${label}</div><div>Tap to change</div></div><div>✏️</div></button>`).join("")}
      <button class="card" id="newcode"><div class="info"><div class="name">🔑 New recovery code</div><div>Use this if you lost the paper</div></div><div>✏️</div></button>`;
    document.getElementById("back").onclick = () => go("parent");
    $app.querySelectorAll("[data-u]").forEach(b => b.onclick = () => newPinFor(b.dataset.u, false));
    document.getElementById("newcode").onclick = () => showRecovery(false);
  }

  // ---------- Safety tests ----------
  async function runSafetyTests() {
    const btn = document.getElementById("runTests"); btn.disabled = true; btn.textContent = "Testing…";
    const p = DB.practice();                                  // practice copy, never saved
    const now = new Date().toISOString();
    const results = [];
    const expect = (label, res, shouldWork) => results.push({ label, pass: res.ok === shouldWork, why: res.error || "" });
    const check = (label, pass, why = "") => results.push({ label, pass, why });

    // Stage 3: data rules
    const sub = DB.add(p, "taskSubmissions", { childId:"laksshan", activityId:"task-laksshan-1", date:"2026-12-10", status:"pending" }).row;
    expect("Laksshan submits 'Make bed'", { ok: !!sub }, true);
    expect("Submitting 'Make bed' twice on the same day is blocked",
      DB.add(p, "taskSubmissions", { childId:"laksshan", activityId:"task-laksshan-1", date:"2026-12-10", status:"pending" }), false);
    expect("Stars before parent approval are blocked",
      DB.add(p, "starTransactions", { childId:"laksshan", amount:2, kind:"task", submissionId:sub.id, createdAt:now }), false);
    sub.status = "approved";
    expect("After approval, 2 stars are credited",
      DB.add(p, "starTransactions", { childId:"laksshan", amount:2, kind:"task", submissionId:sub.id, createdAt:now }), true);
    expect("Crediting the same task a second time is blocked",
      DB.add(p, "starTransactions", { childId:"laksshan", amount:2, kind:"task", submissionId:sub.id, createdAt:now }), false);
    expect("Giving Laksshan's task stars to Rihan is blocked",
      DB.add(p, "starTransactions", { childId:"rihan", amount:2, kind:"task", submissionId:sub.id, createdAt:now }), false);
    expect("Taking stars away for a missed task is blocked",
      DB.add(p, "starTransactions", { childId:"rihan", amount:-3, kind:"missed", createdAt:now }), false);
    expect("Stars for a child who doesn't exist are blocked",
      DB.add(p, "starTransactions", { childId:"nobody", amount:2, kind:"bonus", createdAt:now }), false);
    expect("A task worth 0 stars is blocked", DB.add(p, "activities", { name:"Test", stars:0, type:"daily" }), false);
    check("Laksshan's balance is now 2 stars", DB.balance(p, "laksshan") === 2);

    // Stage 4: PINs and locks
    check("A 6-number Amma PIN is refused now (4 numbers only)", !!(await Auth.setPin(p, "parent", "482915")));
    await Auth.setPin(p, "parent", "4829");
    await Auth.setPin(p, "u-rihan", "3816");
    check("PINs are saved scrambled, not as typed", !JSON.stringify(p).includes('"4829"') && !JSON.stringify(p).includes('"3816"'));
    check("The right Amma PIN opens the parent area", (await Auth.checkPin(p, "parent", "4829")).ok);
    check("A wrong PIN is refused", !(await Auth.checkPin(p, "parent", "1112")).ok);
    check("Rihan's PIN can't open the parent area", !(await Auth.checkPin(p, "parent", "3816")).ok);
    check("Easy PINs like 1111 or 1234 are refused", !!Auth.pinProblem("1111", 4) && !!Auth.pinProblem("1234", 4));
    const t0 = Date.now(); let last;
    for (let i = 0; i < 5; i++) last = await Auth.checkPin(p, "u-rihan", "9999", t0);
    check("After 5 wrong tries, the app makes you wait", !!last.waitMs);
    check("While waiting, even the right PIN is refused", !(await Auth.checkPin(p, "u-rihan", "3816", t0 + 1000)).ok);
    check("After 1 minute, the right PIN works again", (await Auth.checkPin(p, "u-rihan", "3816", t0 + 61000)).ok);
    // Stage 13: an old 6-number Amma PIN still opens once, then asks for a new 4-number one.
    const oldAmma = { id: "parent", role: "parent", pinSalt: "s" }; oldAmma.pinHash = await Auth.hash("482915", "s");
    const op = { users: [oldAmma] };
    check("An old 6-number Amma PIN still works", Auth.pinLength(oldAmma) === 6 && (await Auth.checkPin(op, "parent", "482915")).ok);
    check("…and then the app asks for a new 4-number PIN", Auth.needsNewPin(oldAmma) && !Auth.needsNewPin(p.users.find(u => u.id === "parent")));
    const rihan = p.users.find(u => u.id === "u-rihan");
    check("Rihan can open his own page", Auth.canOpen(rihan, "child", "rihan"));
    check("Rihan can't open Laksshan's page", !Auth.canOpen(rihan, "child", "laksshan"));
    check("Rihan can't open the parent area", !Auth.canOpen(rihan, "parent"));
    check("Rihan can't change animals and colours", !Auth.canOpen(rihan, "look"));
    check("Rihan's page lists only Rihan's 11 tasks", DB.tasksFor(p, "rihan").filter(a => a.type === "daily").length === 11 &&
      DB.tasksFor(p, "rihan").every(a => !a.id.startsWith("task-laksshan")));
    // Stage 6: tasks and approvals
    const t1 = Flow.submit(p, "rihan", "task-rihan-4");                    // Complete homework, 3 stars
    check("Rihan taps 'I did it!' and it waits for Amma", t1.ok && t1.row.status === "pending" && DB.balance(p, "rihan") === 0);
    check("Tapping the same task twice today is blocked", !Flow.submit(p, "rihan", "task-rihan-4").ok);
    check("Rihan can't tick off Laksshan's task", !Flow.submit(p, "rihan", "task-laksshan-4").ok);
    check("Amma approves: exactly 3 stars are added", Flow.approve(p, t1.row.id).ok && DB.balance(p, "rihan") === 3);
    check("Approving the same task again adds nothing", !Flow.approve(p, t1.row.id).ok && DB.balance(p, "rihan") === 3);
    check("A star entry is saved in the history", p.starTransactions.filter(t => t.submissionId === t1.row.id).length === 1);
    const t2 = Flow.submit(p, "rihan", "task-rihan-1");
    Flow.returnIt(p, t2.row.id);
    check("'Not yet' takes no stars away", DB.balance(p, "rihan") === 3);
    check("After 'Not yet' he can try again", Flow.submit(p, "rihan", "task-rihan-1").ok);
    const fake = Flow.submit(p, "laksshan", "task-laksshan-2").row; fake.status = "approved";
    check("Changing a task's star value on the way is blocked",
      !DB.add(p, "starTransactions", { childId:"laksshan", amount:50, kind:"task", submissionId:fake.id, createdAt:now }).ok);
    check("Amma can give a good deed directly", Flow.give(p, "laksshan", "deed-1").ok && Flow.todayFor(p, "laksshan", "deed-1").status === "approved");
    check("A new day gives a fresh task list", !Flow.todayFor(p, "rihan", "task-rihan-4", addDays(today(), -1)) && Flow.submit(p, "rihan", "task-rihan-4", addDays(today(), -1)).ok);
    Flow.editTask(p, "task-rihan-2", { name: "Brush teeth", stars: 1, active: false });
    check("A switched-off task disappears from his list", DB.tasksFor(p, "rihan").filter(a => a.type === "daily").length === 10);
    check("A task with 0 stars or no name can't be saved", !!Flow.checkTask("", 2) && !!Flow.checkTask("Test", 0));
    check("Rihan can't open Give a good deed or Edit tasks", !Auth.canOpen(rihan, "give") && !Auth.canOpen(rihan, "editTasks"));
    // Stage 7: history, totals, corrections, start fresh
    const hist = Stars.history(p, "rihan");
    check("Star history adds up to the balance", hist.length > 0 && hist[0].after === DB.balance(p, "rihan"));
    check("Fixing stars without a reason is blocked", !Stars.correct(p, "rihan", 2, "").ok);
    check("Fixing stars below 0 is blocked", !Stars.correct(p, "rihan", -999, "Test").ok);
    const before = DB.balance(p, "rihan");
    check("Amma adds 2 bonus stars with a reason", Stars.correct(p, "rihan", 2, "Extra kind today").ok && DB.balance(p, "rihan") === before + 2);
    const firstTx = p.starTransactions.find(t => t.childId === "rihan" && t.kind === "task");
    const countBefore = p.starTransactions.length;
    check("Undo cancels an entry but keeps it in the history", Stars.undo(p, firstTx.id).ok && p.starTransactions.length === countBefore + 1 && p.starTransactions.includes(firstTx));
    check("The same entry can't be undone twice", !Stars.undo(p, firstTx.id).ok);
    check("This week's total counts only this week", Stars.earnedSince(p, "rihan", "2099-01-01") === 0 && Stars.earnedSince(p, "rihan", Stars.weekStart()) > 0);
    check("Rihan can't open star history, Fix stars or Start fresh", !Auth.canOpen(rihan, "history", "rihan") && !Auth.canOpen(rihan, "reset"));
    const tasksBefore = p.activities.length;
    Stars.resetAll(p);
    check("Start fresh: stars go to 0, tasks and PINs stay", DB.balance(p, "rihan") === 0 && p.starTransactions.length === 0 && p.activities.length === tasksBefore && !!p.users[0].pinHash);
    // Stage 8: reward shop
    Stars.correct(p, "laksshan", 40, "Practice stars");
    check("Laksshan can't ask for a reward he can't afford (250 ⭐)", !Shop.request(p, "laksshan", "reward-11").ok);
    const rq = Shop.request(p, "laksshan", "reward-3");                       // Choose favourite game, 25
    check("He asks for a 25 ⭐ reward and it waits; no stars taken yet", rq.ok && DB.balance(p, "laksshan") === 40);
    check("Asking for the same reward twice is blocked", !Shop.request(p, "laksshan", "reward-3").ok);
    check("Stars waiting for a reward can't be spent twice (40 - 25 leaves 15, not enough for 20)", !Shop.request(p, "laksshan", "reward-2").ok);
    check("Amma approves: exactly 25 stars are taken off", Shop.approve(p, rq.row.id).ok && DB.balance(p, "laksshan") === 15);
    check("Approving the same reward again takes nothing", !Shop.approve(p, rq.row.id).ok && DB.balance(p, "laksshan") === 15);
    check("The reward shows in his star history", Stars.history(p, "laksshan")[0].kind === "reward");
    const rq2 = Shop.request(p, "laksshan", "reward-1");                      // 15
    check("'Not now' takes no stars", rq2.ok && Shop.decline(p, rq2.row.id).ok && DB.balance(p, "laksshan") === 15);
    const rq3 = Shop.request(p, "laksshan", "reward-1");
    Stars.correct(p, "laksshan", -5, "Practice fix");
    check("If his stars dropped, approval is blocked (balance never below 0)", !Shop.approve(p, rq3.row.id).ok && DB.balance(p, "laksshan") === 10);
    Shop.editReward(p, "reward-2", { name: "Choose family music", cost: 20, description: "", available: false });
    Stars.correct(p, "laksshan", 30, "Practice stars");
    check("A switched-off reward can't be asked for", !Shop.request(p, "laksshan", "reward-2").ok);
    check("A reward with price 0 can't be saved", !!Shop.checkReward("Test", 0));
    check("Rihan can't open Edit rewards", !Auth.canOpen(rihan, "editRewards"));
    check("Rihan can't take stars off for Laksshan's reward",
      !DB.add(p, "starTransactions", { childId:"rihan", amount:-25, kind:"reward", rewardRequestId: rq.row.id, createdAt: now }).ok);
    // Stage 9: planner and reports
    Plan.setDays(p, "task-laksshan-3", [0, 1, 2, 3, 4]);                    // Pack school bag: school days
    check("'Pack school bag' set to school days shows on Monday", Plan.tasksOn(p, "laksshan", "2026-12-07").some(a => a.id === "task-laksshan-3"));
    check("…and not on Saturday (10 tasks that day)", Plan.tasksOn(p, "laksshan", "2026-12-12").length === 10);
    check("A task must have at least one day", !Plan.setDays(p, "task-laksshan-3", []).ok);
    check("A theme can't be left empty", !Plan.setThemes(p, ["", "a", "b", "c", "d", "e", "f"], ["a", "b", "c", "d"]).ok);
    check("Changing Monday's theme works", Plan.setThemes(p, ["Tidy day", "Learning", "Helping", "Respect and kindness", "Homework", "Teamwork", "Family"], ["A", "B", "C", "D"]).ok
      && p.weeklySchedules.find(w => w.day === "Monday").theme === "Tidy day");
    const rr = Report.range("lastWeek", new Date(2026, 11, 10));
    check("Last week runs Monday to Sunday", rr.from === "2026-11-30" && rr.to === "2026-12-06");
    const lm = Report.range("lastMonth", new Date(2026, 0, 15));
    check("Last month in January is December", lm.from === "2025-12-01" && lm.to === "2025-12-31");
    const wkR = Report.forChild(p, "laksshan", Stars.weekStart(), addDays(Stars.weekStart(), 6));
    check("This week's report adds up to his earned stars", wkR.earned === Stars.earnedSince(p, "laksshan", Stars.weekStart()) && wkR.spent === 25);
    check("Report counts tasks possible from the task days", Report.forChild(p, "laksshan", today(), today()).possible === Plan.tasksOn(p, "laksshan", today()).length);
    check("Rihan can't open Reports or Planner", !Auth.canOpen(rihan, "reports") && !Auth.canOpen(rihan, "planner"));
    // Stage 10: special features
    Stars.resetAll(p);
    check("Mystery box needs a reason", !Mystery.pack(p, "rihan", "").ok);
    const mb = Mystery.pack(p, "rihan", "Tidied up");
    check("Mystery box gives 1 to 5 stars, waiting to be opened", mb.ok && mb.row.amount >= 1 && mb.row.amount <= 5 && Mystery.unopened(p, "rihan").length === 1);
    Mystery.open(p, mb.row.id);
    check("After opening, no boxes are left", Mystery.unopened(p, "rihan").length === 0);
    check("There are 4 starter Brother Bond challenges", p.teamChallenges.length === 4 && Bond.active(p).length === 4);
    const b1 = Bond.log(p, "bond-1", "rihan");
    check("A brother logs 'Help each other'; it waits for Amma", b1.ok && Bond.progress(p, "bond-1") === 0);
    check("Logging again while waiting is blocked", !Bond.log(p, "bond-1", "laksshan").ok);
    Bond.approve(p, b1.row.id);
    for (let i = 0; i < 4; i++) Bond.approve(p, Bond.log(p, "bond-1", i % 2 ? "rihan" : "laksshan").row.id);
    check("After 5 approvals the challenge is done and BOTH boys get +5 once",
      p.teamChallenges[0].status === "done" && p.starTransactions.filter(t => t.kind === "bond").length === 2 && DB.balance(p, "laksshan") === 5);
    check("A finished challenge can't be logged", !Bond.log(p, "bond-1", "rihan").ok);
    Bond.restart(p, "bond-1");
    for (let i = 0; i < 5; i++) Bond.approve(p, Bond.log(p, "bond-1", "rihan").row.id);
    check("Started again, the boys can earn it a second time", p.starTransactions.filter(t => t.kind === "bond").length === 4);
    const balL = DB.balance(p, "laksshan");
    check("Laksshan puts 5 stars in the Treasure Bank", Bank.deposit(p, "laksshan", 5).ok && DB.balance(p, "laksshan") === balL - 5 && Bank.total(p) === 5);
    check("He can't put in more stars than he has", !Bank.deposit(p, "laksshan", 999).ok);
    check("Viyouhan's happy moment needs a note, then adds to the jar", !Bank.parentAdd(p, "viyouhan", 3, "").ok && Bank.parentAdd(p, "viyouhan", 3, "First giggle").ok && Bank.total(p) === 8);
    check("The jar can't be spent before it is full", !Bank.spend(p).ok);
    Bank.setGoal(p, "Family picnic", 10); Bank.parentAdd(p, "amma", 2, "");
    check("When full, Amma celebrates and the jar starts again", Bank.spend(p).ok && Bank.total(p) === 0);
    check("A badge can be given once a week", Badges.give(p, "rihan", "badge-5").ok && !Badges.give(p, "rihan", "badge-5").ok && Badges.give(p, "rihan", "badge-5", "2099-01-05").ok);
    check("Rihan can't open the Mystery box, Bond, Bank or Badge pages", ["mystery", "bond", "bank", "badge"].every(pg => !Auth.canOpen(rihan, pg)));
    // Stage 11: marking a missed task on an earlier day
    Stars.resetAll(p);
    const yday = addDays(today(), -1), old = addDays(today(), -7), future = addDays(today(), 1);
    const yt = Plan.tasksOn(p, "rihan", yday)[0];
    const late = Flow.submit(p, "rihan", yt.id, yday);
    check("Rihan can mark yesterday's task; it waits for Amma", late.ok && late.row.date === yday && late.row.status === "pending");
    check("He can't mark the same task for yesterday twice", !Flow.submit(p, "rihan", yt.id, yday).ok);
    check("Marking a task 7 days ago or in the future is blocked", !Flow.submit(p, "rihan", yt.id, old).ok && !Flow.submit(p, "rihan", yt.id, future).ok);
    Flow.approve(p, late.row.id);
    check("Approved late: stars count once, on yesterday in the report", DB.balance(p, "rihan") === yt.stars &&
      Report.forChild(p, "rihan", yday, yday).earned === yt.stars && Report.forChild(p, "rihan", today(), today()).earned === 0);
    check("Amma can mark a missed task for a boy 3 days ago", Flow.give(p, "laksshan", Plan.tasksOn(p, "laksshan", addDays(today(), -3))[0].id, addDays(today(), -3)).ok);
    // Stage 12: backups
    const bk = Backup.check(Backup.make(p));
    check("A backup file reads back with the same stars", bk.ok && DB.balance(bk.data, "rihan") === DB.balance(p, "rihan") && bk.data.starTransactions.length === p.starTransactions.length);
    check("A file that isn't a backup is refused", !Backup.check("hello").ok && !Backup.check(JSON.stringify({ app: "other", data: {} })).ok);
    const broken = JSON.parse(Backup.make(p)); delete broken.data.starTransactions;
    check("A damaged backup is refused", !Backup.check(JSON.stringify(broken)).ok);
    check("Rihan can't open Backups", !Auth.canOpen(rihan, "backup"));
    // Stage 17: profiles
    { const q = JSON.parse(JSON.stringify(p)), before = DB.balance(q, "rihan");
      check("Renaming a child keeps all his stars", Profile.save(q, "rihan", { name: "Rihu", birthday: "" }).ok && DB.balance(q, "rihan") === before && q.users.find(u => u.childId === "rihan").name === "Rihu");
      check("Two children can't have the same name", !Profile.save(q, "laksshan", { name: "rihu" }).ok);
      check("An empty name is refused", !Profile.save(q, "rihan", { name: "  " }).ok);
      check("A birthday in the future is refused", !Profile.save(q, "rihan", { name: "Rihan", birthday: "2999-01-01" }).ok);
      const ak = Profile.addChild(q, { name: "Anu", birthday: "2020-03-01" });
      check("Amma can add another child", ak.ok && q.users.some(u => u.childId === ak.row.id && u.role === "child") && DB.balance(q, ak.row.id) === 0);
      check("A new child gets the good deeds", DB.tasksFor(q, ak.row.id).filter(a => a.type === "good_deed").length === q.activities.filter(a => a.type === "good_deed").length);
      check("A new child can't take a name already used", !Profile.addChild(q, { name: "Laksshan" }).ok && !Profile.addChild(q, { name: "Amma" }).ok);
      check("A new child can earn stars", Flow.give(q, ak.row.id, DB.tasksFor(q, ak.row.id)[0].id).ok !== false && DB.balance(q, ak.row.id) > 0);
      check("A child with stars can't be removed", !Profile.removeChild(q, ak.row.id).ok && q.children.some(c => c.id === ak.row.id));
      check("Laksshan and Rihan can never be removed", !Profile.canRemove(q, "laksshan") && !Profile.canRemove(q, "rihan"));
      const ak2 = Profile.addChild(q, { name: "Test kid" });
      check("A new child with no stars can be removed", Profile.removeChild(q, ak2.row.id).ok && !q.users.some(u => u.childId === ak2.row.id));
      check("Age is worked out from the birthday", Profile.ageText({ birthday: "2017-05-20" }, new Date(2026, 11, 14)) === "9 years" && Profile.ageText({ birthday: "2026-08-01" }, new Date(2026, 11, 14)) === "4 months"); }
    const code = Auth.newRecoveryCode(); await Auth.setRecovery(p, code);
    check("The recovery code works, and a wrong code doesn't",
      (await Auth.checkRecovery(p, code.toLowerCase())) && !(await Auth.checkRecovery(p, "AAAA-BBBB")));

    const passed = results.filter(r => r.pass).length;
    const el = document.getElementById("tests");
    el.hidden = false;
    el.innerHTML = `<p><b>${passed} of ${results.length} tests passed ${passed === results.length ? "🎉" : "❗"}</b></p><ol>` +
      results.map(r => `<li class="${r.pass ? "ok" : "bad"}">${r.pass ? "✅" : "❌"} ${r.label}${r.pass ? "" : " – " + esc(r.why)}</li>`).join("") + "</ol>";
    btn.disabled = false; btn.textContent = "Run safety tests";
  }

  // ---------- Auto-lock after 5 minutes of no use ----------
  ["click", "touchstart", "keydown"].forEach(ev => document.addEventListener(ev, () => Session.touch(), { passive: true }));
  setInterval(() => { if (currentUser() === null && $app.querySelector("#lock")) go("who"); }, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && currentUser() === null && $app.querySelector("#lock")) go("who"); });

  // Start: carry on if already unlocked, otherwise ask who's using it.
  const me = currentUser();
  if (settings().pinsReady && me) go(me.role === "parent" ? "parent" : "child", me.childId); else go("who");
  // Look for a new version every time the app opens, and switch to it straight away.
  if ("serviceWorker" in navigator) {
    const hadOld = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadOld && !reloaded) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => r.update()).catch(() => {});
  }
