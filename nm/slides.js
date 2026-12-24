(() => {
  const article=document.querySelector('article');
  const panels=[...article.querySelectorAll('.panel')];
  const get=id=>document.getElementById(id);
  const topics=get('topics'), demos=get('demos');
  const units=[];
  let pages=[],current=0;
  const demoNames={photons:'Прохождение частиц',packing:'Упаковка матрицы','rod-demo':'Нагрев стержня','root-demo':'Касательная Ньютона','sum-compare':'Два порядка сложения'};
  const anchor=location.hash.slice(1);
  function open(index,update=true){
    current=Math.max(0,Math.min(pages.length-1,index));
    const page=pages[current];
    panels.forEach((p,i)=>{p.hidden=i!==page.topic;p.classList.toggle('active',!p.hidden);});
    pages.forEach((p,i)=>{p.el.hidden=i!==current;p.el.classList.toggle('showing',!p.el.hidden);});
    const group=pages.filter(p=>p.topic===page.topic),part=group.indexOf(page)+1;
    get('position').textContent='Часть '+part+' из '+group.length;
    topics.value=page.topic;
    get('prev').disabled=!current;
    get('next').disabled=current===pages.length-1;
    if(update)history.replaceState(null,'','#'+(page.topic+1)+(part>1?'.'+part:''));
    const room=article.clientHeight-6;
    const h=page.el.getBoundingClientRect().height;
    if(window.innerWidth>=740&&h>room&&h<room*1.22){
      page.el.style.zoom=String(Math.max(.81,(Number(page.el.style.zoom)||1)*room/h));
    }
    article.scrollTop=article.scrollLeft=0;
  }
  function navigate(hash){
    const [main,sub]=hash.split('.').map(Number);
    const target=get(hash)?.closest('.leaf');
    const page=target?pages.find(p=>p.el===target):pages.filter(p=>p.topic===main-1)[(sub||1)-1];
    open(Math.max(0,pages.indexOf(page)));
  }
  function layout(){
    const old=pages;
    const keep=pages[current]?.el.querySelector('.leaf-content')?.firstElementChild;
    panels.forEach(p=>{p.hidden=false;p.replaceChildren();});
    pages=[];
    const limit=article.clientHeight-12;
    const compact=window.innerWidth<740;
    let page;
    function create(topic,title){
      const el=old[pages.length]?.el||document.createElement('div');
      el.replaceChildren();el.removeAttribute('id');el.style.zoom='';el.hidden=false;
      el.className='leaf';
      if(title){
        const h=document.createElement('h2');
        h.className='leaf-title';
        h.textContent=title;
        el.append(h);
      }
      const content=document.createElement('div');
      content.className='leaf-content';el.append(content);
      panels[topic].append(el);
      page={el,topic,content};pages.push(page);
    }
    for(const {topic,title,body,solo} of units){
      create(topic,title);
      for(const node of body){
        const previous=page.content.lastElementChild;
        page.content.append(node);
        if(previous && !solo && page.el.offsetHeight>limit){
          const carry=previous.matches('h3,h4')&&previous.previousElementSibling;
          create(topic,title);
          if(carry)page.content.append(previous);
          page.content.append(node);
        }
      }
    }
    // Fit marginal overflow without reducing long derivations to fine print.
    for(const p of pages){
      const height=p.el.offsetHeight;
      if(!compact&&height>limit&&height<limit*1.22)p.el.style.zoom=String(limit/height);
    }
    for(const p of pages){
      const item=p.content.firstElementChild;
      if(item?.dataset.heading)p.el.id=item.dataset.heading;
    }
    if(keep)open(pages.findIndex(p=>p.el.contains(keep)));
    else navigate(anchor);
  }
  async function init(){
    try{await window.MathJax?.startup?.promise;await document.fonts.ready;}catch{}
    panels.forEach((panel,topic)=>{
      const name=[...panel.querySelectorAll('h2')].map(h=>h.textContent).join(' · ');
      panel.querySelectorAll('details.diagram').forEach(diagram=>{
        const head=diagram.querySelector('summary');
        head.onclick=e=>e.preventDefault();
        const body=document.createElement('div');
        body.className='chart-pair';
        body.append(...[...diagram.children].filter(el=>el!==head));
        const expand=body.querySelector('.expand-chart');
        if(expand)body.append(expand);
        diagram.append(body);
      });
      topics.add(new Option((topic+1)+' / '+panels.length+' · '+(topic?name:'Задача и определения'),topic));
      let title='',unit,heading;
      for(let node of [...panel.childNodes]){
        if(node.nodeType===3 && node.textContent.trim()){
          const p=document.createElement('p');node.replaceWith(p);p.append(node);node=p;
        }
        if(node.nodeType!==1)continue;
        if(node.matches('h2')){title=node.textContent;unit=null;heading=node;continue;}
        const solo=node.matches('.diagram,.experiment,#photons,#packing,#sum-compare,.essentials');
        if(!unit||solo){
          unit={topic,title:node.matches('.diagram,.experiment,#photons,#packing')?'':title,body:[],solo};
          units.push(unit);
        }

        if(heading){node.dataset.heading=heading.id;heading=null;}
        unit.body.push(node);
        if(solo&&!node.matches('.essentials')){
          const label=demoNames[node.id]||node.querySelector('summary,h3')?.textContent||title;
          demos.add(new Option(label,node.id));
        }
        if(solo)unit=null;
      }
    });
    layout();
    get('prev').onclick=()=>open(current-1);
    get('next').onclick=()=>open(current+1);
    topics.onchange=()=>open(pages.findIndex(p=>p.topic===+topics.value));
    demos.onchange=()=>{if(demos.value)navigate(demos.value);demos.value='';};
    get('screen').hidden=!document.fullscreenEnabled;
    get('screen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
    document.addEventListener('fullscreenchange',()=>get('screen').textContent=document.fullscreenElement?'Выйти из полноэкранного режима':'На весь экран');
    document.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented||document.querySelector('dialog[open]')||
         e.target.closest('input,select,textarea,[contenteditable=true]')||(e.key===' '&&e.target.closest('button,summary')))return;
      const to={ArrowLeft:current-1,ArrowRight:current+1,PageUp:current-1,PageDown:current+1,Home:0,End:pages.length-1,' ':current+1}[e.key];
      if(to!==undefined){e.preventDefault();open(to);}
    });
    window.addEventListener('hashchange',()=>navigate(location.hash.slice(1)));
    let delay;
    window.addEventListener('resize',()=>{clearTimeout(delay);delay=setTimeout(layout,180);});
    window.CFDSlideTools?.init({slidesSelector:'.leaf',activeClass:'showing',getCurrentIndex:()=>current,
      onGoToSlide:open,hudSelector:'.controls',projectName:'nm-'+document.body.dataset.lecture+'-full'});
  }
  init();
})();