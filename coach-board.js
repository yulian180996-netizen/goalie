'use strict';
const boardTeams = ['КХЛ','ВХЛ','МХК','МАХ','ЮХЛ/2010'];
const board = {players:null, team:'МАХ', request:0, error:''};

function boardInit(){
  $('home-team').innerHTML = boardTeams.map(t => '<option>'+t+'</option>').join('');
  $('home-team').value = board.team;
  $('home-team').onchange = e => {board.team=e.target.value; drawBoard();};
  $('system-add').onclick = () => editPlacement();
  $('view-month').onclick = () => {SCH.mode='month'; schLoad();};
  $('view-week').onclick = () => {SCH.mode='week'; schLoad();};
  $('w-prev').onclick = () => moveCalendar(-1);
  $('w-next').onclick = () => moveCalendar(1);
  $('w-now').onclick = () => {SCH.anchor=TODAY; schLoad();};
}

function moveCalendar(direction){
  const day = new Date(SCH.anchor+'T12:00:00');
  if(SCH.mode==='week') SCH.anchor = shift(SCH.anchor,7*direction);
  else SCH.anchor = fmt(new Date(day.getFullYear(),day.getMonth()+direction,1));
  schLoad();
}

function boardCalendarLoad(fresh){
  if(!SCH.anchor) SCH.anchor=TODAY;
  const id=++SCH.request, month=SCH.mode==='month';
  const d=new Date(SCH.anchor+'T12:00:00');
  SCH.mon=monday(SCH.anchor);
  const first=fmt(new Date(d.getFullYear(),d.getMonth(),1));
  const last=fmt(new Date(d.getFullYear(),d.getMonth()+1,0));
  const from=month?monday(first):SCH.mon;
  const to=shift(month?monday(last):from,6);
  const cacheKey=from+'/'+to;
  $('w-ttl').textContent=month?d.toLocaleDateString('ru-RU',{month:'long',year:'numeric'}):human(from)+' — '+human(to);
  $('view-month').setAttribute('aria-pressed',String(month));
  $('view-week').setAttribute('aria-pressed',String(!month));
  $('sch-copy').style.display=month?'none':'';
  const grid=$('week');
  grid.className=month?'month-grid':'week';
  function draw(days){if(month) monthDraw(days,from,to,first,last); else calendarWeekDraw(days);}
  if(!fresh && SCH.cache[cacheKey]){draw(SCH.cache[cacheKey]);return;}
  grid.onclick=null;
  grid.innerHTML='<div class="muted">Загружаю расписание…</div>';
  api({a:'pdays',from:from,to:to},res=>{
    if(id!==SCH.request)return;
    if(!res || !res.ok || !Array.isArray(res.days)){
      grid.innerHTML='<div>Не удалось загрузить расписание. <button class="btn sec sm">Повторить</button></div>';
      grid.querySelector('button').onclick=()=>schLoad(true);return;
    }
    SCH.cache[cacheKey]=res.days;
    draw(res.days);
  });
}

// The planner also delivers imported games as notes: league, opponent, venue.
function calendarGame(entry){
  if(entry.k==='game') return entry;
  if(entry.k!=='note' && entry.k!=='plan') return null;
  const match=String(entry.t||'').trim().match(/^(КХЛ|ВХЛ|МХК|МАХ|ЮХЛ|Юниоры|2010)\s+([\s\S]+?)\s+(Дома|Выезд)$/i);
  if(!match) return null;
  const team=match[1].toUpperCase();
  return {k:'game',team:team==='ЮНИОРЫ'?'Юниоры':team,opp:match[2],home:match[3].toLowerCase()==='дома'};
}

function calendarDayClick(grid,days){
  const originals=new Map(days.map(day=>[day.d,day.it||[]]));
  grid.onclick=e=>{
    const cell=e.target.closest('[data-day]');
    if(cell) dayEdit(cell.dataset.day,originals.get(cell.dataset.day)||[]);
  };
}

function calendarWeekDraw(days){
  const display=days.map(day=>({d:day.d,it:(day.it||[]).map(entry=>calendarGame(entry)||entry)}));
  schDraw(display);
  calendarDayClick($('week'),days);
}

function monthDraw(days,from,to,first,last){
  const map=new Map(days.map(day=>[day.d,day.it||[]]));
  const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  let html=weekdays.map(s=>'<span class="weekday">'+s+'</span>').join('');
  for(let week=from;week<=to;week=shift(week,7)){
    html+='<div class="month-week">';
    weekdays.forEach((weekday,i)=>{
      const date=shift(week,i), games=[], other=[];
      for(const entry of map.get(date)||[]){
        const game=calendarGame(entry);
        if(game){
          const color=Object.prototype.hasOwnProperty.call(TEAMCL,game.team)?TEAMCL[game.team]:'mah';
          games.push('<span class="month-event g '+color+'"><b>'+esc(game.opp)+'</b>'+
            '<span>'+esc(game.team)+' · '+(game.home?'дома':'выезд')+'</span></span>');
        }else{
          const label=String(entry.t||'').trim() || (entry.k==='off'?'Выходной':'Запись');
          other.push('<span class="month-event">'+esc(label)+'</span>');
        }
      }
      html+='<button type="button" data-day="'+date+'" class="month-day'+(date<first||date>last?' outside':'')+'"'+
        (date===TODAY?' aria-current="date"':'')+'><span class="month-date"><strong>'+Number(date.slice(-2))+
        '</strong> <span class="month-wd">'+weekday+'</span><span class="month-sr">'+human(date).split(' ').slice(1).join(' ')+'</span></span>'+
        games.join('')+other.join('')+'</button>';
    });
    html+='</div>';
  }
  const grid=$('week');
  grid.innerHTML=html;
  calendarDayClick(grid,days);
}

function boardLoad(){
  const id=++board.request;
  board.error='';
  drawBoard();
  api({a:'systemList'},res=>{
    if(id!==board.request)return;
    if(res && res.ok && Array.isArray(res.players)) board.players=res.players;
    else board.error='Не удалось загрузить состав.';
    drawBoard();
  });
}

function profileFor(name){
  function words(s){return String(s||'').toLowerCase().replace(/ё/g,'е').replace(/\./g,'').trim().split(/\s+/);}
  const [surname,initial]=words(name);
  const matches=(SQ.list||[]).filter(x=>{
    const parts=words(x.name);
    return parts.includes(surname) && (!initial || parts.some(p=>p!==surname && (p===initial || (initial.length===1 && p.startsWith(initial)))));
  });
  return matches.length===1?matches[0]:null;
}

function drawBoard(){
  if(PAGE!=='system' && PAGE!=='home')return;
  const home=PAGE==='home';
  const el=$(home?'home-squad':'system-board');
  $('system-add').disabled=!board.players || !!board.error;
  if(board.error||!board.players){
    el.innerHTML=board.error?'Не удалось загрузить состав. <button class="btn sec sm">Повторить</button>':'<p class="muted">Загружаю состав…</p>';
    if(board.error)el.querySelector('button').onclick=boardLoad;
    return;
  }
  if(home){
    const team=board.players.filter(p=>p.team===board.team);
    el.innerHTML='<div class="home-players">'+team.map(p=>{
      const profile=profileFor(p.name);
      const title=profile?'<button class="home-link" data-profile="'+esc(profile.uid)+'">'+esc(profile.name)+'</button>':'<b>'+esc(p.name)+'</b>';
      let detail=SQ.bad?'Дневник недоступен':!SQ.list?'Загружаю дневник…':!profile?'Профиль дневника не привязан':
        'Самочувствие: '+(profile.lastWb?esc(dsh(profile.lastWb)):'нет записей')+' · Тренировок в дневнике: '+(Number(profile.trN)||0);
      return '<div class="home-player">'+title+'<p>'+esc(p.team)+' · '+(p.injured?'Травмирован':'В составе')+'</p><p>'+detail+'</p></div>';
    }).join('')+(team.length?'':'<p class="muted">В этой команде пока нет вратарей.</p>')+'</div>';
    el.onclick=e=>{const b=e.target.closest('[data-profile]');if(b)rsCard(b.dataset.profile);};
    return;
  }
  el.innerHTML='<div class="system-grid">'+boardTeams.concat('Травмированные').map((title,i)=>{
    const injuries=i===boardTeams.length;
    const members=board.players.filter(p=>injuries?p.injured:p.team===title && !p.injured);
    return '<div class="system-group"><h2>'+title+'<span>'+members.length+'</span></h2>'+
      (members.map(p=>'<button class="system-person" data-player="'+esc(p.id)+'"><span>'+esc(p.name)+'</span><small>'+(injuries?esc(p.team)+' · ':'')+'Изменить</small></button>').join('')||
      '<p>'+(injuries?'Травмированных нет':'Нет вратарей')+'</p>')+'</div>';
  }).join('')+'</div>';
  el.onclick=e=>{const b=e.target.closest('[data-player]');if(b)editPlacement(board.players.find(p=>p.id===b.dataset.player));};
}

function editPlacement(existing){
  const p=existing||{id:crypto.randomUUID(),version:0,name:'',team:board.team,injured:false};
  mOpen('<h2>'+(existing?'Карточка вратаря':'Новый вратарь')+'</h2>'+
    '<form id="placement"><div class="fld"><label for="place-name">Фамилия и инициалы</label><input id="place-name" required maxlength="80" value="'+esc(p.name)+'"></div>'+
    '<div class="fld"><label for="place-team">Команда</label><select id="place-team">'+boardTeams.map(t=>'<option'+(t===p.team?' selected':'')+'>'+t+'</option>').join('')+'</select></div>'+
    '<label><input type="checkbox" id="place-injured"'+(p.injured?' checked':'')+'> Травмирован</label>'+
    '<div id="place-msg" role="status"></div><button class="btn" id="place-save" type="submit">Сохранить</button><button class="btn sec" id="place-close" type="button">Закрыть</button></form>');
  const form=$('placement'),save=$('place-save'),close=$('place-close'),msg=$('place-msg');
  close.onclick=mClose;
  form.onsubmit=e=>{
    e.preventDefault();
    if(save.disabled)return;
    const payload={a:'systemSave',id:p.id,version:p.version,name:$('place-name').value.trim(),team:$('place-team').value,injured:$('place-injured').checked};
    save.disabled=close.disabled=true;msg.textContent='Сохраняю…';
    api(payload,res=>{
      save.disabled=close.disabled=false;
      if(res && Array.isArray(res.players)){
        ++board.request;board.players=res.players;board.error='';drawBoard();
      }
      if(res && res.ok){mClose();return;}
      if(res && res.err==='conflict'){
        msg.textContent='Состав уже изменился. Откройте карточку ещё раз, чтобы увидеть новое назначение.';
        save.disabled=true;
      }else msg.textContent=(res && res.err)||'Не удалось подтвердить сохранение. Повторите попытку.';
    });
  };
}

// The cabinet loads its extensions while parsing the page. Install the two new
// views after the base navigation and its event handlers are ready.
function installCoachBoard(){
  const schedule=document.querySelector('section[data-pg="sched"]');
  if(!schedule || $('system-board'))return;
  $('nav').querySelector('[data-p=sched]').insertAdjacentHTML('beforebegin','<button data-p="home"><em>⌂</em>Главная</button>');
  $('nav').querySelector('[data-p=games]').insertAdjacentHTML('afterend','<button data-p="shootouts"><em>🏒</em>Буллиты</button>');
  schedule.insertAdjacentHTML('beforebegin','<section data-pg="shootouts" class="hide"></section>');
  $('nav').querySelector('[data-p=roster]').insertAdjacentHTML('beforebegin','<button data-p="system"><em>🗂</em>Система</button>');
  schedule.insertAdjacentHTML('beforebegin',
    '<section data-pg="home" class="hide"><div class="head"><h1>Главная</h1><span class="sp"></span><label>Команда <select id="home-team" class="board-select"></select></label></div><div id="home-squad" aria-live="polite"></div></section>'+
    '<section data-pg="system" class="hide"><div class="head"><h1>Система</h1><span class="sp"></span><button class="btn sm" id="system-add">+ Добавить вратаря</button></div><div id="system-board" aria-live="polite"></div></section>');
  schedule.querySelector('.wnav').insertAdjacentHTML('afterbegin',
    '<div class="cal-switch" role="group" aria-label="Вид расписания"><button id="view-month" aria-pressed="true">Месяц</button><button id="view-week" aria-pressed="false">Неделя</button></div>');
  $('w-prev').setAttribute('aria-label','Предыдущий период');
  $('w-next').setAttribute('aria-label','Следующий период');
  $('w-now').textContent='Сегодня';
  $('ver').textContent='сборка 26.11.2026';
  Object.assign(TEAMCL,{'КХЛ':'khl','ВХЛ':'vhl','ЮХЛ':'u17'});
  Object.assign(SCH,{anchor:TODAY,mode:'month',request:0,cache:{}});
  const previousGo=go;
  window.schLoad=boardCalendarLoad;
  window.go=function(page){
    if(page!=='home' && page!=='system' && page!=='shootouts'){previousGo(page);return;}
    OPEN = page!==PAGE || !OPEN;
    PAGE=page;
    paint();
    if(!OPEN)return;
    if(page==='shootouts'){Shootouts.load();return;}
    boardLoad();
    if(page==='home'){
      schedule.classList.remove('hide');
      sqLoad(drawBoard);
      schLoad();
    }
  };
  window.start=function(){
    showGate(false);
    $('me-name').textContent=ME.name||'Тренер';
    PAGE='';go('home');
  };
  boardInit();
  navApply();
  $('sch-copy').onclick=()=>{
    const source=SCH.mon;
    if(SCH.mode!=='week' || !confirm('Скопировать эту неделю на следующую? Записи следующей недели будут заменены.'))return;
    api({a:'pweekcopy',from:source,to:shift(source,7)},res=>{
      if(!res || !res.ok){alert('Не получилось скопировать.');return;}
      SCH.cache={};SCH.anchor=shift(source,7);schLoad();
    });
  };
  // Keep imported team labels when editing a day saved by an older planner.
  const editDay=dayEdit;
  window.dayEdit=(date,items)=>{
    TEAMS=Array.from(new Set(TEAMS.concat(['ЮХЛ','КХЛ','ВХЛ','МАХ 2011','Спартак 2011'])));
    editDay(date,items);
    const games=(items||[]).filter(x=>x.k==='game');
    $('mbody').querySelectorAll('[data-gf="team"]').forEach((select,i)=>{
      const team=games[i]?.team;
      if(team && !TEAMS.includes(team))select.add(new Option(team,team,true,true));
    });
  };
  if(!$('app').classList.contains('hide') && PAGE==='sched')start();
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installCoachBoard,{once:true});
else installCoachBoard();
