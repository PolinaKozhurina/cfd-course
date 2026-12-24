(() => {
  const box=document.getElementById('probe');
  const slug=document.body.dataset.lecture||location.pathname.split('/').pop().split('.')[0];
  const settings={
    w02:['Сколько членов достаточно?','Степень',0,8,1,3,'Сравните частичную сумму ряда с точным значением. Допуск равен 0,01 мВт.'],
    w04:['Как расположить 11 узлов?','Сетка',0,1,1,0,'Сравните интерполяцию на равномерной сетке и в узлах Чебышёва. Обратите внимание на края диапазона.'],
    w05:['Как влияет смещение нуля?','Смещение, Н',0,.2,.01,.1,'Сравните две прямые на одних данных. Первая допускает ненулевое смещение, вторая проходит через начало координат.'],
    w06:['Насколько важен средний кадр?','Ошибка, мм',-1,1,.05,0,'Измените только координату среднего кадра. Сравните результат с показанием акселерометра 2,15 м/с².'],
    w07:['Сколько энергии в импульсе?','Пик, Вт',1,6,.25,4,'Через одни и те же отсчёты проведены ломаная и парабола. Работа равна площади под соответствующей кривой.'],
    w12:['Как шаг влияет на быстрый датчик?','Число шагов',1,40,1,1,'Меняйте число шагов на интервале 0,1 с при τ = 0,01 с. Точное решение положительно и убывает.'],
    w13:['Согласуются ли каналы калориметра?','Перепад, мК',7,14,.1,10,'Мощность задана тремя отсчётами. Сравните обе оценки энергии импульса с теплотой нагрева воды при погрешности ±1 мК.']
  };
  const [title,label,min,max,step,value,help]=settings[slug];
  box.innerHTML='<h3>'+title+'</h3><p>'+help+'</p><div class="ph-tools"><label>'+label+' '+(slug==='w04'?'<select><option value="0">Равномерная</option><option value="1">Узлы Чебышёва</option></select>':'<input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"><output></output>')+'</label><button type="button">Сначала</button></div><div class="ex-plot"></div><div class="ph-stats" aria-live="polite"></div>';
  const input=box.querySelector('input,select');
  const fmt=(v,k=4)=>Number(v.toFixed(k)).toLocaleString('ru-RU',{maximumFractionDigits:k});
  const colors=['#173b5b','#a34527','#067363'];
  const sample=(a,b,n,fn)=>Array.from({length:n+1},(_,i)=>{const t=a+(b-a)*i/n;return [t,fn(t,i)];});
  function render(){
    const v=+input.value;
    if(input.tagName==='INPUT')box.querySelector('output').value=fmt(v);
    let series,points=[],result,xlabel,ylabel;
    if(slug==='w02'){
      function power(x){
        let s=1,u=1;
        for(let i=1;i<=v;i++){u*=-x/i;s+=u;}
        return 100*s;
      }
      series=[['Экспонента',sample(0,.5,80,x=>100*Math.exp(-x))],['Многочлен',sample(0,.5,80,power)]];
      const err=Math.abs(power(.5)-100*Math.exp(-.5));
      result='I ≈ '+fmt(power(.5),6)+' мВт. Ошибка '+fmt(err,7)+' мВт. '+(err<=.01?'Допуск выполнен.':'Нужна более высокая степень.');
      xlabel='μd';ylabel='мВт';
    }else if(slug==='w04'){
      const f=x=>1/(1+25*x*x);
      points=Array.from({length:11},(_,i)=>{const x=v?Math.cos((2*i+1)*Math.PI/22):i/5-1;return [x,f(x)];});
      const poly=x=>points.reduce((s,[u,y],i)=>s+points.reduce((p,[t],j)=>i===j?p:p*(x-t)/(u-t),y),0);
      const curve=sample(-1,1,400,poly);
      series=[['Отклик',sample(-1,1,400,f)],['Интерполяция',curve]];
      result='Максимум |P − f| на демонстрационной сетке с шагом 0,005 равен '+fmt(Math.max(...curve.map(([x,y])=>Math.abs(y-f(x)))))+'. Обе сетки содержат 11 узлов.';
      xlabel='x';ylabel='f';
    }else if(slug==='w05'){
      points=[0,10,20].map(x=>[x,.1*x+v]);
      const k=100+60*v;
      series=[['Со смещением',sample(0,20,2,x=>.1*x+v)],['Через ноль',sample(0,20,2,x=>k*x/1000)]];
      result='Жёсткость со смещением 100 Н/м. При b = 0 получаем '+fmt(k)+' Н/м. Ошибка наклона '+fmt(k-100)+' Н/м.';
      xlabel='мм';ylabel='Н';
    }else if(slug==='w06'){
      points=[[0,0],[.1,10+v],[.2,40]];
      series=[['Без ошибки',sample(0,.2,2,x=>1000*x*x)],['По кадрам',points]];
      result='v = 0,2 м/с. Ускорение '+fmt(2-.2*v)+' м/с². Изменение средней координаты входит во вторую разность с коэффициентом −2.';
      xlabel='с';ylabel='мм';
    }else if(slug==='w12'){
      const r=10/v;
      series=[['Точное',sample(0,.1,120,t=>10*Math.exp(-100*t))],['Явный Эйлер',sample(0,.1,v,(_,i)=>10*(1-r)**i)],['Неявный Эйлер',sample(0,.1,v,(_,i)=>10/(1+r)**i)]];
      result='h/τ = '+fmt(r)+'. Через 0,1 с превышение в К равно '+series.map(([name,data])=>fmt(data.at(-1)[1],6)).join(' / ')+' в порядке легенды. '+(r>=2?'Явная схема не затухает.':r>1?'Явная схема меняет знак.':'Обе схемы устойчивы.');
      xlabel='с';ylabel='К';
    }else{
      const peak=slug==='w07'?v:4;
      points=[[0,0],[1,peak],[2,0]];
      series=[['Трапеции',points],['Симпсон',sample(0,2,100,x=>peak*x*(2-x))]];
      result='Трапеции дают '+fmt(peak)+' Дж, Симпсон — '+fmt(4*peak/3)+' Дж. '+(slug==='w07'?'Допустимый диапазон от 3,8 до 4,2 Дж.':'По температуре от '+fmt(.42*(v-1))+' до '+fmt(.42*(v+1))+' Дж.');
      xlabel='с';ylabel='Вт';
    }
    const coords=series.flatMap(a=>a[1]);
    const xs=coords.map(a=>a[0]),ys=coords.map(a=>a[1]);
    const left=Math.min(...xs),right=Math.max(...xs),low=Math.min(0,...ys),high=Math.max(...ys);
    const X=x=>85+570*(x-left)/(right-left),Y=y=>248-203*(y-low)/(high-low);
    let svg='<svg viewBox="0 0 740 305" font-size="20" role="img" aria-label="'+title+'">';
    for(let i=0;i<5;i++){
      const y=low+i*(high-low)/4,x=left+i*(right-left)/4;
      svg+='<path d="M85 '+Y(y)+'H655" stroke="#bacad5"/><text text-anchor="end" x="76" y="'+(Y(y)+5)+'">'+fmt(y,2)+'</text><text x="'+X(x)+'" y="278" text-anchor="middle">'+fmt(x,3)+'</text>';
    }
    svg+='<text x="678" y="278">'+xlabel+'</text><text x="23" y="22">'+ylabel+'</text>';
    series.forEach(([name,data],i)=>{
      svg+='<polyline stroke="'+colors[i]+'" stroke-width="3" '+(i===1?'stroke-dasharray="8 4"':'')+' fill="none" points="'+data.map(([x,y])=>X(x)+','+Y(y)).join(' ')+'"/><text fill="'+colors[i]+'" x="'+(90+205*i)+'" y="22">'+name+'</text>';
    });
    points.forEach(([x,y])=>svg+='<circle cx="'+X(x)+'" cy="'+Y(y)+'" r="5" fill="#163751"/>');
    box.querySelector('.ex-plot').innerHTML=svg+'</svg>';
    box.querySelector('.ph-stats').textContent=result;
  }
  input.oninput=render;box.querySelector('button').onclick=()=>{input.value=value;render();};render();
})();