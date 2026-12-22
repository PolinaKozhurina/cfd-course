// Представление зачётных листов. Список групп уже ограничен курсами преподавателя.
let checklistView = null;
function clRepoLink(url) {
  if (!url) return '<span class="cl-missing">Ссылка не указана</span>';
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' && u.hostname === 'github.com' && !u.username && !u.password && u.pathname.split('/').filter(Boolean).length >= 2)
      return '<a target="_blank" rel="noopener noreferrer" href="' + escapeHtml(u.href) + '">' + escapeHtml(u.pathname.slice(1)) + ' ↗</a>';
  } catch (_) {}
  return '<span class="cl-missing">Проверьте адрес GitHub</span>';
}

function stopChecklistView() {
  if (!checklistView) return;
  checklistView.unsubs.forEach(stop => stop());
  checklistView = null;
}

function loadChecklistProgress(openGid) {
  stopChecklistView();
  const panel = document.getElementById('tab-checklist');
  const detail = document.getElementById('checklistDetail');
  const overview = panel.querySelector('.card');
  const gids = Object.keys(allGroups).filter(gid => clSpecFor(gid) &&
    (_currentAdminCourses === null || _currentAdminCourses.includes(gid.split('_')[0]))).sort();
  const view = checklistView = { unsubs: [], gid: null };
  const tabs = document.querySelector('.tabs');
  if (tabs) {
    const align = () => panel.style.setProperty('--cl-top', tabs.offsetHeight + 'px');
    align();
    const observer = new ResizeObserver(align);
    observer.observe(tabs);
    view.unsubs.push(() => observer.disconnect());
  }
  detail.replaceChildren();
  overview.innerHTML = '<h3>Зачётные листы</h3>' +
    (gids.length ? '<p>Самооценка показывает, сколько обязательных пунктов отметил хотя бы один участник. Подтверждения преподавателя учитываются отдельно.</p>' : '<p>Нет доступных групп с зачётным листом.</p>');
  const slots = new Map();
  for (const gid of gids) {
    const spec = clSpecFor(gid);
    const g = allGroups[gid];
    const cid = gid.split('_')[0];
    if (!slots.has(cid)) {
      overview.insertAdjacentHTML('beforeend', '<h4><a href="' + escapeHtml(spec.page) + '">' + escapeHtml(spec.title) + ' ↗</a></h4><div class="cl-groups"></div>');
      slots.set(cid, overview.lastElementChild);
    }
    const row = document.createElement('div');
    row.className = 'cl-group';
    row.id = 'clrow-' + gid;
    row.innerHTML = '<button type="button" aria-pressed="false">Группа ' + gid.split('_').pop() +
      ' · Открыть лист</button><div class="cl-repo"></div><div class="cl-names"></div><div class="cl-progress"></div><small></small>';
    slots.get(cid).append(row);
    row.querySelector('button').onclick = () => showGroupChecklist(gid);
    const required = spec.items.filter(it => it.req);
    const approvals = {};
    g.clApprovals = approvals;
    function refresh() {
      const items = g.checklistItems || {};
      const n = required.filter(it => approvals[it.id]?.checked).length;
      const auto = g.checklistAuto?.summary;
      row.querySelector('.cl-repo').innerHTML = clRepoLink(g.repoUrl);
      row.querySelector('.cl-names').textContent = g.members.map(m => {
        const count = required.filter(it => items[it.id]?.by?.[m.uid]?.checked).length;
        return (m.fio || m.email || 'Участник').split(' ')[0] + ' ' + count;
      }).join(' · ');
      row.querySelector('.cl-progress').textContent = 'Самооценка ' + (g.checklistReqChecked || 0) + '/' + required.length +
        ' · у всех ' + (g.checklistReqAll || 0) + '\nПринято ' + n + '/' + required.length +
        (auto ? ' · Авто ' + auto.reqPass + '/' + auto.reqTotal : '');
      row.querySelector('small').textContent = 'Отметки · ' + (g.checklistLastUpdate || '—');
      if (view.gid === gid) view.update();
    }
    const ref = db.collection('groups').doc(gid);
    function listen(source, apply) {
      view.unsubs.push(source.onSnapshot(snap => {
        if (checklistView !== view) return;
        apply(snap);
        refresh();
      }, () => {
        row.dataset.error = 'Не удалось обновить данные';
      }));
    }
    refresh();
    listen(ref, snap => { g.repoUrl = snap.exists ? snap.data().repoUrl || '' : ''; });
    listen(ref.collection('checklist'), snap => clApply(gid, snap));
    listen(ref.collection('admin_checklist'), snap => {
      Object.keys(approvals).forEach(id => delete approvals[id]);
      snap.forEach(doc => { approvals[doc.id] = doc.data(); });
    });
  }
  view.gids = gids;
  if (gids.includes(openGid)) showGroupChecklist(openGid);
}

function showGroupChecklistSpec(gid, spec) {
  const view = checklistView;
  if (!view || !view.gids.includes(gid)) return;
  view.gid = gid;
  const g = allGroups[gid];
  const root = document.getElementById('checklistDetail');
  const name = m => m.fio || m.email || 'Участник';
  const esc = escapeHtml;
  const options = view.gids.map(id => '<option value="' + id + '">' + id.split('_')[0] + ' · Группа ' + id.split('_').pop() + '</option>').join('');
  const previous = ['.cl-section', '.cl-status', '[type=search]'].map(sel => root.querySelector(sel)?.value || '');
  root.innerHTML = `<div class="cl-toolbar">
    <select aria-label="Группа" class="cl-select">${options}</select>
    <div class="cl-repo"></div><button type="button" class="btn btn-sm cl-close">К группам ↑</button>
    <input type="search" placeholder="Номер или название" aria-label="Поиск по пунктам">
    <select aria-label="Раздел" class="cl-section"><option value="">Все разделы</option><option value="req">Обязательные</option><option value="opt">Дополнительные</option>
    ${spec.blocks.map(b => '<option value="'+b.id+'">'+b.num+'. '+esc(b.title)+'</option>').join('')}</select>
    <select aria-label="Статус" class="cl-status"><option value="">Все пункты</option><option value="pending">Не приняты</option><option value="claimed">Отметили студенты</option><option value="accepted">Приняты</option><option value="comment">С комментарием</option></select>
    <output></output></div><div class="cl-members"></div><div class="cl-auto"></div><div class="cl-items"></div>`;
  const q = sel => root.querySelector(sel);
  function highlight() {
    view.gids.forEach(id => document.getElementById('clrow-' + id).querySelector('button').setAttribute('aria-pressed', String(id === view.gid)));
  }
  highlight();
  q('.cl-select').value = gid;
  q('.cl-section').value = previous[0];
  q('.cl-status').value = previous[1];
  q('[type=search]').value = previous[2];
  q('.cl-select').onchange = e => showGroupChecklist(e.target.value);
  q('.cl-close').onclick = () => {
    view.gid = null;
    highlight();
    root.replaceChildren();
    document.getElementById('clrow-' + gid).querySelector('button').focus();
    document.getElementById('tab-checklist').scrollIntoView();
  };
  const sections = spec.blocks.map(b => {
    const block = document.createElement('section');
    block.innerHTML = '<h4>' + b.num + '. ' + esc(b.title) + (b.req ? '' : ' · дополнительно') + '</h4>';
    q('.cl-items').append(block);
    const rows = b.items.map(it => {
      const row = document.createElement('div');
      row.className = 'cl-item';
      row.innerHTML = `<details><summary>${it.n} · ${esc(it.label)}</summary>${esc(it.result)}</details>
        <div class="cl-who"></div><span class="cl-result"></span>
        <label><input type="checkbox" aria-label="Принять ${it.n}"> Принято</label>
        <input type="text" data-clc="1" aria-label="Комментарий ${it.n}" placeholder="Комментарий">`;
      const check = row.querySelector('[type=checkbox]');
      const comment = row.querySelector('[data-clc]');
      check.onchange = () => toggleAdminCheck(gid, it.id, check.checked);
      comment.onchange = () => saveAdminCheckComment(gid, it.id, comment.value);
      block.append(row);
      return {it,row,check,comment};
    });
    return {b,block,rows};
  });
  view.update = () => {
    const items = g.checklistItems || {};
    const auto = g.checklistAuto;
    const search = q('[type=search]').value.toLowerCase().trim();
    const section = q('.cl-section').value;
    const status = q('.cl-status').value;
    q('.cl-repo').innerHTML = clRepoLink(g.repoUrl);
    q('.cl-members').textContent = g.members.map(name).join(' · ');
    q('.cl-auto').textContent = auto?.summary ? 'Автопроверка · ' + (auto.repo || '') + ' · ' + (auto.sha || '').slice(0,7) + ' · ' +
      (auto.at ? new Date(auto.at).toLocaleString('ru') : '') + ' · ' + (auto.authors || []).map(a => a.name+' ('+a.commits+')').join(', ') : 'Автопроверка ещё не проводилась';
    let visible = 0, accepted = 0;
    for (const {b,block,rows} of sections) {
      const show = !section || section === b.id || section === (b.req ? 'req' : 'opt');
      let shown = 0;
      for (const {it,row,check,comment} of rows) {
        const st = items[it.id] || {};
        const ad = g.clApprovals[it.id] || {};
        if (ad.checked && it.req) accepted++;
        const match = !status || ({pending:!ad.checked, claimed:st.checked || g.members.some(m => st.by?.[m.uid]?.checked), accepted:ad.checked, comment:ad.comment})[status];
        row.hidden = !(show && match && (it.n+' '+it.label+' '+it.result).toLowerCase().includes(search));
        if (row.hidden) continue;
        shown++;
        check.checked = !!ad.checked;
        if (document.activeElement !== comment) comment.value = ad.comment || '';
        row.querySelector('.cl-who').innerHTML = st.checked && !Object.keys(st.by || {}).length ? '✓ Группа' :
          g.members.map(m => {
            const yes = st.by?.[m.uid]?.checked;
            return '<span class="' + (yes ? 'cl-yes' : '') + '">' + (yes ? '✓ ' : '· ') + esc(name(m).split(' ')[0]) + '</span>';
          }).join(' ');
        const ar = auto?.items?.[it.id];
        const badge = row.querySelector('.cl-result');
        badge.textContent = it.auto ? 'Авто ' + (ar ? (ar.s === 'pass' ? '✓' : ar.ok + '/' + ar.n) : '—') : 'Вручную';
        badge.title = (ar?.notes || []).join('\n');
      }
      block.hidden = !shown;
      visible += shown;
    }
    q('output').textContent = (visible ? 'Показано ' + visible + '/' + spec.items.length : 'Нет совпадений') +
      ' · Принято обязательных ' + accepted + '/' + spec.items.filter(it => it.req).length;
  };
  q('[type=search]').oninput = q('.cl-section').onchange = q('.cl-status').onchange = view.update;
  view.update();
  root.scrollIntoView({block:'start'});
}
