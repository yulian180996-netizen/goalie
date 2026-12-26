// Body composition: render authenticated responses only. No local storage.
window.UMO = (function () {
  'use strict';
  const fields = ['Вес','Жировая масса','Доля жира','Мышечная масса','Безжировая масса','Общая вода','Доля внеклеточной воды','Талия','Фазовый угол'];
  const units = ['кг','кг','%','кг','кг','л','%','см','°'];
  const digits = [2,2,1,2,2,1,1,0,1];
  const date = s => s.split('-').reverse().join('.');
  const fmt = (v,i) => v.toFixed(digits[i]).replace('.',',');
  function el(parent, tag, str, css) {
    const n=document.createElement(tag);
    if(str!=null)n.textContent=str;
    if(css)n.style.cssText=css;
    parent.appendChild(n);return n;
  }
  function valid(p){
    return p && Array.isArray(p.rows) && p.rows.length && p.rows.every(r=>Array.isArray(r)&&r.length===10&&/^\d{4}-\d{2}-\d{2}$/.test(r[0])&&r.slice(1).every(Number.isFinite));
  }
  function graph(spot,rows,i){
    const v=rows.map(r=>r[i+1]),lo=Math.min(...v),hi=Math.max(...v);
    const times=rows.map(r=>Date.parse(r[0])),span=times[times.length-1]-times[0];
    const pts=v.map((x,j)=>[span?40+240*(times[j]-times[0])/span:160,hi===lo?68:102-66*(x-lo)/(hi-lo)]);
    const unit=units[i]==='%'?'п. п.':units[i],delta=v[v.length-1]-v[0];
    spot.textContent='';
    el(spot,'div',fields[i]+', '+units[i]+(v.length>1?'  ·  '+(delta>0?'+':'')+fmt(delta,i)+' '+unit:''),'font-weight:700;margin:14px 0 0');
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 320 145');svg.style.cssText='display:block;width:100%;max-width:510px;margin:auto';
    svg.setAttribute('role','img');svg.setAttribute('aria-label',fields[i]+' по датам, значения в таблице');
    spot.appendChild(svg);
    function draw(t,a,s){const n=document.createElementNS(ns,t);Object.keys(a).forEach(k=>n.setAttribute(k,a[k]));if(s)n.textContent=s;svg.appendChild(n)}
    pts.forEach(([x,y])=>draw('line',{x1:x,x2:x,y1:y,y2:119,stroke:'currentColor',opacity:.22,'stroke-dasharray':'3 3'}));
    draw('polyline',{points:pts.map(p=>p.join(',')).join(' '),fill:'none',stroke:'#e53045','stroke-width':2.5});
    pts.forEach(([x,y],j)=>{
      draw('circle',{cx:x,cy:y,r:4,fill:'#e53045'});
      const a={x,fill:'currentColor','text-anchor':'middle','font-size':11};
      draw('text',{...a,y:y-11,'font-weight':700,'font-size':13},fmt(v[j],i));
      draw('text',{...a,y:135},date(rows[j][0]).slice(0,5));
    });
  }
  function panel(box,p){
    box.textContent='';
    if(!valid(p)){el(box,'p','Нет замеров УМО.');return}
    const rows=p.rows.slice().sort((a,b)=>a[0].localeCompare(b[0]));
    el(box,'div',date(rows[0][0])+' — '+date(rows[rows.length-1][0]),'margin:10px 0;font-size:14px');
    const sel=el(box,'select',null,'width:100%;max-width:460px;min-height:40px;font-size:16px;padding:6px');
    sel.setAttribute('aria-label','Показатель УМО');
    fields.forEach((f,i)=>{el(sel,'option',f+' ('+units[i]+')').value=i});
    const spot=el(box,'div'),wrap=el(box,'div',null,'overflow:auto');
    const table=el(wrap,'table',null,'width:100%;border-collapse:collapse;font-size:13px;min-width:0');
    function line(arr,head){
      const tr=el(table,'tr');
      arr.forEach((s,j)=>el(tr,head||!j?'th':'td',s,'white-space:normal;line-height:1.35;padding:8px 4px;border-bottom:1px solid #8884;text-transform:none;letter-spacing:0;text-align:'+(j?'right':'left')));
      return tr;
    }
    line(['Показатель',...rows.map(r=>date(r[0]).slice(0,5)),'Δ'],true);
    const trs=fields.map((f,i)=>{
      const diff=rows[rows.length-1][i+1]-rows[0][i+1];
      const tr=line([f+', '+units[i],...rows.map(r=>fmt(r[i+1],i)),(diff>0?'+':'')+fmt(diff,i)]);
      tr.style.cursor='pointer';tr.onclick=()=>{sel.value=i;sel.onchange()};return tr;
    });
    sel.onchange=()=>{trs.forEach((tr,j)=>tr.style.background=j===+sel.value?'rgba(220,35,55,.12)':'');graph(spot,rows,+sel.value)};
    sel.value='0';sel.onchange();
    el(box,'p','Δ — от первого замера до последнего. Для долей разница в процентных пунктах. Доля внеклеточной воды рассчитана от общей воды.','font-size:12px;line-height:1.45');
    ['Что изменилось','Личная рекомендация'].forEach((title,j)=>{
      if(p.notes&&p.notes[j]){el(box,'h3',title,'margin:18px 0 6px;font-size:16px');el(box,'div',p.notes[j],'line-height:1.5;font-size:15px')}
    });
    el(box,'p','Биоимпедансометрия • Клиника «Лужники». Для сравнения важны сходные условия замера, время суток и нагрузка накануне.','font-size:12px;line-height:1.45');
  }
  function personal(box,p){
    box.textContent='';if(!valid(p))return;
    const details=el(box,'details',null,'margin:14px 0');details.className='card';
    el(details,'summary','УМО · Состав тела и рекомендации','font-weight:bold;cursor:pointer');
    panel(el(details,'div'),p);
  }
  function load(box,uid){
    box.textContent='';const dest=el(box,'div','Загрузка замеров…');
    api({a:'goalie',uid},r=>{
      if(!dest.isConnected)return;
      if(!r||!r.ok||(r.uid!=null&&String(r.uid)!==String(uid))){dest.textContent='Не удалось загрузить. ';el(dest,'button','Повторить').onclick=()=>load(box,uid);return}
      panel(dest,(r.data||{}).umo);
    });
  }
  function coach(box){
    box.textContent='';el(box,'h1','УМО');
    const card=el(box,'div');card.className='card';
    card.textContent='Загружаю список…';
    api({a:'goalie',uid:'coach-umo'},r=>{
      if(!card.isConnected)return;
      const list=r&&r.ok&&r.data&&r.data.umo_index;
      if(!Array.isArray(list)){card.textContent='Не удалось загрузить список. ';el(card,'button','Повторить').onclick=()=>coach(box);return}
      card.textContent='';if(!list.length){card.textContent='Нет замеров';return}
      const nav=el(card,'div',null,'display:flex;flex-wrap:wrap;gap:7px;margin-bottom:18px'),body=el(card,'div');
      const buttons=list.map(p=>{
        const b=el(nav,'button',p.name,'border-radius:12px;padding:10px 12px;width:auto;cursor:pointer;font-size:14px;border:1px solid #8886');
        b.onclick=()=>{buttons.forEach(x=>{x.style.background=x===b?'#c8102e':'transparent';x.style.color=x===b?'white':'inherit';x.setAttribute('aria-pressed',String(x===b))});
          body.textContent='';el(body,'h2',p.name);load(el(body,'div'),p.uid)};
        return b;
      });
      buttons[0].click();
    });
  }
  return {personal,coach,load};
})();
