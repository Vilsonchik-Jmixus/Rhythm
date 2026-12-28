'use strict';
if(raw!=='ERROR'){
 if(!db.repo||/^vilsonchik-jmixus\/ritm(?:-releases)?$/i.test(db.repo))db.repo='Vilsonchik-Jmixus/Rhythm';
 let newIds=false;
 db.users.forEach(user=>{
  if(scheduleIds(user)||allStudyGoals(user).some(renamedStudy))newIds=true;
  upgrade(user)
 });
 if(!db.users.length&&!window.demoMode){
  p=fresh('Мой профиль');upgrade(p)
 }
 if(newIds)save();else plan()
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
 if($('codePractice')?.lesson&&$('practiceHome')?.hidden){leaveCodePractice();toast('Прогресс сохранён');return}
 hide();render();toast('Изменения сохранены');offerTour(true)
});
$('cancelSave').addEventListener('click',()=>{
 if(confirm('Отменить несохранённые изменения и заново открыть дневник?'))location.reload()
});
