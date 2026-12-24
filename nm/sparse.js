(() => {
  const box=document.getElementById('packing');
  const A=[[1,0,2,0],[3,4,0,0],[0,5,6,7],[8,0,0,9]];
  box.innerHTML=`
    <h3>Как хранится разреженная матрица</h3>
    <div class="ph-tools"><label>Формат <select><option>COO</option><option selected>CSR</option><option>CSC</option></select></label>
    <button type="button">Упаковать</button><button type="button">Распаковать</button></div>
    <div class="sp-view"><div class="sp-matrix"></div><div class="sp-arrays"></div></div>
    <p aria-live="polite"></p>
    <div class="ph-tools"><button type="button">Назад</button><button type="button">Далее</button><button type="button">Пауза</button><button type="button">В конец</button><small></small></div>
    <small>Нумерация с нуля. Бледный ноль — пустая позиция матрицы. Точка обозначает ещё не заполненную ячейку массива.</small>`;
  const get=sel=>box.querySelector(sel);
  const [pack,unpack,prev,next,play,finish]=box.querySelectorAll('button');
  let timer,frames,index,mode,reverse;
  function build(){
    const col=mode==='CSC',coo=mode==='COO';
    const group=col?'столбца':'строки';
    const values=[],indices=[],starts=coo?[]:[0];
    const matrix=A.map(row=>row.map(()=>0));
    frames=[];
    function save(text,i=-1,j=-1,k=-1,g=-1){
      frames.push({text,i,j,k,g,mat:reverse?matrix.map(r=>r.slice()):A,arrays:[values.slice(),indices.slice(),starts.slice()]});
    }
    if(!reverse) save(coo?'Для каждого ненулевого элемента запишем его значение и обе координаты.':'Начало первой группы равно нулю. Обходим матрицу по '+(col?'столбцам.':'строкам.'));
    for(let g=0;g<4;g++){
      for(let t=0;t<4;t++){
        const [i,j]=col?[t,g]:[g,t],v=A[i][j],k=values.length;
        if(!v){
          if(!reverse)save('A['+i+', '+j+'] = 0. Пропускаем эту ячейку. Размер массивов не меняется.',i,j);
          continue;
        }
        values.push(v);indices.push(col?i:j);
        if(coo)starts.push(i);
        if(!reverse)save('A['+i+', '+j+'] = '+v+'. Записываем в позицию '+k+' значение '+v+' и '+(coo?'оба индекса.':col?'номер строки '+i+'.':'номер столбца '+j+'.'),i,j,k,coo?k:g);
      }
      if(!coo){
        starts.push(values.length);
        if(!reverse)save('После обработки '+group+' '+g+' записано '+values.length+' чисел. В начало с индексом '+(g+1)+' записываем '+values.length+'.',-1,-1,-1,g+1);
      }
    }
    if(!reverse){save('Упаковка завершена. Сохранили '+values.length+' ненулевых элементов.'+(coo?'':' Последнее начало равно длине массива значений.'));return;}
    save('Начинаем с нулевой матрицы размера 4 × 4. Восстановим её из трёх массивов.');
    function restore(k,g){
      const i=col?indices[k]:g, j=col?g:indices[k];
      matrix[i][j]+=values[k];
      save('Позиция '+k+'. Прибавляем '+values[k]+' к A['+i+', '+j+'].'+(coo?' Если координаты повторяются, вклады складываются.':''),i,j,k,coo?k:g);
    }
    if(coo)values.forEach((v,k)=>restore(k,starts[k]));
    else for(let g=0;g<starts.length-1;g++){
      save('Для '+group+' '+g+' читаем позиции k в диапазоне '+starts[g]+' ≤ k < '+starts[g+1]+'. Правая граница не входит.',-1,-1,-1,g);
      for(let k=starts[g];k<starts[g+1];k++)restore(k,g);
    }
    save('Распаковка завершена. Все 16 элементов совпадают с исходной матрицей.');
  }
  function stop(){clearInterval(timer);timer=null;play.textContent='Продолжить';}
  function render(motion=false){
    const f=frames[index],coo=mode==='COO',col=mode==='CSC';
    const cell=(value,active=false,cls='')=>'<span class="'+cls+(active?' marked':'')+'">'+(value??'·')+'</span>';
    let grid=cell('A',false,'axis');
    for(let j=0;j<4;j++)grid+=cell(j,false,'axis');
    f.mat.forEach((r,i)=>{
      grid+=cell(i,false,'axis');
      r.forEach((v,j)=>grid+=cell(v,f.i===i&&f.j===j,v?'':'zero'));
    });
    get('.sp-matrix').innerHTML=grid;
    const labels=['Значения',col?'Строки':'Столбцы',coo?'Строки':col?'Начала столбцов':'Начала строк'];
    get('.sp-arrays').innerHTML=f.arrays.map((a,r)=>{
      const count=r===2&&!coo?5:9;
      let html='<div>'+labels[r]+'</div><div class="sp-line">';
      for(let t=0;t<count;t++)html+=cell(t,false,'axis');
      html+='</div><div class="sp-line">';
      for(let t=0;t<count;t++)html+=cell(a[t],r===2?f.g===t:f.k===t);
      return html+'</div>';
    }).join('');
    get('p').textContent=f.text;
    get('small').textContent='Шаг '+(index+1)+' из '+frames.length;
    prev.disabled=!index;
    next.disabled=finish.disabled=play.disabled=index===frames.length-1;
    if(next.disabled)stop();
    play.textContent=next.disabled?'Готово':timer?'Пауза':'Продолжить';
    if(motion && f.k>=0 && !matchMedia('(prefers-reduced-motion: reduce)').matches){
      const a=get('.sp-matrix .marked'),b=get('.sp-arrays .marked');
      const [from,to]=reverse?[b,a]:[a,b];
      const rect=from.getBoundingClientRect(),end=to.getBoundingClientRect();
      to.animate([{transform:'translate('+(rect.x-end.x)+'px,'+(rect.y-end.y)+'px)',background:'#143551',color:'white'}, {transform:'translate(0,0)'}],{duration:480,easing:'ease-in-out'});
    }
  }
  function advance(){index++;render(true);}
  function start(){timer=setInterval(advance,1050);play.textContent='Пауза';}
  function init(back,auto=true){
    stop();mode=get('select').value;reverse=back;index=0;
    pack.setAttribute('aria-pressed',String(!back));unpack.setAttribute('aria-pressed',String(back));
    build();render();if(auto)start();
  }
  get('select').onchange=()=>init(reverse,false);
  pack.onclick=()=>init(false);
  unpack.onclick=()=>init(true);
  play.onclick=()=>timer?stop():start();
  next.onclick=()=>{stop();advance();};
  prev.onclick=()=>{stop();index--;render();};
  finish.onclick=()=>{stop();index=frames.length-1;render();};
  init(false,false);
})();