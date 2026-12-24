// A frame records the state after one flowchart block. All examples use fixed inputs.
(() => {
  const num = x => x == null ? '·' : x === 0 ? '0' : x.toLocaleString('ru-RU', {maximumSignificantDigits: 8});
  const row = (name, values, active = -1) => '<div class="cells"><b>'+name+'</b>'+
    values.map((v,i)=>'<span class="'+(active===i?'focus-cell':'')+'">'+num(v)+'</span>').join('')+'</div>';
  const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;');
  function run(algorithm) {
    const frames = [];
    let view = ()=>'';
    function step(block, code, message = '', key = false) {
      frames.push({block,code,message,html:view(),key});
    }
    function test(block, code, condition) {
      step(block,code,condition?'Да.':'Нет.');
      return condition;
    }
    step(0,'','Начало вычислений. Нажмите «Далее», чтобы увидеть исходные данные. Кнопка «К расчёту» пропускает промежуточные шаги.');
    const [out,result] = algorithm(step,test,render=>{view=render;});
    step(out,'',result,true);
    step(out+1,'',result);
    return frames;
  }

  function lu(step,test,show) {
    const A = [[],[0,2,1,1],[0,4,3,3],[0,8,7,9]];
    const U = A.map(r=>r.slice()), L = A.map((r,i)=>r.map((_,j)=>Number(i===j)));
    const p = [0,1,2,3], n=3;
    let k=1,i,j,q,hot='';
    function matrix(name,M) {
      return '<div><b>'+name+'</b>'+M.map((r,a)=>a?row('',r.slice(1).map(v=>Math.abs(v-2/3)<1e-12?'2/3':Math.abs(v+2/3)<1e-12?'−2/3':v),hot[0]===name && a===i ? +hot[1]-1:-1):'').join('')+'</div>';
    }
    show(()=>matrix('A',A));
    step(1,'','Матрица примера B. Индексы от 1 до 3. Выбираем главный элемент по столбцу.');
    show(()=>'<div class="pair">'+matrix('L',L)+matrix('U',U)+'</div>'+row('p',p.slice(1))+
      'k = '+k+(i?' · i = '+i:'')+(j!=null?' · j = '+j:'')+(q!=null?' · q = '+num(q):''));
    step(2,'U = A; k = 1;\nfor (int t=1; t<=n; ++t) {\n  p[t]=t;\n  for (int j=1; j<=n; ++j) L[t][j]=(t==j);\n}','На диагонали L ставим единицы, остальные элементы равны нулю. Пока строки идут в исходном порядке.');
    while(test(3,'k <= n',k<=n)) {
      let r=k;
      for(let t=k+1;t<=n;t++) if(Math.abs(U[t][k])>Math.abs(U[r][k])) r=t;
      step(4,'r = k;\nfor (int t=k+1; t<=n; ++t)\n  if (abs(U[t][k]) > abs(U[r][k])) r=t;', 'Начинаем с r = k. Максимальный модуль в строке '+r+'. Опорный элемент равен '+num(U[r][k])+'.');
      if(test(5,'U[r][k] == 0',U[r][k]===0)) return [6,'Матрица вырождена.'];
      [U[r],U[k]]=[U[k],U[r]];
      step(8,'swap(U[r], U[k]);',r===k?'Строка уже на месте.':'Меняем строки '+r+' и '+k+'.');
      [p[r],p[k]]=[p[k],p[r]];
      for(let a=1;a<k;a++) [L[r][a],L[k][a]]=[L[k][a],L[r][a]];
      step(9,'swap(p[r], p[k]);\nfor (int t=1; t<k; ++t) swap(L[r][t], L[k][t]);',k===1?'В L ещё нет множителей.':'Переносим вместе со строками только прежние множители.');
      i=k+1; step(10,'i = k+1;','Начинаем под диагональю.');
      while(test(11,'i <= n',i<=n)) {
        q=U[i][k]/U[k][k];
        hot='U'+k;
        step(12,'q = U[i][k] / U[k][k];',num(U[i][k])+' / '+num(U[k][k])+' = '+num(q),true);
        L[i][k]=q; hot='L'+k;
        step(13,'L[i][k] = q;','Сохраняем множитель до изменения строки U.');
        j=k; hot=''; step(14,'j = k;','Слева уже стоят нули.');
        while(test(15,'j <= n',j<=n)) {
          const old=U[i][j];
          U[i][j]-=q*U[k][j]; hot='U'+j;
          const msg='U['+i+','+j+'] = '+num(old)+' − ('+num(q)+') · ('+num(U[k][j])+') = '+num(U[i][j]);
          j++; step(16,'U[i][j] -= q * U[k][j]; ++j;',msg);
          hot='';
        }
        i++; q=null; j=null; step(17,'++i;','Переходим к следующей строке.');
      }
      k++; i=null; step(18,'++k;','Столбец обработан.',true);
    }
    const product=U.map((r,a)=>r.map((_,b)=>L[a].reduce((sum,v,t)=>t?sum+v*U[t][b]:sum,0)));
    const matrices=()=>'<div class="pair">'+matrix('L',L)+matrix('U',U)+'</div>';
    show(()=>matrices()+'<div class="pair">'+matrix('PA',p.map(t=>A[t]))+matrix('LU',product)+'</div>');
    return [19,'Проверка PA = LU. Строки исходной матрицы берём в порядке '+p.slice(1).join(', ')+'.'];
  }

  const terms=[2**24,1,1,1,1];
  function sums(step,test,show) {
    const n=terms.length, s=[0,0], i=[0,n-1];
    let detail=['',''];
    show(()=>row('x',terms));
    step(1,'','Два прохода по одному массиву float. A = '+num(terms[0])+'.');
    show(()=>s.map((v,a)=>'<div><b>'+(a?'Обратный':'Прямой')+' · i = '+i[a]+'</b>'+row('s',[v])+detail[a]+'</div>').join('<hr>'));
    step(2,'float s = 0;','Обе суммы начинаются с нуля.');
    step(3,'d == 1','Да для прямого прохода, нет для обратного.');
    step(4,'i = 0;','Прямой проход начинается слева.');
    step(5,'i = n-1;','Обратный проход начинается справа.');
    while(test(6,'0 <= i && i < n',i[0]<n)) {
      detail=s.map((v,a)=>{
        const x=terms[i[a]],exact=v+x;
        s[a]=Math.fround(exact);
        return num(v)+' + '+num(x)+' = '+num(exact)+(exact===s[a]?' · точно':' · потеряна единица');
      });
      step(7,'s = s + x[i];',i[0]===4?'Четыре единицы уже собраны вместе. A + 4 представимо точно.':'В строке s показано сохранённое число. Сразу над A шаг сетки равен 2. Середина A + 1 округляется к A по правилу чётной мантиссы.',true);
      i[0]++; i[1]--; detail=['',''];
      step(8,'i += d;','Шаг d равен 1 или −1 соответственно.');
    }
    return [9,'Разность сумм равна '+(s[1]-s[0])+'. В прямом порядке потеряны все четыре единицы.'];
  }

  function kahan(step,test,show) {
    const x=terms,n=x.length;
    let s=0,c=0,i=0,t,y;
    show(()=>row('x',x,i));
    step(1,'','Те же пять слагаемых в прямом порядке. Все операции округляем до float.');
    show(()=>row('x',x,i)+row('s',[s])+row('c',[c])+'y = '+num(y)+' · t = '+num(t));
    step(2,'float s=0, c=0; int i=0;','Сумма и поправка равны нулю.');
    while(test(3,'i < n',i<n)) {
      y=Math.fround(x[i]-c); step(4,'y = x[i] - c;',num(x[i])+' − ('+num(c)+') = '+num(y));
      t=Math.fround(s+y); step(5,'t = s + y;','После округления получаем '+num(t)+'.');
      c=Math.fround(Math.fround(t-s)-y);
      step(6,'c = (t - s) - y;',c?'Фактическое приращение отличается от y. При следующем сложении вычтем c.':'Приращение совпало с y.',true);
      s=t; i++; step(7,'s = t; ++i;','Сохраняем округлённую сумму.');
    }
    return [8,'Сумма с компенсацией равна '+num(s)+'.'];
  }

  const x=[0,1,3], y=[1,2,10];
  function differences(step,test,show) {
    const d=y.slice(),n=2; let k=1,i;
    show(()=>row('x',x)+row('y',y));
    step(1,'','Три узла задают многочлен степени не выше двух.');
    show(()=>row('x',x)+row('d',d,i)+'Порядок k = '+k+' · i = '+num(i));
    step(2,'d = y; k = 1;','Разности нулевого порядка равны значениям функции.');
    while(test(3,'k <= n',k<=n)) {
      i=n; step(4,'i = n;','Идём справа налево, чтобы d[i−1] ещё содержало прежнее значение.');
      while(test(5,'i >= k',i>=k)) {
        const a=d[i],b=d[i-1],h=x[i]-x[i-k];
        d[i]=(a-b)/h;
        step(6,'d[i] = (d[i]-d[i-1]) / (x[i]-x[i-k]);','('+a+' − '+b+') / '+h+' = '+d[i],true);
        i--; step(7,'--i;','Сдвигаемся на одну позицию влево.');
      }
      k++; step(8,'++k;','Следующий порядок разностей.');
    }
    return [9,'Коэффициенты Ньютона равны '+d.join(', ')+'.'];
  }
  function polynomial(step,test,show) {
    const d=[1,1,1],z=2;
    let k=2,s=d[k];
    show(()=>row('x',x)+row('d',d,k)+row('s',[s])+'z = 2 · k = '+k);
    step(1,'','Берём коэффициенты из предыдущей схемы и ищем P(2).');
    step(2,'k = n; s = d[n];','Начинаем со старшего коэффициента.');
    while(test(3,'k > 0',k>0)) {
      k--; step(4,'--k;','Берём следующий коэффициент справа налево.');
      const old=s;
      s=d[k]+(z-x[k])*s;
      step(5,'s = d[k] + (z-x[k])*s;',d[k]+' + (2 − '+x[k]+') · '+old+' = '+s,true);
    }
    return [6,'P(2) = '+s+'.'];
  }

  function rod(T) {
    return '<div class="thermal">'+T.map(t=>'<span style="border-color:hsl(4 65% '+(92-.5*t)+'%)">'+num(t)+'</span>').join('')+'</div>';
  }
  function heat(step,test,show) {
    let T=[20,20,20],V=[],M=2,n=0,i;
    const h=.30/2,B=100,a=.000012;
    let tau=3600/M,r=a*tau/(h*h);
    show(()=>rod(T)+'T, °C · t = '+n*tau+' с'+row('V',V,i)+'M = '+M+' · τ = '+tau+' с · r = '+num(r));
    step(1,'','Для наглядности делим стержень длиной 0,30 м на два участка. B = 100 °C, a = 0,000012 м²/с. Справа тепло не уходит.');
    step(2,'h = L/N; tau = 3600.0/M; r = a*tau/(h*h);','Шаг по длине равен 0,15 м.');
    while(test(3,'r > 0.5',r>.5)){
      M*=2; tau=3600/M; r=a*tau/(h*h);
      step(4,'M *= 2; tau = 3600.0/M; r = a*tau/(h*h);','Уменьшаем шаг времени вдвое для устойчивости.');
    }
    T[0]=B; step(5,'T[0] = B; n = 0;','Нагреваем левый торец.');
    while(test(6,'n < M',n<M)) {
      V=[B]; i=1; step(7,'V[0] = B; i = 1;','Начинаем новый слой с левого торца.');
      while(test(8,'i < N',i<2)) {
        V[i]=T[i]+r*(T[i-1]-2*T[i]+T[i+1]);
        step(9,'V[i] = T[i] + r*(T[i-1]-2*T[i]+T[i+1]);','Для середины берём обе соседние температуры из T.');
        i++; step(10,'++i;','Переходим к следующему узлу.');
      }
      V[2]=T[2]+2*r*(T[1]-T[2]);
      step(11,'V[N] = T[N]+2*r*(T[N-1]-T[N]);','У торца половина объёма внутренней ячейки, поэтому множитель равен 2r.');
      T=V.slice(); n++; step(12,'T = V; ++n;','Теперь весь слой рассчитан.',true);
    }
    return [13,'Через час на правом торце '+num(T[2])+' °C.'];
  }
  function sweep(step,test,show) {
    const a=[0,0,-1],b=[0,2,2],c=[0,-1,0],d=[0,20,80],p=[0],q=[0],u=[0,null,null];
    let i=1,D;
    show(()=>'2x₁ − x₂ = 20,　−x₁ + 2x₂ = 80'+row('p',p,i)+row('q',q,i)+row('x',u.slice(1),i-1)+'i = '+i+' · D = '+num(D));
    step(1,'','Два внутренних узла. Внешние температуры равны 20 и 80 °C.');
    step(2,'p[0] = q[0] = 0; i = 1;','Слева неизвестных нет.');
    while(test(3,'i <= n',i<=2)) {
      D=b[i]+a[i]*p[i-1]; step(4,'D = b[i]+a[i]*p[i-1];','После исключения предыдущего узла коэффициент равен '+num(D)+'.');
      if(test(5,'D == 0',D===0))return [6,'Деление на ноль.'];
      p[i]=-c[i]/D; q[i]=(d[i]-a[i]*q[i-1])/D;
      step(8,'p[i] = -c[i]/D; q[i] = (d[i]-a[i]*q[i-1])/D;',i===1?'x₁ = 0,5x₂ + 10.':'Последнее уравнение содержит только x₂.',true);
      i++; step(9,'++i;','Следующая строка.');
    }
    u[2]=q[2];i=1;step(10,'x[n] = q[n]; i = n-1;','Начинаем обратный ход.');
    while(test(11,'i >= 1',i>=1)) {
      u[i]=p[i]*u[i+1]+q[i];i--;step(12,'x[i] = p[i]*x[i+1]+q[i]; --i;','x₁ = 0,5 · 60 + 10 = 40.',true);
    }
    return [13,'Температуры внутренних узлов равны '+u[1]+' и '+u[2]+' °C.'];
  }
  function iterate(seidel) {
    return (step,test,show)=>{
      const T=[20,20,20,80],S=T.slice();
      const residual=()=>Math.max(...[1,2].map(i=>Math.abs(T[i-1]-2*T[i]+T[i+1])));
      let i,k=0,R=residual(),d;
      show(()=>rod(T)+'T, °C'+(seidel?' · ω = 1':row('S',S,i))+'<br>k = '+k+' · R = '+num(R)+' К · i = '+num(i));
      step(1,'','Два внутренних узла. Допуск 0,001 К, предел 100 проходов.');
      const check='R = 0;\nfor (int j=1; j<n; ++j)\n  R = max(R, abs(T[j-1]-2*T[j]+T[j+1]));';
      step(2,'k = 0; '+check,'Ищем наибольшую невязку по двум узлам.');
      while(test(3,'R > eps && k < K',R>.001 && k<100)){
        i=1; step(4,'i = 1;','Левую границу пропускаем.');
        while(test(5,'i < n',i<3)) {
          const mean=(T[i-1]+T[i+1])/2;
          const msg='('+num(T[i-1])+' + '+num(T[i+1])+') / 2 = '+num(mean);
          if(seidel) {
            d=mean-T[i]; step(6,'d = (T[i-1]+T[i+1])/2 - T[i];',msg+'. Поправка d = '+num(d)+'.');
            T[i]+=d; step(7,'T[i] += omega*d;','Записываем сразу в T. Следующий узел использует новое значение.');
          } else {
            S[i]=mean; step(6,'S[i] = (T[i-1]+T[i+1])/2;',msg+'. Пока T не меняется.');
          }
          i++;step(seidel?8:7,'++i;','Следующий узел.');
        }
        if(!seidel){
          T[1]=S[1];T[2]=S[2];step(8,'for (int j=1; j<n; ++j) T[j]=S[j];','Обновляем оба узла вместе.');
        }
        R=residual();k++;step(9,check+'\n++k;','Проход завершён. Сравним невязку с 0,001 К.',true);
      }
      return [10,(R<=.001?'Допуск достигнут.':'Достигнут предел итераций.')+' Число проходов равно '+k+'.'];
    };
  }
  function root(step,test,show) {
    let u=0,k=0,w=.2,r=u-w,D,point=u;
    show(()=>{
      const X=t=>30+1100*t,Y=v=>60-370*v;
      const path=Array.from({length:35},(_,i)=>X(i/100)+','+Y(i/100-.2*Math.exp(i/100))).join(' ');
      return '<svg viewBox="0 0 430 165" aria-label="График функции и касательная"><path stroke="#8195aa" d="M10 60H416M30 10V150"/><text x="414" y="80">u</text><text x="4" y="18">f</text><polyline fill="none" stroke="#132f49" stroke-width="3" points="'+path+'"/>'+
        (D==null?'':'<line stroke="#507eab" stroke-width="2" stroke-dasharray="6 3" x1="30" y1="'+Y(r-D*point)+'" x2="'+X(.34)+'" y2="'+Y(r+D*(.34-point))+'"/>')+
        '<circle fill="#173955" cx="'+X(point)+'" cy="'+Y(r)+'" r="6"/></svg>k = '+k+' · u = '+num(u)+' · r = '+num(r)+'<br>w = '+num(w)+' · D = '+num(D);
    });
    step(1,'','Ищем малый корень u − 0,2 exp(u) = 0. Допуск 0,000001, предел 20 шагов.');
    step(2,'k = 0; w = lambda*exp(u); r = u-w;','Точка показывает текущее значение функции.');
    while(test(3,'abs(r) > eps && k < K',Math.abs(r)>1e-6&&k<20)){
      D=1-w; step(4,'D = 1-w;','Пунктиром показана касательная. Её наклон равен D.');
      if(test(5,'D == 0',D===0))return [6,'Производная равна нулю.'];
      u-=r/D;
      step(8,'u = u-r/D;','Пересечение касательной с осью u даёт новое u = '+num(u)+'. На графике пока прежняя точка.');
      point=u;w=.2*Math.exp(u);r=u-w;k++;D=null;
      step(9,'w = lambda*exp(u); r = u-w; ++k;','Переносим точку на график и проверяем невязку.',true);
    }
    return [10,'u ≈ '+num(u)+'. Модуль невязки равен '+num(Math.abs(r))+'.'];
  }

  function photons(step,test,show) {
    const {d,mu,history,total,before,scene}=document.getElementById('photons').snapshot();
    let m=0,i=1,visible=0,current=null;
    const picture=()=>{
      const tracks=history.slice(0,visible).map((t,j)=>{
        const y=65+t.slot*10,x=t.passed?541:202+288*t.length;
        const color=t.passed?'#00685d':'#96451c';
        return '<g stroke="'+color+'" stroke-width="3" opacity="'+(j===visible-1?1:.38)+'"><path d="M109 '+y+'H'+x+'"/><circle cx="'+x+'" cy="'+y+'" r="4" fill="white"/></g>';
      }).join('');
      return scene.replace('<!--tracks-->',tracks)+'<div class="ph-stats"><span>i = '+i+'</span><span>N = '+total+'</span><b>m = '+m+'</b></div>'+
        'd = '+num(d)+' см · μ = '+num(mu)+' см⁻¹'+
        (current?'<br>U = '+num(current.u)+' · ℓ ≈ '+num(current.length)+' см':'');
    };
    show(picture);
    step(1,'',before?'Воспроизводим последние 12 частиц вашей серии. Толщина и случайные числа сохранены.':'Берём частицы из опыта выше. Если запусков ещё нет, показываем первые пять частиц.');
    step(2,'m = 0; i = 1;','В начале серии счётчик равен нулю.');
    if(before){
      m=before.m;i=before.n+1;
      step(3,'i <= N','После '+before.n+' испытаний прошли '+m+' частиц. Разберём оставшиеся по одной.');
    }
    for(const t of history){
      step(3,'i <= N',i+' ≤ '+total+'. Берём U['+i+'] = '+num(t.u)+'.');
      current=t;visible++;
      step(4,'l = -log(U[i]) / mu;','Свободный пробег ℓ = −ln('+num(t.u)+') / '+num(mu)+' ≈ '+num(t.length)+' см.',true);
      step(5,'l >= d',t.passed?'Да. Без столкновения частица достигла детектора.':'Нет. Первое столкновение внутри пластины. Пропускаем увеличение m.');
      if(t.passed){
        m++;step(6,'++m;','Детектор зарегистрировал частицу. Счётчик вырос с '+(m-1)+' до '+m+'.');
      }
      i++;current=null;
      step(7,'++i;','Обработано '+(i-1)+' из '+total+'. Текущая доля прохождений '+num(m/(i-1))+'.');
    }
    step(3,'i <= N',i+' > '+total+'. Все частицы учтены.');
    return [8,'Прошли '+m+' из '+total+'. Доля m/N = '+num(m/total)+'.'];
  }

  const examples={
    w01:{1:heat},w01b:{5:sums,7:kahan},w03:{3:differences,4:polynomial},
    w08:{4:photons},w09:{3:lu},w10:{2:sweep,3:iterate(false),4:iterate(true)},w11:{3:root}
  };
  function openPlayer(source,algorithm) {
    const frames=run(algorithm);
    const dialog=document.createElement('dialog');
    dialog.className=algorithm===photons?'step-player photon-player':'step-player';
    dialog.setAttribute('aria-label',source.getAttribute('aria-label').replace(/^Увеличить рисунок\. /,''));
    dialog.innerHTML='<header><b></b><button type="button">Закрыть</button></header>'+
      '<div class="stage"><div class="map"></div><div class="state" aria-live="polite"></div></div>'+
      '<footer><label>Шаг <output></output><input type="range" min="0"></label>'+
      ['В начало','Назад','Далее','К расчёту','Пуск'].map(t=>'<button type="button">'+t+'</button>').join('')+'</footer>';
    const get=s=>dialog.querySelector(s);
    get('b').textContent=source.getAttribute('aria-label').replace(/^Увеличить рисунок\. /,'');
    const chart=source.cloneNode(true),map=get('.map');
    chart.removeAttribute('tabindex');
    chart.setAttribute('role','img');
    map.append(chart);
    const blocks=[...chart.querySelectorAll('rect,path')].filter(el=>el.getAttribute('stroke-width')==='2'&&el.getAttribute('fill')!=='none');
    const [close,reset,prev,next,jump,play]=dialog.querySelectorAll('button');
    const range=get('input'),end=frames.length-1;
    range.max=end;
    let pos=0,timer;
    function pause() {
      clearInterval(timer);timer=null;play.textContent='Пуск';
    }
    function render(n) {
      pos=Math.min(end,Math.max(0,n));
      const f=frames[pos];
      if(pos===end)pause();
      range.value=pos;
      get('output').textContent=(pos+1)+' / '+frames.length;
      prev.disabled=reset.disabled=!pos;
      next.disabled=jump.disabled=pos===end;
      blocks.forEach((b,i)=>b.classList.toggle('current',i===f.block));
      const target=blocks[f.block].getBoundingClientRect(),box=map.getBoundingClientRect();
      map.scrollTop+=target.top-box.top+(target.height-box.height)/2;
      map.scrollLeft+=target.left-box.left+(target.width-box.width)/2;
      const state=get('.state');
      state.innerHTML=(f.code?'<small>Фрагмент C++ · расчёт в браузере на JavaScript</small><pre>'+escape(f.code)+'</pre>':'')+
        '<p>'+escape(f.message)+'</p>'+f.html;
      if(algorithm===photons && f.block===4 && !matchMedia('(prefers-reduced-motion: reduce)').matches){
        state.querySelector('svg > g:last-child > g:last-child path')?.animate([{strokeDasharray:'450',strokeDashoffset:450},{strokeDasharray:'450',strokeDashoffset:0}],{duration:540});
      }
      state.scrollTop=0;
    }
    function seek(n){pause();render(n);}
    close.onclick=()=>dialog.close();
    reset.onclick=()=>seek(0);
    prev.onclick=()=>seek(pos-1);
    next.onclick=()=>seek(pos+1);
    jump.onclick=()=>{const n=frames.findIndex((f,i)=>i>pos&&f.key);seek(n<0?end:n);};
    range.oninput=()=>seek(+range.value);
    play.onclick=()=>{
      if(timer)return pause();
      if(pos===end)render(0);
      play.textContent='Пауза';
      timer=setInterval(()=>render(pos+1),1700);
    };
    dialog.onkeydown=e=>{
      e.stopPropagation();
      if(e.target!==range&&['ArrowRight','ArrowLeft'].includes(e.key)) seek(pos+(e.key==='ArrowRight'?1:-1));
    };
    const observer=new ResizeObserver(()=>render(pos));
    dialog.onclose=()=>{observer.disconnect();pause();dialog.remove();};
    document.body.append(dialog);
    dialog.showModal();
    render(algorithm===photons?1:0);
    observer.observe(map);
    next.focus({preventScroll:true});
  }
  const slug=document.body.dataset.lecture || location.pathname.split('/').pop().split('.')[0];
  for(const [id,algorithm] of Object.entries(examples[slug]||{})){
    const diagram=document.getElementById('flow-'+id);
    const button=document.createElement('button');
    button.type='button';
    button.className='trace-open';
    button.textContent='Пройти по блок-схеме';
    button.onclick=()=>openPlayer(diagram.querySelector('svg.chart'),algorithm);
    diagram.querySelector('summary').after(button);
    if(algorithm===photons){
      const another=button.cloneNode(true);
      another.onclick=button.onclick;
      another.textContent='Разобрать серию по блокам';
      document.querySelector('#photons button').parentNode.append(another);
    }
  }
  const comparison=document.getElementById('sum-compare');
  if(comparison) {
    const frames=run(sums).filter(f=>f.block===7);
    const widget=document.createElement('div');
    widget.className='sum-controls';
    widget.innerHTML='<button type="button">Назад</button> <button type="button">Далее</button><div aria-live="polite"></div>';
    comparison.append(widget);
    const [prev,next]=widget.querySelectorAll('button');
    let index=0;
    function draw(){
      comparison.querySelectorAll('tbody tr').forEach((el,i)=>el.classList.toggle('focus-cell',i===index));
      widget.lastElementChild.innerHTML=frames[index].html;
      prev.disabled=!index;
      next.textContent=index===4?'Сначала':'Далее';
    }
    prev.onclick=()=>{index--;draw();};
    next.onclick=()=>{index=(index+1)%5;draw();};
    draw();
  }
})();
