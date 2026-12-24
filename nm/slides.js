const pages = [...document.querySelectorAll('.panel')];
const count = document.querySelector('#position');
const prev = document.querySelector('#prev');
const next = document.querySelector('#next');
let current;
function show(n) {
  current = Math.min(pages.length, Math.max(1, n || 1));
  pages.forEach((p,i) => {p.hidden = i+1 !== current; p.classList.toggle('active', !p.hidden);});
  count.textContent = current + ' / ' + pages.length;
  prev.disabled = current === 1;
  next.disabled = current === pages.length;
  history.replaceState(null, '', '#' + current);
  window.scrollTo(0,0);
}
prev.onclick = () => show(current-1);
next.onclick = () => show(current+1);
document.addEventListener('keydown', e => {
  if(e.ctrlKey || e.metaKey || e.altKey || (e.key === ' ' && e.target.tagName === 'BUTTON')) return;
  const n = {ArrowLeft:current-1, ArrowRight:current+1, PageUp:current-1, PageDown:current+1, Home:1, End:pages.length, ' ':current+1}[e.key];
  if(n !== undefined){e.preventDefault(); show(n);}
});
show(parseInt(location.hash.slice(1),10));
window.CFDSlideTools?.init({
  slidesSelector: '.panel',
  activeClass: 'active',
  getCurrentIndex: () => current - 1,
  onGoToSlide: i => show(i + 1),
  hudSelector: '.controls',
  projectName: 'nm-' + location.pathname.split('/').pop().split('.')[0]
});
