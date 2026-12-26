/* Training plan archive: coach-only API, no training data in public static files. */
(function(){
'use strict';
var URL="https://script.google.com/macros/s/AKfycbwYoBSDlesUrAcT0UoRtbj-Wyf2XktUQ08NsM1-N3ZLBbuTiNKEfrSR_mQfDem8DrlD/exec", cache=null, cachedAt=0, active=0, currentKey='', unassigned=false;
var statuses=['план','проведено','отменено','не учитывать'];
function e(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function call(payload){payload.sk=KEY;return fetch(URL,{method:'POST',body:JSON.stringify(payload)}).then(function(r){if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(function(x){if(!x||!x.ok)throw Error((x&&x.err)||'Не удалось загрузить');return x;});}
function two(n){return String(n).padStart(2,'0');}
function date(s,y){
 s=String(s||'').trim(); var m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/),a;
 if(m)a=[+m[1],+m[2],+m[3]];
 else {m=s.match(/^(\d{1,2})[.](\d{1,2})(?:[.](\d{2}|\d{4}))?[.]?$/);if(!m)return '';var yr=m[3]?+m[3]:y;if(!yr)return '';if(yr<100)yr+=2000;a=[yr,+m[2],+m[1]];}
 if(!a[0]||a[1]<1||a[1]>12||a[2]<1||a[2]>31)return '';
 var t=new Date(Date.UTC(a[0],a[1]-1,a[2]));if(t.getUTCDate()!==a[2]||t.getUTCMonth()+1!==a[1])return '';
 return a[0]+'-'+two(a[1])+'-'+two(a[2]);
}
function yearFrom(s){var d=date(s,0);return d?Number(d.slice(0,4)):0;}
function bounds(c,cycles){
 var y=yearFrom(c.from)||yearFrom(c.to);
 if(!y){var idx=cycles.indexOf(c);for(var k=1;k<cycles.length&&!y;k++){var q=cycles[idx-k]||cycles[idx+k];if(q)y=yearFrom(q.from)||yearFrom(q.to);}}
 if(!y)return null;
 var f=date(c.from,y), t=date(c.to,y), a=String(c.dates||'').match(/\d{1,2}\.\d{1,2}(?:\.\d{2,4})?/g)||[];
 if(!f&&a.length>=2)f=date(a[0],y);
 if(!t&&a.length>=2)t=date(a[1],y);
 if(f&&t&&t<f&&!c.to)t=date(a[1],y+1);
 return f&&t&&f<=t?[f,t]:null;
}
function matchCycle(p,cycles){if(!p.date)return '';var found=cycles.filter(function(c){var b=bounds(c,cycles);return b&&p.date>=b[0]&&p.date<=b[1];});return found.length===1?String(found[0].n):'';}
var directionRules=[
 ['Стойка / баланс',/стойк|баланс|равновес/i],['Техника катания / СТК',/стк|тхк|техника катан|катани|р[её]бра|перемещ/i],
 ['Слайды',/слайд|скольжени/i],['Клюшка',/клюшк|остановка шайбы|при[её]м.*передач/i],['Контроль бросков',/контрол[^\s,;]*\s*броск|контр\.?\s*бр|к\s*[.·]\s*б/i],
 ['Реагирование',/реагир|реакци/i],['Подстроение',/подстро/i],['Линия броска',/лини[яиюе]\s*броск/i],['Сканирование',/сканир|скан(?:\s|,|$)/i],
 ['Перемещения по передачам',/перемещ\S*\s+по\s+передач|быстр\S*\s+перемещ\S*\s+по\s+передач/i],['Добивания',/добиван/i],['Следование',/следован/i],
 ['Трафик',/траф[ф]?ик/i],['Подправление / подставление',/подправ|подстав/i],['Атака с угла',/(?:атака\s+)?с\s+угла/i],['Атака из-за ворот',/из[- ]за\s+ворот/i],
 ['Выходы 1 на 1',/1\s*(?:на|в|[-:])\s*1/i],['Блокирование',/блокир|зона\s+блока/i]
];
function tags(p){var txt=(p.goals||[]).concat((p.exercises||[]).map(function(x){return x.title||'';})).join(' ');return directionRules.filter(function(x){return x[1].test(txt);}).map(function(x){return x[0];});}
function usable(p){return p.status!=='отменено'&&p.status!=='не учитывать';}
function duplicates(list){var slots={};list.forEach(function(p){if(usable(p)&&p.date&&p.time){var k=p.date+' '+p.time; (slots[k]||(slots[k]=[])).push(p);}});var groups=Object.keys(slots).filter(function(k){return slots[k].length>1;});var blocked={};groups.forEach(function(k){slots[k].forEach(function(p){blocked[p.id]=true;});});return {groups:groups,blocked:blocked};}
function toDate(s){if(!s)return 'Без даты';return s.slice(8,10)+'.'+s.slice(5,7)+'.'+s.slice(0,4);}
function details(p){
 var ex=p.exercises||[],rows=ex.map(function(x,i){var info=(x.details||[]).map(function(v){return '<div class="tp-note">'+e(v)+'</div>';}).join('');return '<tr><td><b>'+e(x.title||('Блок '+(i+1)+' · название не распознано'))+'</b>'+info+'</td><td>'+e(x.duration||'—')+'</td><td>'+e(x.repetitions||'—')+'</td></tr>';}).join('');
 var off=(p.offIce||[]).map(function(x){return '<li>'+e(x)+'</li>';}).join('');
 var goals=(p.goals||[]).map(function(x){return e(x);}).join(' · ');
 return '<div class="tp-details"><div class="tp-small">Задачи: '+(goals||'—')+'</div><div class="tp-table"><table><thead><tr><th>Упражнение и текст плана</th><th>Длит.</th><th>Повторы</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
 (off?'<h3>Вне льда (по PDF)</h3><ul>'+off+'</ul>':'')+
 '<div class="tp-small">Оригинал на Mac: '+e(p.filename)+'</div></div>';
}
function panel(){
 return '<div class="card tp-card" id="tp-root"><h2>Тренировочные планы</h2><div class="muted">Загружаю планы…</div></div>';
}
function style(){if(document.getElementById('tp-css'))return;var s=document.createElement('style');s.id='tp-css';s.textContent=
 '.tp-card .tp-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.tp-card .tp-top h2{margin:0}.tp-card .tp-small{color:var(--tx2);font-size:12.5px}.tp-card .tp-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:12px 0}.tp-card .tp-stat{padding:11px;border:1px solid var(--line);background:var(--bg);border-radius:10px}.tp-card .tp-stat b{display:block;font-size:23px;line-height:1.2}.tp-card .tp-stat small{display:block;margin-top:5px;color:var(--tx2);font-size:12px}.tp-card .tp-warn{background:var(--roseBg);border:1px solid var(--roseLn);padding:10px 12px;border-radius:9px;font-size:13px;margin:10px 0}.tp-card .tp-layout{display:grid;grid-template-columns:minmax(0,1.8fr) minmax(220px,1fr);gap:14px;align-items:start}.tp-card .tp-row{border-bottom:1px solid var(--line);padding:10px 0}.tp-card .tp-row-title{display:grid;grid-template-columns:97px 65px minmax(0,1fr) 125px;gap:9px;align-items:center}.tp-card .tp-row b{font-size:14px}.tp-card .tp-chip{display:inline-block;margin:2px 3px 2px 0;padding:3px 6px;border-radius:7px;background:var(--bg3);font-size:11px;color:var(--tx2)}.tp-card select{max-width:100%;color:var(--tx);border:1px solid var(--line);border-radius:7px;padding:5px;background:var(--bg2)}.tp-card details summary{margin-top:6px;cursor:pointer;color:var(--red);font-weight:600;font-size:12.5px}.tp-card .tp-details{padding:10px;background:var(--bg);border-radius:9px;margin-top:6px}.tp-card .tp-table{overflow:auto}.tp-card table{border-collapse:collapse;width:100%;font-size:12px;text-align:left;min-width:260px}.tp-card td,.tp-card th{border-bottom:1px solid var(--line);padding:7px;vertical-align:top}.tp-card td:nth-child(2),.tp-card td:nth-child(3){white-space:nowrap}.tp-card .tp-note{white-space:pre-line;color:var(--tx2);margin:3px 0;line-height:1.45}.tp-card .tp-cov{border:1px solid var(--line);border-radius:10px;padding:13px}.tp-card .tp-cov h3{margin:0 0 6px;font-size:15px}.tp-card .tp-crow{display:flex;justify-content:space-between;gap:7px;font-size:12px;margin-top:9px}.tp-card .tp-bar{height:5px;background:var(--bg3);border-radius:4px;margin-top:3px;overflow:hidden}.tp-card .tp-bar i{display:block;background:var(--red);height:100%;border-radius:4px}.tp-card .tp-error{color:var(--red);font-size:12px;min-height:15px}.tp-card .tp-row.inactive{opacity:.65}@media(max-width:1000px){.tp-card .tp-layout{grid-template-columns:1fr}.tp-card .tp-stats{grid-template-columns:repeat(2,1fr)}}@media(max-width:570px){.tp-card .tp-row-title{grid-template-columns:84px 65px minmax(0,1fr)}.tp-card .tp-row-title select{grid-column:1/-1;max-width:160px}.tp-card .tp-stat b{font-size:19px}.tp-card table{font-size:11px}}';document.head.appendChild(s);}
function render(cur,cycles){
 var root=document.getElementById('tp-root');if(!root||!cache)return;
 var all=cache, missing=all.filter(function(p){return !matchCycle(p,cycles);});
 var list=unassigned?missing:all.filter(function(p){return matchCycle(p,cycles)===String(cur.n);});
 var dup=duplicates(list), selected=list.filter(function(p){return usable(p)&&!dup.blocked[p.id];});
 var mins=selected.reduce(function(n,p){return n+(Number.isFinite(p.totalMinutes)?p.totalMinutes:0);},0),unknown=selected.filter(function(p){return !Number.isFinite(p.totalMinutes);}).length;
 var done=selected.filter(function(p){return p.status==='проведено';}).length;
 var count=selected.reduce(function(n,p){return n+(p.exercises||[]).length;},0),cov={};
 selected.forEach(function(p){tags(p).forEach(function(t){cov[t]=(cov[t]||0)+1;});});
 var chart=Object.entries(cov).sort(function(a,b){return b[1]-a[1]||a[0].localeCompare(b[0],'ru');}).map(function(a){return '<div class="tp-crow"><span>'+e(a[0])+'</span><b>'+a[1]+' / '+selected.length+'</b></div><div class="tp-bar"><i style="width:'+(100*a[1]/selected.length)+'%"></i></div>';}).join('');
 var rows=list.map(function(p){
   var ts=tags(p),excluded=!usable(p)||dup.blocked[p.id],ws=(p.warnings||[]).slice(),options=statuses.map(function(s){return '<option'+(s===p.status?' selected':'')+'>'+e(s)+'</option>';}).join('');
   if(p.correction)ws.unshift(p.correction);if(dup.blocked[p.id])ws.unshift('Совпадение даты и времени с другим планом. Выбери «не учитывать» для дубликата или уточни дату.');
   return '<div class="tp-row'+(excluded?' inactive':'')+'"><div class="tp-row-title"><div><b>'+e(toDate(p.date).slice(0,5))+'</b><div class="tp-small">'+e(p.time||'без времени')+' · №'+e(p.number)+'</div></div><div><b>'+e(p.totalMinutes==null?'—':p.totalMinutes+' мин')+'</b></div><div>'+ts.slice(0,3).map(function(t){return '<span class="tp-chip">'+e(t)+'</span>';}).join('')+(ts.length>3?'<span class="tp-chip">+'+(ts.length-3)+'</span>':'')+'</div><select data-tp-id="'+e(p.id)+'" aria-label="Статус тренировочного плана №'+e(p.number)+'">'+options+'</select></div>'+
   (ws.length?'<div class="tp-small" style="color:var(--warn);margin-top:4px">'+ws.map(e).join(' · ')+'</div>':'')+'<details><summary>Подробнее · '+(p.exercises||[]).length+' блоков</summary>'+details(p)+'</details></div>';
 }).join('');
 root.innerHTML='<div class="tp-top"><h2>Тренировочные планы</h2><span class="tp-chip">по PDF</span><span style="flex:1"></span><button type="button" class="btn sec sm" id="tp-reload">Обновить</button><button type="button" class="btn sec sm" id="tp-unslot">'+(unassigned?'К микроциклу '+e(cur.n):'Без цикла · '+missing.length)+'</button></div>'+
 '<div class="tp-small">'+(unassigned?'Планы вне заданных дат микроциклов. Привязка появится при создании соответствующего цикла.':'Плановая работа на микроцикл '+e(cur.n)+'. Исходные цели и отметки навыков не изменяются.')+'</div>'+
 '<div class="tp-stats"><div class="tp-stat"><b>'+list.length+'</b><small>PDF-планов в разделе</small></div><div class="tp-stat"><b>'+mins+' мин</b><small>плановая длительность'+(unknown?' · '+unknown+' без дл.':'')+'</small></div><div class="tp-stat"><b>'+count+'</b><small>блоков упражнений</small></div><div class="tp-stat"><b>'+done+' / '+selected.length+'</b><small>подтверждено проведённых</small></div></div>'+
 (dup.groups.length?'<div class="tp-warn">Нужно сверить '+dup.groups.length+' совпадений даты и времени. Не включены в итоги, пока не исключён лишний вариант.</div>':'')+
 '<div class="tp-error" id="tp-error"></div><div class="tp-layout"><div>'+(rows||'<div class="muted">Нет планов на эти даты.</div>')+'</div><div class="tp-cov"><h3>Направления работы</h3><div class="tp-small">Число учтённых планов с темой в задачах или названии упражнения, не количество выполнений. Один план — один учёт по теме.</div>'+(chart||'<p class="tp-small">Пока нет данных.</p>')+'<p class="tp-small">Точные отметки из справочника навыков вручную не меняются.</p></div></div>'+
 '<p class="tp-small">Длительность берётся из шапки PDF; расхождения с суммой блоков показаны отдельно. Проведение подтверждается тренером. Оригинальные PDF остаются на Mac.</p>';
 root.querySelector('#tp-reload').onclick=function(){cache=null;mount(cur,cycles,true);};
 root.querySelector('#tp-unslot').onclick=function(){unassigned=!unassigned;render(cur,cycles);};
 root.querySelectorAll('[data-tp-id]').forEach(function(sel){sel.onchange=function(){var id=sel.getAttribute('data-tp-id'),p=cache.find(function(p){return p.id===id;});if(!p)return;var old=p.status, next=sel.value;sel.disabled=true;call({a:'ptrainingstatus',id:id,status:next}).then(function(x){p.status=x.status;cachedAt=Date.now();if(root.isConnected)render(cur,cycles);}).catch(function(err){sel.value=old;sel.disabled=false;var box=root.querySelector('#tp-error');if(box)box.textContent='Не сохранилось: '+err.message;});};});
}
function mount(cur,cycles,keep){style();var key=String(cur.n);if(key!==currentKey&&!keep){unassigned=false;currentKey=key;}var serial=++active;var root=document.getElementById('tp-root');if(!root)return;
 if(cache&&Date.now()-cachedAt<60000){render(cur,cycles);return;}
 call({a:'ptrainingplans'}).then(function(res){if(serial!==active||!root.isConnected)return;cache=Array.isArray(res.plans)?res.plans:[];cachedAt=Date.now();render(cur,cycles);}).catch(function(err){if(serial!==active||!root.isConnected)return;root.innerHTML='<h2>Тренировочные планы</h2><div class="muted">Не удалось загрузить планы: '+e(err.message)+'. Остальные разделы работают независимо.</div><button class="btn sec sm" id="tp-retry">Повторить</button>';root.querySelector('#tp-retry').onclick=function(){mount(cur,cycles,true);};});
}
window.trainingPlansPanel=panel;window.mountTrainingPlans=mount;
window.trainingPlansTest={date:date,bounds:bounds,matchCycle:matchCycle,tags:tags,duplicates:duplicates};
})();
