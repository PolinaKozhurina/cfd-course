// ============================================================
// Автопроверка репозитория группы по ссылке GitHub
// ------------------------------------------------------------
// CFDRepoCheck.run(url, spec, {token, members, onProgress}) → результат:
//   { repo, branch, sha, files, codeFiles, markers:{NAME:['file:line']},
//     items:{id:{status:'pass'|'part'|'fail', notes:[...] }}, summary, authors,
//     codeContents:{file:text} }
// Список файлов — GitHub API (2–3 запроса), содержимое — raw.githubusercontent.com
// (не расходует лимит API). Репозиторий должен быть публичным; для закрытого
// нужен токен с доступом (только в админке).
// Спецификация пунктов — js/zachet-spec.js.
// ============================================================
(function () {
  'use strict';

  function parseGhUrl(url) {
    var clean = String(url || '').trim().replace(/\/+$/, '').replace(/\.git$/, '');
    var m = clean.match(/github\.com\/([^\/\s]+)\/([^\/\s#?]+)(?:\/tree\/([^\/\s]+)(?:\/(.+))?)?/);
    if (!m) return null;
    return { owner: m[1], repo: m[2], branch: m[3] || null, sub: m[4] ? m[4].replace(/\/+$/, '') : '' };
  }

  async function api(path, token) {
    var headers = { 'Accept': 'application/vnd.github+json' };
    if (token) headers['Authorization'] = 'token ' + token;
    var r = await fetch('https://api.github.com/' + path, { headers: headers });
    if (r.status === 404) throw new Error('репозиторий не найден или закрыт (нужен публичный репозиторий)');
    if (r.status === 403 || r.status === 429) throw new Error('исчерпан лимит запросов GitHub API, повторите через час' + (token ? '' : ' или укажите токен'));
    if (!r.ok) throw new Error('GitHub API: ' + r.status);
    return r.json();
  }

  async function raw(gh, sha, path, token) {
    var enc = path.split('/').map(encodeURIComponent).join('/');
    var r = await fetch('https://raw.githubusercontent.com/' + gh.owner + '/' + gh.repo + '/' + sha + '/' + enc,
      token ? { headers: { 'Authorization': 'token ' + token } } : undefined);
    if (!r.ok) throw new Error('raw ' + r.status + ' ' + path);
    return r.text();
  }

  // glob → RegExp: ** — любые папки, * — в пределах имени, ? — один символ
  function globRe(g) {
    var s = '';
    for (var i = 0; i < g.length; i++) {
      var c = g[i];
      if (c === '*' && g[i + 1] === '*') { s += '.*'; i++; if (g[i + 1] === '/') i++; }
      else if (c === '*') s += '[^/]*';
      else if (c === '?') s += '[^/]';
      else s += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
    return new RegExp('^' + s + '$', 'i');
  }
  function matchFiles(paths, g) { var re = globRe(g); return paths.filter(function (p) { return re.test(p); }); }

  function parseCsv(text) {
    var lines = String(text || '').split(/\r?\n/).filter(function (l) { return l.trim() && !/^\s*#/.test(l); });
    if (!lines.length) return { cols: [], rows: [] };
    var sep = lines[0].indexOf(';') >= 0 && lines[0].indexOf(',') < 0 ? ';' : ',';
    var cols = lines[0].split(sep).map(function (c) { return c.trim().replace(/^"|"$/g, ''); });
    var lc = cols.map(function (c) { return c.toLowerCase(); });
    var rows = lines.slice(1).map(function (l) {
      var v = l.split(sep), o = {};
      lc.forEach(function (c, k) { o[c] = (v[k] || '').trim().replace(/^"|"$/g, ''); });
      return o;
    });
    return { cols: cols, rows: rows };
  }
  function same(a, b) {
    if (typeof b === 'number') return Math.abs(parseFloat(a) - b) < 1e-9;
    return String(a || '').trim().toLowerCase() === String(b).toLowerCase();
  }
  function rowsWhere(rows, where) {
    return rows.filter(function (r) {
      for (var k in where) if (!same(r[k.toLowerCase()], where[k])) return false;
      return true;
    });
  }
  function num(x) { var v = parseFloat(String(x).replace(',', '.')); return isFinite(v) ? v : NaN; }
  function fmt(x) { return (Math.abs(x) >= 1e-3 && Math.abs(x) < 1e4) || x === 0 ? String(+x.toPrecision(4)) : x.toExponential(2); }
  function whereText(w) { var a = []; for (var k in w) a.push(k + '=' + w[k]); return a.join(', '); }

  function parseKv(text) {
    var o = {};
    String(text || '').split(/\r?\n/).forEach(function (l) {
      l = l.replace(/[#;].*$/, '');
      var m = l.match(/^\s*([A-Za-z_][\w.\-]*)\s*[=:]\s*(.*?)\s*$/);
      if (m) o[m[1].toLowerCase()] = m[2];
    });
    return o;
  }

  async function run(url, spec, opts) {
    opts = opts || {};
    var token = opts.token || '';
    var progress = opts.onProgress || function () {};
    var gh = parseGhUrl(url);
    if (!gh) throw new Error('ссылка не похожа на https://github.com/владелец/репозиторий');

    progress('Список файлов…');
    var info = await api('repos/' + gh.owner + '/' + gh.repo, token);
    var branch = gh.branch || info.default_branch || 'main';
    var br = await api('repos/' + gh.owner + '/' + gh.repo + '/commits/' + encodeURIComponent(branch), token);
    var sha = br.sha;
    var tree = await api('repos/' + gh.owner + '/' + gh.repo + '/git/trees/' + sha + '?recursive=1', token);
    var all = (tree.tree || []).filter(function (t) { return t.type === 'blob'; });
    var pre = gh.sub ? gh.sub + '/' : '';
    var sizes = {};
    var paths = all.filter(function (t) { return !pre || t.path.indexOf(pre) === 0; }).map(function (t) {
      var p = t.path.substring(pre.length); sizes[p] = t.size || 0; return p;
    });

    var res = {
      repo: gh.owner + '/' + gh.repo + (gh.sub ? '/' + gh.sub : ''), url: url, branch: branch, sha: sha,
      truncated: !!tree.truncated, files: paths.length, codeFiles: [], markers: {}, items: {}, authors: [],
      codeContents: {}, at: new Date().toISOString()
    };

    // ---- код и маркеры
    var exts = spec.codeExt || ['.cpp', '.h', '.hpp', '.py'];
    var code = paths.filter(function (p) {
      var lp = p.toLowerCase();
      if (/(^|\/)(build|cmake-build[^\/]*|third_party|external|extern|vendor|\.git)\//.test(lp)) return false;
      if (/^results\//.test(lp) && !/\.(ini|cfg)$/.test(lp)) return false;
      if ((sizes[p] || 0) > 800000) return false;
      return exts.some(function (e) { return lp.endsWith(e); }) || /cmakelists\.txt$/.test(lp);
    }).slice(0, 400);
    res.codeFiles = code;
    var done = 0;
    for (var i = 0; i < code.length; i += 12) {
      var batch = code.slice(i, i + 12);
      var got = await Promise.allSettled(batch.map(function (p) { return raw(gh, sha, pre + p, token).then(function (t) { return [p, t]; }); }));
      got.forEach(function (g) {
        if (g.status !== 'fulfilled') return;
        var p = g.value[0], t = g.value[1];
        res.codeContents[p] = t;
        var lines = t.split(/\r?\n/);
        for (var ln = 0; ln < lines.length; ln++) {
          var re = /CHECK\s*:\s*([A-Z][A-Z0-9_]*)/g, m;
          while ((m = re.exec(lines[ln]))) {
            (res.markers[m[1]] = res.markers[m[1]] || []).push(p + ':' + (ln + 1));
          }
        }
      });
      done += batch.length;
      progress('Код: ' + done + ' / ' + code.length + ' файлов');
    }

    // ---- текстовые файлы для проверок (CSV, ini, txt)
    var cache = {};
    async function text(p) {
      if (p in cache) return cache[p];
      if (res.codeContents[p] != null) return (cache[p] = res.codeContents[p]);
      var hit = paths.filter(function (q) { return q.toLowerCase() === p.toLowerCase(); })[0];
      if (!hit) return (cache[p] = null);
      try { cache[p] = await raw(gh, sha, pre + hit, token); } catch (e) { cache[p] = null; }
      return cache[p];
    }
    var csvCache = {};
    async function csv(p) {
      if (p in csvCache) return csvCache[p];
      var t = await text(p);
      return (csvCache[p] = t == null ? null : parseCsv(t));
    }

    // ---- авторы коммитов
    var needAuthors = spec.items.some(function (it) { return it.auto && it.auto.authors; });
    if (needAuthors) {
      try {
        var cm = await api('repos/' + gh.owner + '/' + gh.repo + '/commits?per_page=100&sha=' + encodeURIComponent(branch), token);
        var cnt = {};
        cm.forEach(function (c) {
          var n = (c.author && c.author.login) || (c.commit && c.commit.author && c.commit.author.name) || '?';
          cnt[n] = (cnt[n] || 0) + 1;
        });
        res.authors = Object.keys(cnt).map(function (k) { return { name: k, commits: cnt[k] }; })
          .sort(function (a, b) { return b.commits - a.commits; });
      } catch (e) { res.authorsError = e.message; }
    }

    // ---- пункты
    progress('Проверка пунктов…');
    var members = opts.members || 0;
    for (var k = 0; k < spec.items.length; k++) {
      var it = spec.items[k], a = it.auto;
      if (!a) continue;
      var ok = 0, total = 0, notes = [];
      var put = function (pass, note) { total++; if (pass) ok++; notes.push((pass ? '✓ ' : '✗ ') + note); };

      (a.markers || []).forEach(function (mk) {
        var where = res.markers[mk];
        put(!!where, 'CHECK: ' + mk + (where ? ' — ' + where.slice(0, 2).join(', ') + (where.length > 2 ? ' …' : '') : ' не найден'));
      });
      if (a.files && a.files.length) {
        if (a.anyFile) {
          var anyHit = a.files.some(function (g) { return matchFiles(paths, g).length; });
          put(anyHit, a.files.join(' или ') + (anyHit ? '' : ' — нет'));
        } else {
          a.files.forEach(function (g) {
            var hit = matchFiles(paths, g);
            put(hit.length > 0, g + (hit.length ? (hit.length > 1 ? ' — ' + hit.length + ' файл(ов)' : '') : ' — нет'));
          });
        }
      }
      if (a.authors) {
        var na = res.authors.length;
        var need = members || 1;
        put(na >= need, 'авторов коммитов: ' + na + (members ? ' (участников: ' + members + ')' : '') +
          (na ? ' — ' + res.authors.map(function (x) { return x.name + ' ' + x.commits; }).join(', ') : ''));
      }
      for (var c = 0; c < (a.checks || []).length; c++) {
        var ch = a.checks[c];
        try {
          if (ch.type === 'cols') {
            var d = await csv(ch.file);
            if (!d) { put(false, ch.file + ' — нет'); continue; }
            var lc = d.cols.map(function (x) { return x.toLowerCase(); });
            var miss = ch.cols.filter(function (x) { return lc.indexOf(x.toLowerCase()) < 0; });
            put(!miss.length, ch.file + (miss.length ? ' — нет столбцов: ' + miss.join(', ') : ' — столбцы на месте, строк: ' + d.rows.length));
          } else if (ch.type === 'rows') {
            var d2 = await csv(ch.file);
            if (!d2) { put(false, ch.file + ' — нет'); continue; }
            var base = rowsWhere(d2.rows, ch.where || {});
            var combos = [{}];
            Object.keys(ch.need).forEach(function (key) {
              var nx = [];
              combos.forEach(function (cb) { ch.need[key].forEach(function (v) { var o = Object.assign({}, cb); o[key] = v; nx.push(o); }); });
              combos = nx;
            });
            var lack = combos.filter(function (cb) { return !rowsWhere(base, cb).length; });
            put(!lack.length, 'строки ' + whereText(ch.where || {}) + ': ' + (combos.length - lack.length) + ' из ' + combos.length +
              (lack.length ? ' — нет: ' + lack.slice(0, 4).map(whereText).join('; ') + (lack.length > 4 ? ' …' : '') : ''));
          } else if (ch.type === 'value') {
            var d3 = await csv(ch.file);
            if (!d3) { put(false, ch.file + ' — нет'); continue; }
            var r = rowsWhere(d3.rows, ch.where)[0];
            var lbl = whereText(ch.where) + ': ' + ch.field;
            if (!r) { put(false, lbl + ' — строки нет'); continue; }
            var v = num(r[ch.field.toLowerCase()]);
            var good = isFinite(v) && (ch.max == null || v <= ch.max) && (ch.min == null || v >= ch.min);
            put(good, lbl + ' = ' + (isFinite(v) ? fmt(v) : '—') + (ch.max != null ? ' (≤ ' + fmt(ch.max) + ')' : '') + (ch.min != null ? ' (≥ ' + fmt(ch.min) + ')' : ''));
          } else if (ch.type === 'order') {
            var d4 = await csv(ch.file);
            if (!d4) { put(false, ch.file + ' — нет'); continue; }
            var rs = rowsWhere(d4.rows, ch.where).map(function (x) { return { N: num(x.n), e: num(x[ch.field.toLowerCase()]) }; })
              .filter(function (x) { return isFinite(x.N) && isFinite(x.e) && x.e > 0; }).sort(function (p, q) { return p.N - q.N; });
            var lbl4 = 'порядок ' + whereText(ch.where);
            if (rs.length < 2) { put(false, lbl4 + ' — меньше двух сеток'); continue; }
            var A = rs[rs.length - 2], B = rs[rs.length - 1];
            var q = Math.log(A.e / B.e) / Math.log(B.N / A.N);
            put(q >= ch.min, lbl4 + ' (N = ' + A.N + '→' + B.N + ') = ' + q.toFixed(2) + ' (≥ ' + ch.min + ')');
          } else if (ch.type === 'keys') {
            var t5 = await text(ch.file);
            if (t5 == null) { put(false, ch.file + ' — нет'); continue; }
            var kv = parseKv(t5);
            var mk5 = ch.keys.filter(function (x) { return !(x.toLowerCase() in kv); });
            put(!mk5.length, ch.file + (mk5.length ? ' — нет ключей: ' + mk5.join(', ') : ' — ключи на месте'));
          } else if (ch.type === 'kv') {
            var t6 = await text(ch.file);
            if (t6 == null) { put(false, ch.file + ' — нет'); continue; }
            var v6 = num(parseKv(t6)[ch.key.toLowerCase()]);
            var g6 = isFinite(v6) && (ch.max == null || v6 <= ch.max) && (ch.min == null || v6 >= ch.min);
            put(g6, ch.file + ': ' + ch.key + ' = ' + (isFinite(v6) ? fmt(v6) : '—'));
          } else if (ch.type === 'grep') {
            var fs = matchFiles(paths, ch.files).filter(function (q) { return res.codeContents[q] != null; }), re7 = new RegExp(ch.re, 'i'), hit7 = null;
            for (var f = 0; f < fs.length && !hit7; f++) { var t7 = await text(fs[f]); if (t7 && re7.test(t7)) hit7 = fs[f]; }
            put(!!hit7, (hit7 ? hit7 + ' содержит ' : 'не найдено ') + ch.re.replace(/\\\\/g, '\\'));
          } else if (ch.type === 'count') {
            var n8 = matchFiles(paths, ch.files).length;
            var need8 = ch.min === 'members' ? (members || 1) : ch.min;
            put(n8 >= need8, ch.files + ': ' + n8 + ' (нужно ' + need8 + ')');
          } else if (ch.type === 'colpos') {
            var d9 = await csv(ch.file);
            if (!d9 || !d9.rows.length) { put(false, ch.file + ' — нет строк'); continue; }
            var bad = d9.rows.filter(function (x) { return !(num(x[ch.field.toLowerCase()]) > 0); }).length;
            put(!bad, ch.field + ' > 0 ' + (bad ? '— не заполнено в ' + bad + ' строк(ах)' : 'во всех ' + d9.rows.length + ' строках'));
          }
        } catch (e) { put(false, (ch.file || ch.type) + ' — ошибка: ' + e.message); }
      }
      res.items[it.id] = { status: total && ok === total ? 'pass' : ok ? 'part' : 'fail', ok: ok, total: total, notes: notes };
    }

    var reqAuto = spec.items.filter(function (it) { return it.req && res.items[it.id]; });
    res.summary = {
      reqPass: reqAuto.filter(function (it) { return res.items[it.id].status === 'pass'; }).length,
      reqTotal: reqAuto.length,
      optPass: spec.items.filter(function (it) { return !it.req && res.items[it.id] && res.items[it.id].status === 'pass'; }).length,
      optTotal: spec.items.filter(function (it) { return !it.req && res.items[it.id]; }).length,
      markers: Object.keys(res.markers).length
    };
    return res;
  }

  // Компактная запись для Firestore (без исходников)
  function toDoc(res) {
    var items = {};
    Object.keys(res.items).forEach(function (id) {
      var x = res.items[id];
      items[id] = { s: x.status, ok: x.ok, n: x.total, notes: x.notes.slice(0, 12).map(function (s) { return s.slice(0, 300); }) };
    });
    return {
      auto: true, repo: res.repo, url: res.url, branch: res.branch, sha: res.sha, files: res.files,
      codeFiles: res.codeFiles.length, markers: Object.keys(res.markers), authors: res.authors.slice(0, 20),
      items: items, summary: res.summary, at: res.at
    };
  }

  // Анти-плагиат: сходимость наборов 50-символьных n-грамм нормализованного кода
  function normalizeCode(code) {
    return String(code || '')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').replace(/#.*$/gm, '')
      .replace(/\s+/g, ' ').replace(/[{}();,]/g, '').toLowerCase().trim();
  }

  window.CFDRepoCheck = { parseGhUrl: parseGhUrl, run: run, toDoc: toDoc, globRe: globRe, parseCsv: parseCsv, normalizeCode: normalizeCode };
})();
