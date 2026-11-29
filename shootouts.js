'use strict';
const Shootouts=(()=>{
  const state={tab:'shooters',filter:'all',players:null,games:null,outcomes:{},load:0,playersError:false,gamesError:false};
  const partLabels=['Прошлый сезон','Этот сезон · предсезонка','Этот сезон · чемпионат','Этот сезон · этап не указан','Сезон не указан'];
  const box=()=>document.querySelector('[data-pg="shootouts"]');
  const percent=(a,b)=>b?(100*a/b).toLocaleString('ru-RU',{maximumFractionDigits:1})+' %':'—';
  function sum(parts){
    return parts.reduce(([g,n],s)=>{if(!s)return [g,n];const [a,b]=s.split('/').map(Number);return [g+a,n+b];},[0,0]);
  }
  function load(){
    const token=++state.load;state.players=null;state.games=null;state.playersError=state.gamesError=false;draw();
    api({a:'shootersList'},res=>{
      if(token!==state.load)return;
      if(res?.ok && Array.isArray(res.players)){state.players=res.players;state.outcomes=res.outcomes||{};}
      else state.playersError=true;
      draw();
    });
    api({a:'games2'},res=>{
      if(token!==state.load)return;
      if(res?.ok && Array.isArray(res.list))state.games=res.list;
      else state.gamesError=true;
      draw();
    });
  }
  function rank(players){
    return players.map(p=>{const [g,n]=sum(p.parts);return {p,g,n};}).sort((a,b)=>{
      if(!a.n || !b.n)return Number(!!b.n)-Number(!!a.n)||a.p.name.localeCompare(b.p.name,'ru');
      return b.g*a.n-a.g*b.n || b.n-a.n || a.p.name.localeCompare(b.p.name,'ru');
    });
  }
  function table(headers,rows){
    return '<div class="shoot-scroll"><table class="tbl shoot-table"><thead><tr>'+headers.map(t=>'<th>'+t+'</th>').join('')+
      '</tr></thead><tbody>'+rows+'</tbody></table></div>';
  }
  function button(id,label){return '<button type="button" class="btn sec sm" id="'+id+'">'+label+'</button>';}
  function draw(){
    if(PAGE!=='shootouts'||!OPEN)return;
    const shooters=state.tab==='shooters',sect=box();
    const bar='<div class="head"><h1>Буллиты</h1><div class="sp"></div>'+
      (shooters && state.players?button('shoot-add','+ Исполнитель'):'')+'</div><div class="shoot-tools"><div class="cal-switch" role="group" aria-label="Статистика буллитов">'+
      ['shooters','goalies'].map((t,i)=>'<button data-shot-tab="'+t+'" aria-pressed="'+(state.tab===t)+'">'+['Исполнители','Вратари'][i]+'</button>').join('')+'</div>'+
      (shooters?'<label>Состав <select class="board-select" id="shoot-filter">'+[['all','Все'],['in','В составе'],['out','Вне состава']].map(([v,t])=>'<option value="'+v+'"'+(state.filter===v?' selected':'')+'>'+t+'</option>').join('')+'</select></label>':'')+'</div>';
    const bad=state.playersError || (!shooters && state.gamesError);
    const waiting=!state.players || (!shooters && !state.games);
    sect.innerHTML=bar+(bad?'<p>Не удалось загрузить статистику.</p>'+button('shoot-retry','Повторить'):
      waiting?'<p class="muted">Загружаю статистику…</p>':shooters?shooterTable():goalieTables());
    sect.querySelectorAll('[data-shot-tab]').forEach(b=>b.onclick=()=>{state.tab=b.dataset.shotTab;draw();});
    if($('shoot-retry'))$('shoot-retry').onclick=load;
    if($('shoot-filter'))$('shoot-filter').onchange=e=>{state.filter=e.target.value;draw();};
    if($('shoot-add'))$('shoot-add').onclick=()=>editShooter();
    sect.querySelectorAll('[data-shooter]').forEach(b=>b.onclick=()=>editShooter(state.players.find(p=>p.id===b.dataset.shooter)));
    sect.querySelectorAll('[data-series]').forEach(b=>b.onclick=()=>editSeries(b.dataset.series));
  }
  function shooterTable(){
    const ranked=rank(state.players.filter(p=>state.filter==='all'||p.active===(state.filter==='in')));
    let last=null,place=0;
    const rows=ranked.map(({p,g,n},i)=>{
      if(!last || g*last.n!==last.g*n)place=i+1;
      last={g,n};
      const current=sum(p.parts.slice(1,4)),currentText=current[1]?current.join('/'):'—';
      const detail=[['Предсезонка',p.parts[1]],['Чемпионат',p.parts[2]]].filter(x=>x[1]).map(x=>'<small>'+x[0]+' '+esc(x[1])+'</small>').join('');
      return '<tr><td>'+(n?place:'—')+'</td><td><button class="home-link" data-shooter="'+esc(p.id)+'">'+esc(p.name)+'</button>'+
        (!p.active?'<small>Вне состава</small>':'')+'</td><td><b>'+percent(g,n)+'</b></td><td>'+(n?g+'/'+n:'—')+'</td><td>'+esc(p.parts[0]||'—')+'</td><td>'+currentText+detail+'</td><td>'+esc(p.parts[4]||'—')+'</td></tr>';
    }).join('');
    return '<p class="muted">Рейтинг по общей реализации. В ячейках — голы / попытки.</p>'+
      table(['Место','Исполнитель','Реализация','Всего','Прошлый сезон','Этот сезон','Сезон не указан'],rows||'<tr><td colspan="7">Нет исполнителей.</td></tr>');
  }
  function editShooter(existing){
    const p=existing||{id:crypto.randomUUID(),name:'',active:true,parts:Array(5).fill(''),version:0};
    mOpen('<h2>'+esc(p.name||'Новый исполнитель')+'</h2><form id="sh-form"><div class="fld"><label for="sh-name">Исполнитель</label><input id="sh-name" required maxlength="80" value="'+esc(p.name)+'"></div>'+
      '<label><input id="sh-active" type="checkbox"'+(p.active?' checked':'')+'> В составе</label>'+
      '<p class="muted">Введи голы/попытки по каждому периоду. Каждую попытку учитывай один раз. Общий итог рассчитается автоматически.</p>'+
      partLabels.map((label,i)=>'<div class="fld"><label for="sh-p'+i+'">'+label+'</label><input id="sh-p'+i+'" placeholder="—" value="'+esc(p.parts[i])+'"></div>').join('')+
      editButtons()+'</form>');
    bindSave(()=>({a:'shootersSave',id:p.id,name:$('sh-name').value.trim(),active:$('sh-active').checked,parts:partLabels.map((_,i)=>$('sh-p'+i).value.trim()),version:p.version}));
  }
  function editButtons(){
    return '<p role="status" id="sh-status"></p><div class="mact"><button type="submit" class="btn" id="sh-save">Сохранить</button><button type="button" class="btn sec" id="sh-close">Закрыть</button></div>';
  }
  function bindSave(payload){
    const form=$('sh-form'),msg=$('sh-status'),save=$('sh-save');
    $('sh-close').onclick=mClose;
    form.onsubmit=e=>{
      e.preventDefault();if(save.disabled)return;
      save.disabled=true;msg.textContent='Сохраняю…';
      api(payload(),res=>{
        if(res?.ok){++state.load;state.players=res.players;state.outcomes=res.outcomes||{};if(form.isConnected)mClose();if(!state.games)load();else draw();return;}
        save.disabled=false;msg.textContent=res?.err||'Не удалось подтвердить сохранение. Повтори попытку.';
      });
    };
  }
  function summarize(games,outcomes){
    const who=new Map(),matches=new Map(),history=[];
    const matchKey=g=>JSON.stringify([g.d,(g.opp||'').trim().toLowerCase()]);
    for(const g of games){
      const key=matchKey(g);
      if(!matches.has(key))matches.set(key,[]);
      matches.get(key).push(g);
    }
    for(const g of games){
      if(!g.gk)continue;
      if(!who.has(g.gk))who.set(g.gk,{name:g.gk,n:0,ok:0,w:0,l:0,unknown:0});
      const row=who.get(g.gk),s=g.sk?.['Буллиты'],n=Number(s?.n),ok=Number(s?.ok);
      const counted=n>0 && Number.isInteger(n) && s.ok!=null && s.ok!=='' && Number.isInteger(ok) && ok>=0 && ok<=n;
      const decided=g.res==='ВБ'||g.res==='ПБ',shared=matches.get(matchKey(g));
      const keepers=shared.filter(x=>Number(x.sk?.['Буллиты']?.n)>0);
      const attributable=shared.length===1 || (keepers.length===1 && keepers[0]===g);
      const manual=outcomes[g.id]||'';
      const result=manual || (decided&&attributable?(g.res==='ВБ'?'В':'П'):'');
      if(!counted && !result && !(decided && (keepers.length===0||n>0)))continue;
      if(counted){row.n+=n;row.ok+=ok;}
      if(result==='В')row.w++;else if(result==='П')row.l++;else if(!result)row.unknown++;
      history.push({g,result,counted,n,ok});
    }
    return {rows:[...who.values()].sort((a,b)=>b.w-a.w || b.ok-a.ok || a.name.localeCompare(b.name,'ru')),history:history.sort((a,b)=>b.g.d.localeCompare(a.g.d))};
  }
  function goalieTables(){
    const {rows,history}=summarize(state.games,state.outcomes);
    return '<p class="muted">Попытки и отражённые броски — из навыка «Буллиты» в журнале игр. Победы и поражения — по результату серии.</p>'+
      table(['Вратарь','Отбил / попытки','Отбил, %','Серии выиграл','Серии проиграл','Исход не указан¹'],rows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+(r.n?r.ok+'/'+r.n:'—')+'</td><td>'+percent(r.ok,r.n)+'</td><td>'+r.w+'</td><td>'+r.l+'</td><td>'+r.unknown+'</td></tr>').join(''))+
      '<p class="muted">¹ Матчи с буллитами, для которых нужно уточнить исход. Обычная победа команды не засчитывается как победа в серии.</p>'+
      '<h2>По матчам</h2>'+table(['Дата','Вратарь','Соперник','Отбил / попытки','Исход серии'],history.map(({g,result,counted,ok,n})=>
        '<tr><td>'+esc(g.d.split('-').reverse().join('.'))+'</td><td>'+esc(g.gk)+'</td><td>'+esc(g.opp)+'</td><td>'+(counted?ok+'/'+n:'—')+'</td><td><button class="home-link" data-series="'+esc(g.id)+'">'+(result==='В'?'Победа':result==='П'?'Поражение':result==='Нет серии'?'Без серии':'Уточнить исход')+'</button></td></tr>').join('')||'<tr><td colspan="5">В журнале пока нет записей о буллитах.</td></tr>');
  }
  function editSeries(id){
    const item=summarize(state.games,state.outcomes).history.find(x=>x.g.id===id);
    if(!item)return;
    const current=state.outcomes[id]||'';
    mOpen('<h2>Исход серии</h2><p>'+esc(item.g.gk)+' · '+esc(item.g.opp)+' · '+esc(item.g.d.split('-').reverse().join('.'))+'</p><form id="sh-form"><div class="fld"><label for="sh-result">Результат вратаря</label><select id="sh-result">'+[['','По журналу игр'],['В','Победа'],['П','Поражение'],['Нет серии','Буллиты без серии']].map(([v,t])=>'<option value="'+v+'"'+(current===v?' selected':'')+'>'+t+'</option>').join('')+'</select></div>'+editButtons()+'</form>');
    bindSave(()=>({a:'shootoutSeriesSave',game:id,previous:current,value:$('sh-result').value}));
  }
  return {load};
})();
