(() => {
  const box=document.querySelector('.experiment');
  const get=sel=>box.querySelector(sel);
  const heat=box.id==='rod-demo';
  const num=(v,d=2)=>Number(v.toFixed(d)).toLocaleString('ru-RU',{maximumFractionDigits:d});
  box.innerHTML=(heat?`
    <h3>Как прогревается стержень</h3>
    <p>Меняйте шаг времени при неизменной сетке из десяти участков. Проверьте, когда правый торец прогреется до 70 °C.</p>
    <div class="ph-tools"><label>Шаг времени <select><option value="15">15 с</option><option value="30" selected>30 с</option><option value="37.5">37,5 с</option><option value="45">45 с</option><option value="60">60 с</option></select></label>
    <label>Узел <input type="range" min="0" max="10" value="10"></label></div>`:`
    <h3>К какому корню приведёт касательная?</h3>
    <p>На каждом шаге точка пересечения касательной с осью u задаёт следующее приближение. Сравните старт при u₀ = 0 и при u₀ = 3.</p>
    <div class="ph-tools"><label>Начальное u₀ <input type="range" min="0" max="3" step="0.05" value="0"> <output></output></label></div>`)+`
    <div class="ex-plot"></div>
    <div class="ph-stats"></div>
    <div class="ph-tools"><button type="button">Сначала</button><button type="button">Назад</button><button type="button">Шаг</button><button type="button">Пуск</button><button type="button">В конец</button></div>
    <div class="ex-note" aria-live="polite"></div>`;
  const [reset,prev,next,play,finish]=box.querySelectorAll('button');
  let timer,k=0,frames=[],dt,r;
  const axis='#6d8496',ink='#153853',red='#aa3b29';
  const line=(x,y,u,v,c=axis,dash='')=>`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${c}" stroke-width="2" stroke-dasharray="${dash}"/>`;
  const label=(x,y,v,align='middle',c=ink)=>`<text x="${x}" y="${y}" text-anchor="${align}" fill="${c}">${v}</text>`;
  const dot=(x,y,c)=>`<circle cx="${x}" cy="${y}" r="5" fill="${c}" stroke="white"/>`;
  const plot=(points,c)=>`<polyline points="${points.join(' ')}" fill="none" stroke="${c}" stroke-width="3"/>`;
  const f=u=>u-.2*Math.exp(u);
  function compute(){
    pause();k=0;
    if(heat){
      dt=+get('select').value;r=dt/75;
      let T=[100,...Array(10).fill(20)];
      frames=[T];
      while(frames.length<=3600/dt && T.every(t=>Math.abs(t)<200)){
        const V=[100];
        for(let i=1;i<10;i++)V[i]=T[i]+r*(T[i-1]-2*T[i]+T[i+1]);
        V[10]=T[10]+2*r*(T[9]-T[10]);
        frames.push(V);T=V;
      }
    }else{
      let u=+get('input').value;
      get('output').value=num(u);
      frames=[u];
      while(frames.length<=20 && Math.abs(f(u))>1e-6 && u>=0 && u<=3){
        u-=f(u)/(1-.2*Math.exp(u));
        frames.push(u);
      }
    }
    render();
  }
  function heatFrame(){
    const t=frames[k],i=+get('input').value;
    const min=Math.min(0,...t),max=Math.max(110,...t);
    const y=v=>234-204*(v-min)/(max-min),x=j=>66+j*60;
    let s=label(12,21,'°C','start')+label(700,260,'м','end');
    for(const v of [...new Set([min,20,70,100,max])]){
      if(v===110)continue;
      s+=line(66,y(v),666,y(v),v===70?red:'#c9d6df','5 5')+label(58,y(v)+6,num(v,0),'end');
    }
    for(let j=0;j<=10;j++){
      if(j%2===0)s+=label(x(j),259,num(j*.03));
      const ratio=Math.min(1,Math.max(0,(t[j]-20)/80));
      const color=ratio<.5?'hsl(211 63% '+(43+95*ratio)+'%)':'hsl(5 72% '+(137-93*ratio)+'%)';
      s+='<rect x="'+(x(j)-27)+'" y="278" width="55" height="28" fill="'+color+'"/>';
    }
    if(k)s+=plot(frames[k-1].map((v,j)=>x(j)+','+y(v)),'#9bafbf');
    s+=plot(t.map((v,j)=>x(j)+','+y(v)),ink)+line(x(i),y(t[i]),x(i),234,ink,'4 4');
    t.forEach((v,j)=>s+=dot(x(j),y(v),j===i?red:ink));
    const first=frames.findIndex((a,j)=>j<=k&&a[10]>=70);
    return [s,'t = '+num(k*dt)+' с · r = '+num(r,3)+(i===10?'':' · T['+i+'] = '+num(t[i])+' °C')+' · Торец '+num(t[10])+' °C',
      (r>.5?'r > ½. На этом шаге по времени знак вклада центрального узла отрицательный. Чередующиеся отклонения растут. '+(k===frames.length-1?'Показ остановлен из-за роста ошибки. ':''):'Светлая линия показывает предыдущий слой. Красный пунктир — порог 70 °C. '+(first>=0?'Впервые на сетке торец достиг порога при t = '+num(first*dt)+' с. ':'Торец ещё холоднее порога. '))+'Выбранное сечение находится в '+num(3*i)+' см от левого края.'];
  }
  function rootFrame(){
    const u=frames[k],D=1-.2*Math.exp(u),v=u-f(u)/D;
    const X=t=>58+205*t,Y=t=>152-112*t;
    let s=line(28,152,698,152)+line(58,12,58,286)+label(700,142,'u')+label(25,27,'f(u)');
    for(let j=0;j<=3;j++)s+=label(X(j),177,j);
    for(const t of [-1,1])s+=label(34,Y(t)+7,t);
    s+='<g clip-path="url(#root-area)">'+plot(Array.from({length:151},(_,j)=>X(j/50)+','+Y(f(j/50))),ink);
    if(u>=0&&u<=3){
      s+=line(X(0),Y(f(u)-D*u),X(3),Y(f(u)+D*(3-u)),red)+line(X(u),152,X(u),Y(f(u)),axis,'4 3')+dot(X(u),Y(f(u)),ink)+dot(X(v),152,red);
    }
    s+='</g>'+label(353,304,'f(u) = u − 0,2 exp(u)       ·       касательная выделена красным');
    return [s,'k = '+k+' · u = '+num(u,7)+' · f(u) = '+f(u).toExponential(3).replace('.',','),
      u<0||u>3?'Итерация вышла за пределы изображённого отрезка. Выберите другую начальную точку. При малом наклоне касательной шаг может стать очень большим.':
      Math.abs(f(u))<=1e-6?'Модуль невязки не превышает 10⁻⁶. Найден '+(u<1?'меньший':'больший')+' корень.':
      'Производная f′(u) = '+num(D,6)+'. Следующая точка u − f(u)/f′(u) ≈ '+num(v,7)+'.'];
  }
  function pause(){clearInterval(timer);timer=null;play.textContent='Пуск';}
  function render(){
    const [svg,stats,note]=heat?heatFrame():rootFrame();
    get('.ex-plot').innerHTML='<svg role="img" aria-label="'+stats+'" viewBox="0 0 720 320" font-size="21"><defs><clipPath id="root-area"><rect x="48" y="8" width="635" height="272"/></clipPath></defs>'+svg+'</svg>';
    get('.ph-stats').textContent=stats;get('.ex-note').textContent=note;
    prev.disabled=!k;finish.disabled=next.disabled=play.disabled=k===frames.length-1;
    if(next.disabled)pause();
  }
  function seek(n){pause();k=n;render();}
  reset.onclick=()=>seek(0);prev.onclick=()=>seek(k-1);next.onclick=()=>seek(k+1);
  finish.onclick=()=>seek(frames.length-1);
  play.onclick=()=>{if(timer)return pause();play.textContent='Пауза';timer=setInterval(()=>{k++;render();},heat?150:1200);};
  get('input').oninput=heat?render:compute;
  if(heat)get('select').onchange=compute;
  compute();
})();