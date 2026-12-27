
'use strict';
let tour=null;
let tourFrame=0;
const tourVersion=1;

// Spotlight actual controls. The app underneath stays inert during the tour.
function offerTour(onboarding=false){
 if(!p||window.demoMode||needsSetup()||planner||tour||!zHidden()||!$('writeProblem').hidden||
  db.tourVersion>=tourVersion||draft||pending||voicePending||p.returnLesson||!Ritm.active?.()||!onboarding&&tab!=='today')return;
 startTour()
}
function startTour(manual=false){
 if(!p||tour||planner||voicePending||!$('writeProblem').hidden||window.demoMode)return;
 hide();
 tour={manual,step:0,tab,date,parent:parentTab,y:window.scrollY,filter:journalFilter};
 const layer=document.createElement('section');
 layer.id='tour';
 layer.setAttribute('role','dialog');
 layer.setAttribute('aria-modal','true');
 layer.setAttribute('aria-labelledby','tourTitle');
 layer.setAttribute('aria-describedby','tourBody');
 layer.innerHTML='<div id="tourSpot" aria-hidden="true"></div><article id="tourCard"></article>';
 document.body.append(layer);
 layer.addEventListener('click',e=>{
  const action=e.target.closest('button')?.dataset.tour;
  if(action==='next')tour.step<4?showTourStep(tour.step+1):endTour();
  if(action==='back')tourBack();
  if(action==='skip')endTour()
 });
 document.body.classList.add('in-tour');
 $('shell').inert=true;
 showTourStep(0)
}
function showTourStep(step){
 if(!tour)return;
 tour.step=step;date=today();tab=['today','today','agenda','journal','today'][step];
 journalFilter='all';render();window.scrollTo(0,0);
 const food=document.querySelector('.tracker-row [data-act="meal"]')?.closest('.tracker-row');
 const tasks=plannedTasks(date);
 const first=p.focus?'Таймер уже идёт. Здесь можно сделать паузу и сохранить результат.':
  nextPlanned(date)?'Здесь ближайшее дело. Нажми большую кнопку, чтобы начать, а на три точки — чтобы изменить время.':
  tasks.some(t=>t.state==='done')?'Здесь можно подвести итоги дня. Чтобы добавить дело, нажми на три точки.':
  p.dayPlans[date]?.rest?'Ты оставил день без дел. На главной можно сделать запись, а через три точки — поменять план.':
  'Нажми «Собрать с Рифом». Подберём дела под твоё время и силы.';
 const steps=[
  ['.main-cover','Сегодня',first,'welcome'],
  food?[food,'Еда и трекеры','Строка открывает питание за день. Нажми плюс справа, чтобы записать блюдо.','study']:
   ['[data-act="trackers"]','Мои трекеры','Нажми на ползунки и выбери, что показывать на главной. Например, питание, сон и воду.','study'],
  ['#top [data-act="addPlan"]','План','Внизу — вкладка «План». Плюс вверху добавит урок Duolingo, дело или напоминание.','study'],
  ['#page [data-act="note"]','Дневник','Здесь собраны записи за день. Нажми «Личная заметка», чтобы записать мысль и выбрать время напоминания.','listen'],
  ['#bar [data-act="quickVoice"]','Скажи или напиши','Нажми на микрофон для диктовки. Чтобы написать мне, выбери «Поговорить» на главной.','joy']
 ];
 const [selector,title,copy,pose]=steps[step];
 tour.target=typeof selector==='string'?document.querySelector(selector):selector;
 if(!tour.target)tour.target=$('top');
 const card=$('tourCard');
 card.innerHTML=`<div class="tour-line">
  <span class="overline">Риф　/　${step+1} из 5</span>
  <div class="tour-dots" aria-hidden="true">${steps.map((s,i)=>'<i class="'+(step===i?'current':step>i?'past':'')+'"></i>').join('')}</div>
  ${step===4?'':'<button type="button" class="ghost" data-tour="skip">Пропустить</button>'}
 </div>
 <div class="tour-copy"><div class="flex">
  <h2 tabindex="-1" id="tourTitle">${title}</h2><p id="tourBody">${copy}</p>
 </div>${reef(pose,'tour-pet')}</div>
 <div class="tour-line actions">
  ${step?'<button type="button" class="outline" aria-label="Назад" data-tour="back">'+ic('prev')+'</button>':''}
  <button type="button" class="action flex" data-tour="next">${step===4?'Готово':'Дальше '+ic('arrow')}</button>
 </div>`;
 card.scrollTop=0;card.style.visibility='hidden';
 positionTour();
 $('tourTitle').focus({preventScroll:true});
 queueTourLayout();
 if(document.fonts?.ready)document.fonts.ready.then(queueTourLayout)
}
function queueTourLayout(){
 if(!tour)return;
 cancelAnimationFrame(tourFrame);
 tourFrame=requestAnimationFrame(positionTour)
}
function positionTour(){
 if(!tour)return;
 if(!tour.target?.isConnected){showTourStep(tour.step);return}
 let target=tour.target;
 const card=$('tourCard'),spot=$('tourSpot');
 const height=window.visualViewport?.height||innerHeight;
 const width=document.documentElement.clientWidth;
 const edge=height<420?8:12,gap=height<420?10:18,rim=4;
 if(tour.step===0){
  const cover=document.querySelector('.main-cover');
  card.style.maxHeight='';
  if(cover)target=tour.target=cover.offsetHeight+card.scrollHeight+2*gap+2*edge+12>height?
   cover.querySelector('.start-cta')||cover:cover
 }
 const bar=$('bar').getBoundingClientRect();
 const inBar=$('bar').contains(target);
 const belowLimit=inBar?height:Math.min(height,bar.top||height);
 card.style.maxHeight='';
 let box=target.getBoundingClientRect();
 const topSide=box.top-2*edge-gap,botSide=height-box.bottom-gap-edge;
 const cardH=Math.min(card.scrollHeight+2,height-2*edge);
 if(!inBar&&(box.bottom>belowLimit-8||box.top<edge||Math.max(topSide,botSide)<cardH)){
  const preferred=height-cardH-2*gap>box.height?edge+4:Math.max(edge+4,belowLimit-box.height-14);
  const desired=box.top+window.scrollY-preferred;
  window.scrollTo({top:Math.max(0,desired),behavior:'instant'});
  box=target.getBoundingClientRect()
 }
 const left=Math.max(5,box.left-rim),right=Math.min(width-5,box.right+rim);
 const top=Math.max(5,box.top-rim),bottom=Math.min(height-5,belowLimit,box.bottom+rim);
 spot.style.left=left+'px';spot.style.top=top+'px';
 spot.style.width=right-left+'px';spot.style.height=Math.max(0,bottom-top)+'px';
 spot.style.borderRadius=(tour.step===4||tour.step===2?'50%':tour.step===0?'26px':'18px');
 const above=top-edge-gap,below=height-bottom-edge-gap;
 let placeBelow=below>=cardH||below>=above;
 const max=Math.min(height-2*edge,Math.max(64,placeBelow?below:above));
 card.style.maxHeight=max+'px';
 const y=placeBelow?bottom+gap:top-gap-card.offsetHeight;
 card.style.top=Math.max(edge,Math.min(height-edge-card.offsetHeight,y))+'px';
 card.style.visibility='';
}
function tourBack(){if(tour?.step)showTourStep(tour.step-1);else endTour()}
function endTour(){
 if(!tour)return;
 const state=tour;tour=null;cancelAnimationFrame(tourFrame);
 $('tour')?.remove();document.body.classList.remove('in-tour');$('shell').inert=false;
 tab=state.tab;date=tab==='today'?today():state.date;parentTab=state.parent;journalFilter=state.filter;
 const newTour=!(db.tourVersion>=tourVersion);
 db.tourVersion=tourVersion;
 render();window.scrollTo(0,state.y);
 if(newTour&&!save())return;
 if(state.manual)settings()
}
if(typeof window!=='undefined'){
 window.addEventListener('resize',queueTourLayout);
 window.visualViewport?.addEventListener('resize',queueTourLayout);
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
   if(tour||!zHidden()){e.preventDefault();rhythmBack()}
  }
 })
}
