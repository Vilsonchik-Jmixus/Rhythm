'use strict';
if(raw!=='ERROR'){
 if(!db.repo||/^vilsonchik-jmixus\/ritm(?:-releases)?$/i.test(db.repo))db.repo='Vilsonchik-Jmixus/Rhythm';
 db.users.forEach(upgrade);
 if(!db.users.length&&!window.demoMode){
  p=fresh('Мой профиль');upgrade(p)
 }
 plan()
}
render();
if(p?.autoWatch)readWatch(today(),true);
checkCoach();
if(p?.returnLesson)checkLesson();
offerTour();
if(p?.autoBalance)refreshBalance(true);
function writeFailure(){
 $('toast').hidden=true;$('writeProblem').hidden=false;
 $('shell').inert=$('shade').inert=true;
 $('retrySave').focus()
}
$('retrySave').addEventListener('click',()=>{
 if(!save())return;
 $('writeProblem').hidden=true;$('shade').inert=false;
 hide();render();toast('Изменения сохранены');offerTour(true)
});
$('cancelSave').addEventListener('click',()=>{
 if(confirm('Отменить несохранённые изменения и заново открыть дневник?'))location.reload()
});
