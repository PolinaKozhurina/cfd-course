// ============================================================
// CFDLabs — закрытые лабораторные: сеансы, ключи, прогресс
// ------------------------------------------------------------
// Текст заданий лабы НЕ лежит в репозитории открыто: страница
// nm/wNN-lab.html содержит только шапку, а задания — в файле
// nm/wNN-lab.enc.json (AES-256-GCM). Ключ хранится в Firestore и по
// правилам читается только преподавателем курса или студентом, чей uid
// есть в списке допущенных ОТКРЫТОГО сеанса. Открывает/закрывает сеанс
// преподаватель кнопкой в админке (для отмеченных на занятии).
//
// Модель Firestore:
//   lab_sessions/{cid}_{lab} = { courseId, labId, open: bool,
//                                allowedUids: [uid…], attendanceId, title,
//                                openedAt, openedBy, closedAt, updatedAt }
//   lab_keys/{cid}_{lab}     = { key: base64(32 байта), updatedAt, updatedBy }
//   lab_progress/{uid}_{cid}_{lab} = { uid, courseId, labId,
//                                tasks: { taskId: 'ok'|'err' }, code: { editorId: text },
//                                done, total, updatedAt }
//   Резервная копия кода и отметок — в приватном репо сдач через Worker
//   (/lab-progress → labs/{cid}/{lab}/{uid}/…), см. backupToGit.
//
// Реестр лаб: window.CFD_LABS (js/courses.js).
// Зависит от firebase-*-compat + firebase-config.js.
// ============================================================
(function () {
  "use strict";
  if (typeof firebase === "undefined" || typeof firebaseConfig === "undefined") return;
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
  const db = firebase.firestore();
  const auth = firebase.auth();
  const nowTs = () => firebase.firestore.FieldValue.serverTimestamp();
  const sid = (cid, lab) => cid + "_" + lab;
  const pid = (uid, cid, lab) => uid + "_" + cid + "_" + lab;

  function b64ToBytes(b64) {
    const bin = atob(b64); const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function randomKeyB64() {
    const k = new Uint8Array(32); crypto.getRandomValues(k);
    let s = ""; k.forEach(b => s += String.fromCharCode(b));
    return btoa(s);
  }

  function currentUserPromise() {
    return new Promise(res => {
      const u = auth.currentUser;
      if (u) { res(u); return; }
      const un = auth.onAuthStateChanged(user => { un(); res(user); });
    });
  }

  // Копия в git — всегда полный снимок (весь код + все отметки). Шлём при каждом
  // сохранении, но не чаще раза в минуту на студента (иначе GitHub захлебнётся
  // коммитами); отложенный снимок досылается по таймеру, при уходе со вкладки —
  // сразу. Если ничего не изменилось, Worker коммит не создаёт. Ошибки глушатся.
  const _bk = {};
  const BACKUP_MIN_GAP = 60 * 1000;
  function sendBackup(cid, lab, st) {
    const d = st.pending; st.pending = null; st.timer = null;
    if (!d) return;
    st.at = Date.now(); st.sig = d.sig;
    API.backupToGit(cid, lab, { tasks: d.tasks, code: d.code, done: d.done, total: d.total }, { keepalive: true })
      .then(r => { if (r && !r.ok) console.warn("lab backup:", r.error); });
  }
  function maybeBackup(uid, cid, lab, data) {
    try {
      if (typeof WORKER_URL === "undefined" || !WORKER_URL) return;
      if (!data || !data.code) return;
      const k = pid(uid, cid, lab);
      const st = _bk[k] || (_bk[k] = { at: 0, sig: "", pending: null, timer: null });
      const snap = { tasks: data.tasks || {}, code: data.code, done: data.done || 0, total: data.total || 0 };
      snap.sig = JSON.stringify([snap.tasks, snap.code]);
      if (snap.sig === st.sig && !st.pending) return;          // ничего нового
      st.pending = snap;                                        // всегда последний снимок
      const hidden = (typeof document !== "undefined" && document.visibilityState === "hidden");
      const wait = hidden ? 0 : Math.max(0, BACKUP_MIN_GAP - (Date.now() - st.at));
      if (wait === 0) { if (st.timer) { clearTimeout(st.timer); } sendBackup(cid, lab, st); return; }
      if (!st.timer) st.timer = setTimeout(function () { sendBackup(cid, lab, st); }, wait);
    } catch (e) { console.warn("lab backup:", e); }
  }
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState !== "hidden") return;
      Object.keys(_bk).forEach(function (k) {
        const st = _bk[k]; if (!st.pending) return;
        const parts = k.split("_"); if (st.timer) clearTimeout(st.timer);
        sendBackup(parts[1], parts[2], st);
      });
    });
  }

  // Пометки преподавателя по задачам (lab_progress.review) — под задачей на
  // странице лабы: «отклонено» (не засчитывается) или «замечание».
  function renderReviews(mount, progress) {
    const rv = (progress && progress.review) || {};
    const ids = Object.keys(rv); if (!ids.length) return;
    if (!document.getElementById("lab-review-css")) {
      const st = document.createElement("style"); st.id = "lab-review-css";
      st.textContent =
        ".teacher-note{margin:.5rem 0 .8rem;padding:.6rem .9rem;border-radius:0 6px 6px 0;font-size:.9rem;line-height:1.5;border-left:4px solid #c44;background:#fbeee7;color:#2c2419}" +
        ".teacher-note.remark{border-left-color:#b8860b;background:#fbf3df}" +
        ".teacher-note b{font-family:'JetBrains Mono',monospace;font-size:.7rem;letter-spacing:.08em;text-transform:uppercase;display:block;margin-bottom:.2rem}" +
        ".teacher-note.rejected b{color:#c44}.teacher-note.remark b{color:#8a5a00}" +
        ".teacher-note .when{font-size:.72rem;color:#6b5d4f;margin-top:.25rem}" +
        "html.dark .teacher-note{background:#3a2420;color:#ede6da}html.dark .teacher-note.remark{background:#3a3120}html.dark .teacher-note .when{color:#bcb0a0}";
      document.head.appendChild(st);
    }
    const esc = t => String(t || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    ids.forEach(id => {
      const r = rv[id] || {}; if (!r.status) return;
      const shell = mount.querySelector('.editor-shell[data-cpp="' + id + '"]') || mount.querySelector('[data-cpp="' + id + '"]');
      if (!shell || !shell.parentNode) return;
      const old = shell.parentNode.querySelector('.teacher-note[data-for="' + id + '"]'); if (old) old.remove();
      const div = document.createElement("div");
      div.className = "teacher-note " + (r.status === "rejected" ? "rejected" : "remark");
      div.setAttribute("data-for", id);
      const when = r.at && r.at.toDate ? r.at.toDate().toLocaleString("ru-RU", { timeZone: "Europe/Moscow", dateStyle: "short", timeStyle: "short" }) : "";
      div.innerHTML = "<b>" + (r.status === "rejected" ? "✗ Отклонено преподавателем — задание не засчитано" : "Замечание преподавателя") + "</b>"
        + esc(r.note)
        + (r.status === "rejected"
            ? '<div class="when">Исправьте решение и запустите проверку снова; засчитать задание заново может только преподаватель.' + (when ? " · " + when : "") + "</div>"
            : (when ? '<div class="when">' + when + "</div>" : ""));
      shell.parentNode.insertBefore(div, shell.nextSibling);
      // Отклонённая задача: красный статус у самой задачи (перезапуск проверки его перепишет, пометка останется).
      if (r.status === "rejected") {
        const task = shell.closest(".task");
        const v = task && task.querySelector("[data-verdict]");
        if (v) { v.className = "verdict err"; v.innerHTML = '<span class="status-dot err"></span>✗ отклонено преподавателем — см. пометку под задачей'; }
      }
    });
    // Счётчик страницы: «решено N из T · отклонено K». updateProgUI объявлена в оболочке
    // каждой лабы глобально; оборачиваем её, чтобы приписка переживала перезапуски проверки.
    const rejected = ids.filter(id => rv[id] && rv[id].status === "rejected").length;
    if (rejected && typeof window.updateProgUI === "function" && !window.updateProgUI.__withReview) {
      const orig = window.updateProgUI;
      const wrapped = function () {
        const r = orig.apply(this, arguments);
        ["prog_cnt", "side_progress"].forEach(id => {
          const el = document.getElementById(id);
          if (el && el.textContent.indexOf("отклонено") === -1) el.textContent += " · отклонено " + rejected;
        });
        return r;
      };
      wrapped.__withReview = true;
      window.updateProgUI = wrapped;
      try { wrapped(); } catch (e) {}
    }
  }

  const API = {
    labsOf: function (cid) { return ((window.CFD_LABS || {})[cid]) || []; },
    labInfo: function (cid, lab) { return API.labsOf(cid).find(l => l.id === lab) || { id: lab, title: lab, href: "" }; },
    // Предыдущая лаба по реестру (или null): следующая открывается только после зачёта по ней.
    // Предыдущая лаба в цепочке зачётов; работы с standalone (контрольные) в цепочку не входят.
    prevLab: function (cid, lab) {
      const all = API.labsOf(cid), me = all.find(l => l.id === lab);
      if (me && me.standalone) return null;
      const labs = all.filter(l => !l.standalone); const i = labs.findIndex(l => l.id === lab);
      return i > 0 ? labs[i - 1] : null;
    },
    // Зачёт ставит преподаватель (accepted в lab_progress); автопроверка только подсказывает.
    passed: function (progress, labInfo) {
      return !!(progress && progress.accepted === true);
    },
    // Admin: зачесть / снять зачёт. Документ создаётся, если студент ещё не открывал лабу.
    setAccepted: async function (uid, cid, lab, accepted) {
      const me = auth.currentUser; if (!me) return { ok: false, error: "Не авторизован" };
      try {
        await db.collection("lab_progress").doc(pid(uid, cid, lab)).set({
          uid: uid, courseId: cid, labId: lab,
          accepted: !!accepted, acceptedAt: accepted ? nowTs() : null, acceptedBy: accepted ? me.email : null,
          updatedAt: nowTs(),
        }, { merge: true });
        return { ok: true };
      } catch (e) { return { ok: false, error: e.message }; }
    },

    // ---- пометки преподавателя по задачам ----
    // lab_progress.review = { taskId: { status: 'rejected'|'remark', note, at, by, codeHash } }.
    // Пишет только admin курса (по правилам поле review для студента закрыто);
    // codeHash — отпечаток кода на момент пометки: видно, менял ли студент решение.
    codeHash: function (t) {
      let h = 5381; t = String(t || "");
      for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
      return (h >>> 0).toString(16);
    },
    // Индивидуальный вариант задачи: детерминированный индекс 0..k-1 по uid (FNV-1a 32 бит).
    // Используется оболочкой лабы (data-variants) и админкой (показ параметров варианта студента).
    variantIndex: function (uid, k) {
      const t = String(uid || ""); let h = 2166136261 >>> 0;
      for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      return k > 0 ? h % k : 0;
    },
    setReview: async function (uid, cid, lab, taskId, review) {
      const me = auth.currentUser; if (!me) return { ok: false, error: "Не авторизован" };
      if (!/^[A-Za-z0-9_-]{1,32}$/.test(String(taskId))) return { ok: false, error: "плохой id задачи" };
      try {
        const ref = db.collection("lab_progress").doc(pid(uid, cid, lab));
        if (!review) {
          await ref.set({ uid: uid, courseId: cid, labId: lab, updatedAt: nowTs() }, { merge: true });
          const upd = {}; upd["review." + taskId] = firebase.firestore.FieldValue.delete();
          await ref.update(upd);
        } else {
          const rec = { status: review.status === "rejected" ? "rejected" : "remark", note: String(review.note || "").slice(0, 2000), at: nowTs(), by: me.email };
          if (review.codeHash) rec.codeHash = review.codeHash;
          const data = { uid: uid, courseId: cid, labId: lab, updatedAt: nowTs(), review: {} };
          data.review[taskId] = rec;
          await ref.set(data, { merge: true });
        }
        return { ok: true };
      } catch (e) { return { ok: false, error: e.message }; }
    },
    // Массовый импорт: items = { uid: { taskId: { verdict|status: 'reject'|'remark'|'clear', note } } };
    // existing — текущий прогресс (для codeHash). Пометки по тем же задачам заменяются, остальные остаются;
    // verdict 'clear' (синонимы 'ok', 'accept') снимает пометку с задачи (работа над ошибками принята).
    importReviews: async function (cid, lab, items, existing) {
      const me = auth.currentUser; if (!me) return { ok: false, error: "Не авторизован", students: 0, tasks: 0, errors: [] };
      let n = 0, students = 0; const errors = [];
      for (const uid of Object.keys(items || {})) {
        const tasks = items[uid] || {}; const review = {}; let k = 0;
        for (const id of Object.keys(tasks)) {
          if (!/^[A-Za-z0-9_-]{1,32}$/.test(id)) continue;
          const r = tasks[id] || {}; const v = String(r.status || r.verdict || "");
          if (v === "clear" || v === "ok" || v === "accept") { review[id] = firebase.firestore.FieldValue.delete(); k++; continue; }
          const rec = { status: (v === "reject" || v === "rejected") ? "rejected" : "remark", note: String(r.note || "").slice(0, 2000), at: nowTs(), by: me.email };
          const code = existing && existing[uid] && existing[uid].code ? existing[uid].code[id] : null;
          if (code != null) rec.codeHash = API.codeHash(code);
          review[id] = rec; k++;
        }
        if (!k) continue;
        try {
          await db.collection("lab_progress").doc(pid(uid, cid, lab)).set({ uid: uid, courseId: cid, labId: lab, updatedAt: nowTs(), review: review }, { merge: true });
          students++; n += k;
        } catch (e) { errors.push(uid + ": " + e.message); }
      }
      return { ok: !errors.length, students: students, tasks: n, errors: errors };
    },
    // Сводка: сколько отклонено / замечаний; effectiveDone = done минус отклонённые из числа «ok».
    reviewStats: function (progress) {
      const rv = (progress && progress.review) || {}, tasks = (progress && progress.tasks) || {};
      let rejected = 0, remark = 0, rejectedOk = 0;
      Object.keys(rv).forEach(id => {
        const r = rv[id] || {};
        if (r.status === "rejected") { rejected++; if (tasks[id] === "ok") rejectedOk++; }
        else if (r.status === "remark") remark++;
      });
      const done = (progress && progress.done) || 0;
      return { rejected: rejected, remark: remark, effectiveDone: Math.max(0, done - rejectedOk) };
    },

    // Доля засчитанных задач лабы, 0..1: автопроверка пройдена или преподаватель
    // засчитал с замечанием; отклонённые задачи не считаются.
    labShare: function (progress, labInfo) {
      const c = API.labCredited(progress, labInfo);
      return c.total ? c.n / c.total : 0;
    },
    // Засчитанные задачи: { n, total }, n не больше total.
    labCredited: function (progress, labInfo) {
      if (!progress) return { n: 0, total: (labInfo && labInfo.total) || 0 };
      const tasks = progress.tasks || {}, rv = progress.review || {};
      const total = progress.total || (labInfo && labInfo.total) || 0;
      const ids = new Set(Object.keys(tasks).concat(Object.keys(rv)));
      let n = 0;
      ids.forEach(id => {
        const st = (rv[id] || {}).status;
        if (st !== "rejected" && (tasks[id] === "ok" || st === "remark")) n++;
      });
      return { n: Math.min(total, n), total: total };
    },
    // Доля по всем лабам курса для одного студента (список — listMyProgress).
    myCourseShare: function (cid, list) {
      const labs = API.labsOf(cid).filter(l => !l.standalone);
      if (!labs.length) return null;
      return labs.reduce((s, l) => s + API.labShare((list || []).find(p => p.courseId === cid && p.labId === l.id), l), 0) / labs.length;
    },
    // { uid: доля } по всем лабам курса с равным весом; контрольные (standalone) не входят.
    courseLabShares: async function (cid) {
      const labs = API.labsOf(cid).filter(l => !l.standalone), byId = {}, sum = {};
      labs.forEach(l => { byId[l.id] = l; });
      const snap = await db.collection("lab_progress").where("courseId", "==", cid).get();
      snap.forEach(d => {
        const p = d.data(), l = byId[p.labId];
        if (l && p.uid) sum[p.uid] = (sum[p.uid] || 0) + API.labShare(p, l);
      });
      Object.keys(sum).forEach(u => { sum[u] /= labs.length; });
      return sum;
    },

    // ---- сеансы ----
    getSession: async function (cid, lab) {
      try { const d = await db.collection("lab_sessions").doc(sid(cid, lab)).get(); return d.exists ? d.data() : null; }
      catch (e) { return null; }
    },
    watchSession: function (cid, lab, cb) {
      return db.collection("lab_sessions").doc(sid(cid, lab)).onSnapshot(
        d => cb(d.exists ? d.data() : null), () => cb(null));
    },
    // Открыть сеанс для списка uid (обычно — отмеченные «present» в занятии).
    openSession: async function (cid, lab, allowedUids, extra) {
      const me = auth.currentUser; if (!me) return { ok: false, error: "Не авторизован" };
      try {
        const prev = API.prevLab(cid, lab);
        await db.collection("lab_sessions").doc(sid(cid, lab)).set(Object.assign({
          courseId: cid, labId: lab, open: true,
          allowedUids: Array.from(new Set(allowedUids || [])),
          prevLabId: prev ? prev.id : null, prevPass: prev ? (prev.pass || 0) : 0,
          openedAt: nowTs(), openedBy: me.email, closedAt: null, updatedAt: nowTs(),
        }, extra || {}), { merge: true });
        return { ok: true };
      } catch (e) { return { ok: false, error: e.message }; }
    },
    // Открыть/закрыть несколько лаб одним батчем (текущая + предыдущие).
    openSessions: async function (cid, labIds, allowedUids, extra) {
      const me = auth.currentUser; if (!me) return { ok: false, error: "Не авторизован" };
      try {
        const batch = db.batch();
        labIds.forEach(lab => {
          const prev = API.prevLab(cid, lab);
          batch.set(db.collection("lab_sessions").doc(sid(cid, lab)), Object.assign({
            courseId: cid, labId: lab, open: true,
            allowedUids: Array.from(new Set(allowedUids || [])),
            prevLabId: prev ? prev.id : null, prevPass: prev ? (prev.pass || 0) : 0,
            openedAt: nowTs(), openedBy: me.email, closedAt: null, updatedAt: nowTs(),
          }, extra || {}), { merge: true });
        });
        await batch.commit();
        return { ok: true, n: labIds.length };
      } catch (e) { return { ok: false, error: e.message }; }
    },
    closeSessions: async function (cid, labIds) {
      const me = auth.currentUser; if (!me) return { ok: false, error: "Не авторизован" };
      try {
        const batch = db.batch();
        labIds.forEach(lab => batch.set(db.collection("lab_sessions").doc(sid(cid, lab)), {
          courseId: cid, labId: lab, open: false, closedAt: nowTs(), closedBy: me.email, updatedAt: nowTs(),
        }, { merge: true }));
        await batch.commit();
        return { ok: true, n: labIds.length };
      } catch (e) { return { ok: false, error: e.message }; }
    },
    // Все сеансы курса: { labId: session }.
    listSessions: async function (cid) {
      const out = {};
      try { const s = await db.collection("lab_sessions").where("courseId", "==", cid).get(); s.forEach(d => { out[d.data().labId] = d.data(); }); }
      catch (e) {}
      return out;
    },
    closeSession: async function (cid, lab) {
      const me = auth.currentUser; if (!me) return { ok: false, error: "Не авторизован" };
      try {
        await db.collection("lab_sessions").doc(sid(cid, lab)).set({
          courseId: cid, labId: lab, open: false, closedAt: nowTs(), closedBy: me.email, updatedAt: nowTs(),
        }, { merge: true });
        return { ok: true };
      } catch (e) { return { ok: false, error: e.message }; }
    },

    // ---- ключ шифрования (admin) ----
    getKey: async function (cid, lab) {
      // Бросает permission-denied, если пользователю нельзя.
      const d = await db.collection("lab_keys").doc(sid(cid, lab)).get();
      return d.exists ? (d.data().key || null) : null;
    },
    setKey: async function (cid, lab, keyB64) {
      const me = auth.currentUser; if (!me) return { ok: false, error: "Не авторизован" };
      try {
        await db.collection("lab_keys").doc(sid(cid, lab)).set({ key: keyB64, updatedAt: nowTs(), updatedBy: me.email }, { merge: true });
        return { ok: true };
      } catch (e) { return { ok: false, error: e.message }; }
    },
    hasKey: async function (cid, lab) {
      try { const d = await db.collection("lab_keys").doc(sid(cid, lab)).get(); return d.exists && !!d.data().key; }
      catch (e) { return false; }
    },
    randomKey: randomKeyB64,

    // ---- ключ заметок докладчика (один на курс; читает/пишет только admin курса) ----
    hasNotesKey: async function (cid) {
      try { const d = await db.collection("notes_keys").doc(cid).get(); return d.exists && !!d.data().key; }
      catch (e) { return false; }
    },
    setNotesKey: async function (cid, keyB64) {
      const me = auth.currentUser; if (!me) return { ok: false, error: "Не авторизован" };
      try {
        await db.collection("notes_keys").doc(cid).set({ key: keyB64, updatedAt: nowTs(), updatedBy: me.email }, { merge: true });
        return { ok: true };
      } catch (e) { return { ok: false, error: e.message }; }
    },

    // ---- расшифровка тела лабы ----
    decrypt: async function (enc, keyB64) {
      const key = await crypto.subtle.importKey("raw", b64ToBytes(keyB64), { name: "AES-GCM" }, false, ["decrypt"]);
      const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToBytes(enc.iv) }, key, b64ToBytes(enc.ct));
      return new TextDecoder().decode(pt);
    },

    // ---- прогресс ----
    loadProgress: async function (uid, cid, lab) {
      try { const d = await db.collection("lab_progress").doc(pid(uid, cid, lab)).get(); return d.exists ? d.data() : null; }
      catch (e) { return null; }
    },
    saveProgress: async function (uid, cid, lab, data) {
      try {
        await db.collection("lab_progress").doc(pid(uid, cid, lab)).set(Object.assign({
          uid: uid, courseId: cid, labId: lab, updatedAt: nowTs(),
        }, data), { merge: true });
        maybeBackup(uid, cid, lab, data);
        return { ok: true };
      } catch (e) { return { ok: false, error: e.message }; }
    },
    listMyProgress: async function (uid) {
      const out = [];
      try { const s = await db.collection("lab_progress").where("uid", "==", uid).get(); s.forEach(d => out.push(d.data())); }
      catch (e) {}
      return out;
    },
    listLabProgress: async function (cid, lab) {
      const out = {};
      try {
        const s = await db.collection("lab_progress").where("courseId", "==", cid).where("labId", "==", lab).get();
        s.forEach(d => { out[d.data().uid] = d.data(); });
      } catch (e) { console.warn("listLabProgress", e); }
      return out;
    },

    // ---- резервная копия в приватный git (через Worker, маршрут /lab-progress) ----
    // Необязательна: любая ошибка глушится, прогресс в Firestore от неё не зависит.
    // data: { tasks, code, done, total } (студент) либо { items: [...] } (admin).
    backupToGit: async function (cid, lab, data, opts) {
      try {
        if (typeof WORKER_URL === "undefined" || !WORKER_URL) return { ok: false, error: "WORKER_URL" };
        const me = auth.currentUser; if (!me) return { ok: false, error: "Не авторизован" };
        const token = await me.getIdToken();
        const body = JSON.stringify(Object.assign({ token: token, cid: cid, lab: lab }, data));
        const init = { method: "POST", headers: { "Content-Type": "application/json" }, body: body };
        if (opts && opts.keepalive && body.length < 60000) init.keepalive = true;
        const resp = await fetch(WORKER_URL + "/lab-progress", init);
        const j = await resp.json().catch(() => ({}));
        if (!resp.ok || !j.ok) return { ok: false, error: j.error || ("HTTP " + resp.status) };
        return j;
      } catch (e) { return { ok: false, error: e.message || String(e) }; }
    },

    // ---- монтирование страницы лабы ----
    // opts: { cid, lab, encUrl, mount: Element, onReady(remoteProgress), onClosed() }
    mountLab: async function (opts) {
      const mount = opts.mount;
      // Заглушки лабы — классами, иначе тёмная тема их не достаёт.
      if (!document.getElementById("lab-msg-css")) {
        const st = document.createElement("style");
        st.id = "lab-msg-css";
        st.textContent =
          ".lab-msg{margin:2rem auto;max-width:560px;background:#fff;border:1px solid #d9cfc0;" +
          "border-radius:12px;padding:1.6rem 2rem;text-align:center;box-shadow:0 8px 30px rgba(44,36,25,.08)}" +
          ".lab-msg h2{font-family:Playfair Display,serif;font-size:1.5rem;font-weight:900;color:#b44a2d;margin:0 0 .5rem}" +
          ".lab-msg p{color:#6b5d4f;margin:0;font-size:.95rem}" +
          "html.dark .lab-msg{background:#231e18;border-color:#39322a;box-shadow:0 8px 30px rgba(0,0,0,.5)}" +
          "html.dark .lab-msg h2{color:#e07a52}" +
          "html.dark .lab-msg p{color:#bcb0a0}";
        document.head.appendChild(st);
      }
      const showMsg = (title, text) => {
        mount.innerHTML = '<div class="lab-msg">'
          + '<h2>' + title + '</h2><p>' + text + '</p></div>';
      };
      showMsg("…", "проверка доступа к лабораторной");
      const user = await currentUserPromise();
      if (!user) { showMsg("🔒 Войдите на сайт", "Лабораторная доступна только записанным на курс студентам во время занятия."); return; }

      // Преподаватель курса (и superadmin) видит лабу всегда — он не отмечает
      // сам себя присутствующим, и сеанс его в allowedUids не содержит.
      const supers = (typeof ADMIN_EMAILS !== "undefined")
        ? (Array.isArray(ADMIN_EMAILS) ? ADMIN_EMAILS : [ADMIN_EMAILS]) : [];
      let isCourseAdmin = supers.indexOf(user.email) !== -1;
      if (!isCourseAdmin) {
        try {
          const u = await db.collection("users").doc(user.uid).get();
          const mc = (u.exists && Array.isArray(u.data().managedCourses)) ? u.data().managedCourses : [];
          isCourseAdmin = !!(u.exists && u.data().isAdmin) && mc.indexOf(opts.cid) !== -1;
        } catch (e) {}
      }

      let mounted = false, unsub = null;
      const tryOpen = async () => {
        // Следующая лаба открывается только после зачёта по предыдущей.
        const prev = API.prevLab(opts.cid, opts.lab);
        if (prev) {
          const pp = await API.loadProgress(user.uid, opts.cid, prev.id);
          if (!API.passed(pp, prev)) {
            if (!isCourseAdmin) {
              showMsg("🔒 Сначала предыдущая лаба", "Эта лаба откроется после того, как преподаватель зачтёт «" + prev.title + "» (сделано " + ((pp && pp.done) || 0) + " из " + (prev.total || "?") + ", ориентир для зачёта — " + (prev.pass || "?") + "). <a href=\"" + (prev.href ? prev.href.split("/").pop() : prev.id + "-lab.html") + "\" style=\"color:#b44a2d\">Перейти к ней →</a>");
              return;
            }
          }
        }
        let keyB64 = null, keyErr = null;
        try { keyB64 = await API.getKey(opts.cid, opts.lab); }
        catch (e) { keyB64 = null; keyErr = e; }
        if (!keyB64) {
          if (isCourseAdmin && !keyErr) {
            // Админ курса ключ читать вправе — значит записи просто нет.
            showMsg("⚙ Ключ лабы не внесён", "Вы админ курса, но в Firestore нет ключа <code>lab_keys/" + opts.cid + "_" + opts.lab + "</code>. Откройте админку → вкладка «Лабы» и вставьте ключ этой лабораторной (он печатается скриптом tools/lab_encrypt.py).");
          } else if (keyErr) {
            showMsg("⏳ Лаба закрыта", "Ключ заданий недоступен. Если вы преподаватель — проверьте, что у вашего профиля стоит isAdmin и курс «" + opts.cid + "» есть в managedCourses. Если вы студент — лабораторную открывает преподаватель на занятии для отмеченных присутствующими.");
          } else {
            showMsg("⏳ Лаба закрыта", "Преподаватель открывает лабораторную на занятии для отмеченных присутствующими. Если вы на паре и отмечены — попросите открыть доступ и обновите страницу.");
          }
          return;
        }
        let enc;
        try { enc = await (await fetch(opts.encUrl, { cache: "no-cache" })).json(); }
        catch (e) { showMsg("Ошибка", "Не удалось загрузить задания: " + e.message); return; }
        let html;
        try { html = await API.decrypt(enc, keyB64); }
        catch (e) { showMsg("Ошибка", "Ключ не подходит к заданиям. Сообщите преподавателю."); return; }
        const remote = await API.loadProgress(user.uid, opts.cid, opts.lab);
        mount.innerHTML = html;
        // Скрипты из innerHTML не исполняются — пересоздаём их.
        mount.querySelectorAll("script").forEach(old => {
          const s = document.createElement("script");
          Array.from(old.attributes).forEach(a => s.setAttribute(a.name, a.value));
          s.textContent = old.textContent; old.replaceWith(s);
        });
        if (window.MathJax && MathJax.typesetPromise) MathJax.typesetPromise([mount]).catch(() => {});
        mounted = true;
        if (typeof opts.onReady === "function") opts.onReady(remote, user);
        try { renderReviews(mount, remote); } catch (e) { console.warn("renderReviews", e); }
      };

      // Сеанс может нести окно по таймеру: openFrom/openUntil (Timestamp).
      // Правила проверяют его по времени сервера; здесь — по часам браузера,
      // поэтому раз в 5 с пересматриваем состояние (и повторяем попытку,
      // если часы студента чуть спешат относительно сервера).
      const ms = t => (t && typeof t.toMillis === "function") ? t.toMillis() : null;
      const hhmm = t => new Date(t).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Moscow" });
      let lastSess = null, opening = false, waitShown = false;
      const evaluate = async (fromSnapshot) => {
        const sess = lastSess;
        const listed = !!(sess && sess.open && Array.isArray(sess.allowedUids) && sess.allowedUids.indexOf(user.uid) !== -1);
        const from = ms(sess && sess.openFrom), until = ms(sess && sess.openUntil), now = Date.now();
        const early = from !== null && now < from, late = until !== null && now >= until;
        const allowed = isCourseAdmin || (listed && !early && !late);
        if (mounted && !allowed) {
          mounted = false;
          if (typeof opts.onClosed === "function") opts.onClosed();
          showMsg("🔒 Лаба закрыта", (late ? "Время вышло (" + hhmm(until) + " МСК). " : "Преподаватель закрыл доступ. ") + "Ваш прогресс сохранён — он виден в личном кабинете.");
        } else if (!mounted && !isCourseAdmin && listed && early) {
          if (!waitShown) { waitShown = true; showMsg("⏳ Откроется в " + hhmm(from) + " МСК", "Задание откроется автоматически" + (until !== null ? " и будет доступно до " + hhmm(until) + " МСК" : "") + ". Обновлять страницу не нужно."); }
        } else if (!mounted && !isCourseAdmin && listed && late) {
          showMsg("🔒 Лаба закрыта", "Время вышло (" + hhmm(until) + " МСК). Ваш прогресс сохранён — он виден в личном кабинете.");
        } else if (!mounted && !opening && (fromSnapshot || allowed)) {
          waitShown = false; opening = true;
          try { await tryOpen(); } finally { opening = false; }
        }
      };
      // Следим за сеансом: закрыли — прячем сразу.
      unsub = API.watchSession(opts.cid, opts.lab, sess => { lastSess = sess; evaluate(true); });
      const tick = setInterval(() => { if (lastSess && (lastSess.openFrom || lastSess.openUntil)) evaluate(false); }, 5000);
      return { unmount: () => { if (unsub) unsub(); clearInterval(tick); } };
    },
  };

  window.CFDLabs = API;
})();
