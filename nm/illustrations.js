(() => {
  const panel = document.createElement('dialog');
  panel.className = 'illustration';
  panel.setAttribute('aria-label', 'Увеличенный рисунок');
  panel.innerHTML = '<div class="figure-tools"><button type="button" aria-label="Уменьшить">−</button><button type="button" aria-label="Увеличить">+</button><button type="button">Закрыть</button></div><div class="canvas"></div>';
  document.body.append(panel);
  const canvas = panel.querySelector('.canvas');
  const [less, more, close] = panel.querySelectorAll('button');
  let width;
  function scale(k) {
    width = Math.min(3600, Math.max(280, width*k));
    canvas.firstElementChild.style.width = width + 'px';
  }
  less.onclick = () => scale(0.82);
  more.onclick = () => scale(1.22);
  close.onclick = () => panel.close();
  panel.addEventListener('close', () => canvas.replaceChildren());
  panel.addEventListener('keydown', e => e.stopPropagation());
  function enlarge(svg) {
    const copy = svg.cloneNode(true);
    copy.removeAttribute('style');
    copy.removeAttribute('tabindex');
    copy.removeAttribute('role');
    copy.querySelectorAll('[id]').forEach(node => {
      const was = node.id;
      node.id = 'zoom-' + was;
      copy.querySelectorAll('[marker-end],[marker-start],[clip-path],[fill],[stroke]').forEach(el => {
        for (const attr of [...el.attributes]) {
          if (attr.value.includes('url(#'+was+')'))
            el.setAttribute(attr.name,attr.value.replace('url(#'+was+')','url(#zoom-'+was+')'));
        }
      });
    });
    canvas.replaceChildren(copy);
    panel.showModal();
    width = Math.min(canvas.clientWidth-12, svg.classList.contains('chart') ? 960 : 1500);
    scale(1);
    canvas.scrollTo(0,0);
  }
  for(const svg of document.querySelectorAll('article svg, .panel svg')) {
    if(svg.closest('mjx-container,button,a')) continue;
    svg.setAttribute('tabindex','0');
    svg.setAttribute('role','button');
    svg.setAttribute('aria-label','Увеличить рисунок. '+(svg.getAttribute('aria-label')||''));
    svg.onclick = () => enlarge(svg);
    svg.addEventListener('keydown', e => {
      if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();enlarge(svg);}
    });
    if(svg.classList.contains('chart') && svg.closest('.panel')){
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'expand-chart';
      button.textContent = 'Увеличить схему';
      button.onclick = () => enlarge(svg);
      svg.after(button);
    }
  }
  const article = document.querySelector('.reader article');
  if(!article) return;
  const contents = document.querySelector('.reader .contents');
  if (contents) {
    const list = contents.querySelector('ol');
    const smallScreen = window.matchMedia('(max-width: 940px)');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.textContent = 'Содержание параграфа';
    list.id = 'section-list';
    toggle.setAttribute('aria-controls', list.id);
    function setOpen(open) {
      list.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    }
    toggle.onclick = () => setOpen(list.hidden);
    contents.prepend(toggle);
    setOpen(!smallScreen.matches);
    smallScreen.addEventListener('change', () => setOpen(!smallScreen.matches));
  }
  function fit() {
    const math = [...article.querySelectorAll('mjx-container')];
    for (const el of math) el.style.zoom = '';
    const sizes = math.map(el => {
      const parent = el.parentElement;
      const available = parent.clientWidth || article.clientWidth;
      const measured = Math.max(el.scrollWidth, el.getBoundingClientRect().width);
      return measured > available + 3 ? Math.max(.79, (available-4)/measured) : 1;
    });
    math.forEach((el,i) => {
      if (sizes[i] < 1) el.style.zoom = String(sizes[i]);
      el.classList.toggle('long-equation', sizes[i] === .79);
    });
  }
  window.addEventListener('load',async () => {
    await window.MathJax?.startup?.promise;
    await document.fonts.ready;
    let last = 0;
    new ResizeObserver(() => {
      if(last !== article.clientWidth) {
        last=article.clientWidth;
        requestAnimationFrame(fit);
      }
    }).observe(article);
  });
})();
