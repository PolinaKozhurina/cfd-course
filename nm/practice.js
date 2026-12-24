(() => {
  const mount = document.getElementById('lab-body');
  const lab = mount.dataset.lab;
  let close;
  function ready(remote, user) {
    if (lab === 'p08') window.mountPhotons?.();
    const shell = mount.querySelector('.editor-shell');
    const input = shell.querySelector('textarea');
    const button = shell.querySelector('button');
    const status = shell.querySelector('pre');
    const saved = shell.querySelector('small');
    const expected = JSON.parse(shell.dataset.values);
    const key = 'nm:' + lab + ':' + user.uid;
    let timer, worker, timeout, ok = remote?.tasks?.experiment === 'ok';
    let local;
    try { local = JSON.parse(localStorage.getItem(key)); } catch {}
    input.value = local?.code ?? remote?.code?.experiment ?? '';
    if (local) ok = local.ok;
    if (ok) status.textContent = 'Численные результаты проверены.';
    function save() {
      clearTimeout(timer);
      timer = null;
      const code = input.value;
      const data = {code:{experiment:code},tasks:{experiment:ok?'ok':'err'},done:Number(ok),total:1};
      CFDLabs.saveProgress(user.uid, 'nm', lab, data).then(r => {
        if(code === input.value && data.done === Number(ok)) {
          saved.textContent = r.ok ? 'Сохранено на сайте' : 'Не удалось сохранить на сайте';
        }
      });
    }
    function changed() {
      try { localStorage.setItem(key,JSON.stringify({code:input.value,ok})); } catch {}
      saved.textContent = 'Сохранение…';
      clearTimeout(timer);
      timer = setTimeout(save,1000);
    }
    function stop() {
      clearTimeout(timeout);
      worker?.terminate();
      worker = null;
      button.disabled = false;
    }
    input.oninput = () => {
      stop();
      ok = false;
      status.textContent = 'Программа изменена. Проверьте её ещё раз.';
      changed();
    };
    button.onclick = () => {
      if (!input.value.trim()) { status.textContent = 'Введите программу на C++.'; return; }
      button.disabled = true;
      status.textContent = 'Загрузка компилятора и запуск…';
      let output = '';
      function fail(text) {stop(); status.textContent = text;}
      timeout = setTimeout(() => fail('Время ожидания истекло. Проверьте соединение и условия завершения циклов.'),120000);
      worker = new Worker('compiler.js',{type:'module'});
      worker.onerror = e => fail(e.message || 'Ошибка компилятора');
      worker.onmessage = ({data}) => {
        if(data.error) return fail(data.error);
        if(data.output) output += data.output;
        if(output.length > 65536) return fail('Слишком много строк вывода.');
        if(!data.end) return;
        stop();
        const values = output.trim() ? output.trim().split(/\s+/).map(Number) : [];
        const bad = expected.flatMap((v,i) =>
          !Number.isFinite(values[i]) || Math.abs(v-values[i]) > 1e-8 ? [i+1] : []);
        ok = values.length === expected.length && !bad.length;
        const verdict = ok ? 'Численные результаты верны.' :
          values.length !== expected.length ? 'Ожидается чисел — ' + expected.length + ', получено — ' + values.length :
          'Проверьте значения на позициях ' + bad.join(', ');
        status.textContent = output + '\n' + verdict;
        changed();
        save();
      };
      worker.postMessage(input.value);
    };
    const flush = () => {if(timer) save();};
    window.addEventListener('pagehide',flush);
    close = () => {stop(); flush(); window.removeEventListener('pagehide',flush);};
  }
  if (!window.CFDLabs) {mount.textContent='Не удалось подключиться к сервису лабораторных.';return;}
  CFDLabs.mountLab({cid:'nm', lab, encUrl:mount.dataset.src, mount, onReady:ready, onClosed:()=>close?.()});
})();
