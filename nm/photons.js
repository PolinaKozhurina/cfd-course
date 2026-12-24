window.mountPhotons = () => {
  const box=document.getElementById('photons');
  if(!box)return;
  const lab=!!box.closest('#lab-body');
  const unit=lab?'мм':'см', mu=lab?0.4:2, start=lab?17:1, scale=lab?5:1;
  const fmt=(v,k=4)=>v.toFixed(k).replace('.',',');
  box.innerHTML=`
    <h3>Сколько частиц пройдёт пластину?</h3>
    <p>Пустите одну частицу, затем целую серию. Меняйте толщину пластины и следите за долей прохождений без столкновений.</p>
    <div class="ph-tools"><label>Толщина <b></b> <input aria-label="Толщина пластины" type="range" min="1" max="10" value="5"></label>
    <span>μ = ${fmt(mu,lab?1:0)} ${unit}⁻¹</span></div>
    <svg viewBox="0 0 640 215" role="img" aria-label="Пути частиц от источника до первого столкновения или детектора">
      <defs>
        <linearGradient id="glass"><stop stop-color="#98bed7"/><stop offset=".18" stop-color="#e4f2fb"/><stop offset=".8" stop-color="#cae0f0"/><stop offset="1" stop-color="#93b3cc"/></linearGradient>
        <linearGradient id="steel"><stop stop-color="#16283c"/><stop offset=".5" stop-color="#526d86"/><stop offset="1" stop-color="#112438"/></linearGradient>
      </defs>
      <rect width="640" height="215" fill="#f3f7fa"/>
      <g text-anchor="middle" fill="#132f49" font-size="21"><text x="66" y="27">Источник</text><text x="577" y="27">Детектор</text><text id="slab-name" y="27">Пластина</text></g>
      <rect x="28" y="49" width="72" height="141" rx="8" fill="url(#steel)"/>
      <rect x="96" y="57" width="13" height="125" rx="3" fill="#7695b0"/>
      <rect x="546" y="47" width="58" height="145" rx="6" fill="url(#steel)"/>
      <rect x="538" y="53" width="9" height="133" rx="2" fill="#45857f"/>
      <rect id="slab" x="202" y="39" height="160" fill="url(#glass)" stroke="#567993"/>
      <g id="trails"></g>
    </svg>
    <div class="ph-legend"><span>● Прохождение</span> <span>× Первое столкновение</span></div>
    <div class="ph-tools"><button type="button">Одна частица</button><button type="button">+100</button><button type="button">Пуск</button><button type="button">Сначала</button></div>
    <div class="ph-stats"></div>
    <div class="ph-last"></div>
    <svg viewBox="0 0 640 201" role="img" aria-label="Зависимость доли прошедших частиц от числа испытаний">
      <g fill="#203c55" font-size="18"><text x="8" y="22">1</text><text x="4" y="94">0,5</text><text x="8" y="166">0</text>
      <text x="40" y="190">1</text><text x="170" y="190">10</text><text x="307" y="190">100</text><text x="441" y="190">1 000</text><text x="550" y="190">10 000</text><text x="617" y="190">N</text></g>
      <path d="M44 16H600M44 88H600M44 160H600M44 16V160M183 16V160M322 16V160M461 16V160M600 16V160" stroke="#cad7df" fill="none"/>
      <path id="theory" stroke="#1b796d" stroke-width="2.5" stroke-dasharray="7 4"/>
      <polyline id="series" fill="none" stroke="#172f4a" stroke-width="2.5"/><circle id="tip" r="4" fill="#172f4a"/>
    </svg>
    <small>Сплошная линия показывает m/N, пунктир — вероятность exp(−μd). Каждое деление по горизонтали увеличивает N в 10 раз. Видны последние 12 траекторий, разнесённые по высоте. После первого столкновения путь не моделируем.</small>
    <small>Начальное состояние генератора s₀ = ${start}. При смене толщины серия начинается заново с теми же случайными числами.</small>`;
  const get=sel=>box.querySelector(sel);
  const [one,hundred,play,reset]=box.querySelectorAll('button');
  let s,n,m,d,history,points,timer;
  const input=get('input');
  function stop(){
    clearInterval(timer); timer=null;
    play.textContent='Пуск';
  }
  function draw(count){
    const expected=Math.exp(-mu*d);
    for(let i=0;i<count && n<10000;i++){
      s=(16807*s)%2147483647;
      const u=s/2147483647, length=-Math.log(u)/mu, passed=length>=d;
      if(passed)m++;
      n++;
      history.push({u,length,passed,slot:(n-1)%12});
      if(history.length>12)history.shift();
      if(n<=100 || n%Math.pow(10,Math.floor(Math.log10(n))-1)===0)points.push(coord());
    }
    function coord(){return (44+139*Math.log10(n))+','+(160-144*m/n);}
    const last=history.at(-1), width=288*d/scale;
    get('#slab').setAttribute('width',width);
    get('#slab-name').setAttribute('x',202+width/2);
    get('label b').textContent=fmt(d,1)+' '+unit;
    get('#trails').innerHTML=history.map(t=>{
      const y=65+t.slot*10, x=t.passed?541:202+width*t.length/d;
      const color=t.passed?'#00685d':'#96451c';
      return `<g opacity="${t===last?1:.64}" stroke="${color}" stroke-width="${t===last?3:1.6}"><path d="M109 ${y}H${x}"/>${t.passed?'<circle cx="541" cy="'+y+'" r="3" fill="white"/>':'<path d="M'+(x-4)+' '+(y-4)+'l8 8m-8 0l8 -8"/>'}</g>`;
    }).join('');
    if(count && count<=1 && !matchMedia('(prefers-reduced-motion: reduce)').matches){
      const path=get('#trails').lastElementChild.firstElementChild;
      path.animate([{strokeDasharray:'450',strokeDashoffset:450},{strokeDasharray:'450',strokeDashoffset:0}],{duration:420});
    }
    get('.ph-stats').innerHTML='<span>N = '+n+'</span><span>m = '+m+'</span><b>m/N = '+(n?fmt(m/n):'—')+'</b><span>Теория '+fmt(expected)+'</span>';
    get('.ph-last').textContent=last?'№ '+n+' · U = '+fmt(last.u,7)+' · ℓ = −ln(U)/μ ≈ '+fmt(last.length,5)+' '+unit+(last.passed?' ≥ d. Частица прошла.':' < d. Столкновение в пластине.'):'Сравните свободный пробег ℓ с толщиной d. Если ℓ ≥ d, счётчик m увеличится на единицу.';
    get('#theory').setAttribute('d','M44 '+(160-144*expected)+'H600');
    get('#series').setAttribute('points',n?points.concat(coord()).join(' '):'');
    get('#tip').setAttribute('cx',n?44+139*Math.log10(n):-20);
    get('#tip').setAttribute('cy',n?160-144*m/n:0);
    one.disabled=hundred.disabled=play.disabled=n===10000;
    if(n===10000)stop();
  }
  function clear(){
    stop();s=start;n=m=0;points=[];history=[];d=+input.value*scale/10;draw(0);
  }
  one.onclick=()=>{stop();draw(1);};
  hundred.onclick=()=>{stop();draw(100);};
  play.onclick=()=>{
    if(timer)return stop();
    play.textContent='Пауза';
    timer=setInterval(()=>draw(n<12?1:n<100?4:n<1000?30:200),100);
  };
  box.snapshot=()=>{
    stop();
    if(!n)draw(5);
    const copy=get('svg').cloneNode(true);
    copy.querySelector('#trails').replaceChildren(document.createComment('tracks'));
    const scene=copy.outerHTML.replaceAll('id="','id="trace-').replaceAll('url(#','url(#trace-');
    const before=n>history.length?{n:n-history.length,m:m-history.filter(t=>t.passed).length}:null;
    return {scene,history:history.slice(),total:n,d,mu,before};
  };
  reset.onclick=input.oninput=clear;
  clear();
};
if(document.getElementById("photons"))window.mountPhotons();