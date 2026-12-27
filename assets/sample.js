'use strict';

// The Android demo opens in a separate WebView without a bridge to the phone.
window.demoMode=location.hash==='#demo'&&!window.Ritm;
if(window.demoMode){
 window.Ritm={load:()=>'',save:()=>true,plan:()=>{},allowed:()=>false,connected:()=>false,active:()=>true};
 const readOnly=new Set(['go','main','backHome','hub','hide','goals','week','metric','settings','alerts','learn','year','quit','mood','body','survey','guide','projectList','projectView','foodTab','task','note','meal','showDish','recipe','habitPicker','waterPanel','sleepPanel','moveDay','today','setDay','journalFilter','filterType','chatTools','pet','coffeePanel','duo','trackers','addPlan','reefSettings','coaching','habitStats','stats','summary','newTask','focusPanel','taskInfo','foodDetails']);
 document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button||readOnly.has((button.dataset.act||'').split(':')[0]))return;
  e.preventDefault();e.stopImmediatePropagation();
  toast('Это пример с вымышленными данными. Для действий вернись в свой профиль.')
 },true);
 document.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation()},true);
 document.addEventListener('focusin',e=>{if(e.target.matches('input,textarea,select'))e.target.blur()});
 window.addEventListener('load',()=>{
  const u=fresh('Демо');u.ready3=true;u.setup23=true;u.guide21=true;u.still=false;
  db.users.push(u);db.tourVersion=1;login(u.id);
  u.target=2000;u.macros=[100,65,250];u.dialogue=false;
  u.trackers=['food','sleep','study','habits','water'];
  u.habits=[{name:'Читать перед сном',id:'reading'},{name:'Прогулка',id:'walk'}];
  u.workProjects=[{id:'course',title:'Приложение для учёбы',goal:'Собрать первый экран',done:false}];
  u.tasks=[
   {id:uid(),kind:'duo',subject:'chess',title:'Шахматы',day:today(),time:'13:15',mins:10,state:'todo',pin:true,remind:true,detail:'Один урок в Duolingo'},
   {id:uid(),kind:'project',title:'Набросать форму входа',day:today(),time:'19:00',mins:15,state:'todo',projectId:'course',detail:'Второй экран'}
  ];
  u.notes=[{id:uid(),day:today(),title:'Идея для проекта',text:'Начать с одного экрана. Сначала нарисовать его на бумаге.',time:'09:45',pinned:true,reminder:today()+'T18:45'}];
  u.menus={[today()]:exampleBasket()};
  for(let i=0;i<7;i++){
   const d=day(shift(today(),-i));
   d.sleep=[7.5,8,7.2,6.8,7.3,8.2,7.7][i];
   d.steps=[4280,8110,6200,5500,9240,6530,8870][i];
   d.water=[800,1100,700,1100,1450,900,1200][i];
   d.study[i%2?'eng':'dev']=[15,20,10,15,30,25,15][i];
   d.study[['music','math','chess'][i%3]]=i%2?7:10;
   d.habits.walk='yes';if(i&&i!==2)d.habits.reading='yes'
  }
  day().food=[
   {title:'Овсянка с творогом',meal:'Завтрак',time:'08:15',k:410,m0:22,m1:14,m2:49,id:uid()},
   {title:'Рыба с картофелем и салатом',meal:'Обед',time:'12:45',k:496,m0:29,m1:20,m2:50,id:uid()}
  ];
  u.messages=[{mine:true,text:'Что у меня сегодня?',date:today()},{text:dailyAnswer({day:today(),type:'tasks'}),summary:'tasks',summaryDay:today(),date:today(),id:uid()}];
  document.body.classList.add('demo');
  render();
  document.title='Rhythm · демо'
 })
}
