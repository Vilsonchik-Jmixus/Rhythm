'use strict'
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')

const today='2026-04-14',yesterday='2026-04-13'
const dayWith=study=>({food:[],moves:[],habits:{},study})
function oldProfile(){
 return {id:'old23',v2:1,setup23:true,name:'Тест 2.3',quiet:['22:00','08:00'],habits:[],visits:[],labs:[],messages:[],
  reminders:['11:00','18:00','09:00','18:30','21:00'].map((time,type)=>({time,type,on:false,days:'1234567'})),
  studies:[{id:'eng',name:'Испанский',goal:20},{id:'dev',name:'Рисование',goal:30}],
  days:{[today]:dayWith({eng:17,dev:21})}}
}
const database=u=>({active:u.id,users:[u]})
const entries=u=>Object.fromEntries(u.studies.map(h=>[h.name,h.id]))
async function renamed(browser,copy){
 const u=oldProfile()
 u.focus={id:'eng',date:today,duration:20,start:Date.parse('2026-04-14T09:05+03:00'),end:Date.parse('2026-04-14T09:25+03:00')}
 const {page,errors,click,field,submit,send,active,snap}=await createApp(browser,{width:copy?390:320,height:704,data:copy?undefined:database(u)})
 const run=f=>page.evaluate(f)
 try{
  if(copy){
   await page.evaluate(source=>{Ritm.transfer=(id,ignored,recover)=>{if(recover)transferResult(id,JSON.stringify(source))}},u)
   await click('recover');await field('password','тестовая копия');await submit('recover')
  }
  const first=await active()
  const {Испанский:es,Рисование:art}=entries(first)
  assert.ok(es&&art&&es!==art&&![es,art].some(id=>['eng','dev'].includes(id)))
  assert.deepEqual(first.days[today].study,{[es]:17,[art]:21})
  assert.deepEqual(first.studies.map(t=>[t.name,t.goal,t.studyReview]),[['Испанский',20,undefined],['Рисование',30,undefined]])
  assert.equal(first.focus?.id,copy?undefined:es)
  if(!copy)assert.equal(await run(()=>focusTitle()),'Испанский')
  await page.reload()
  assert.deepEqual(await run(()=>p.studies),first.studies)
  assert.deepEqual(await run(()=>[studyTitles().eng,studyTitles().dev]),['Английский','Программирование'])
  await run(()=>go('chat'))
  await send('Прошёл урок английского за 10 минут');await submit('lessonReport')
  await send('Писал код 25 минут')
  if(await page.locator('[data-act=saveReview]').count())await click('saveReview')
  const expected={[es]:17,[art]:21,eng:10,dev:25}
  assert.deepEqual((await active()).days[today].study,expected)
  assert.deepEqual(await run(()=>Object.fromEntries(weeklyStats().subjects.map(t=>[t.title,t.mins]))),
   {Испанский:17,Рисование:21,Английский:10,Программирование:25})
  assert.deepEqual(await run(()=>journalRows().filter(t=>t.category==='study').map(x=>x.title).sort()),
   ['Английский','Испанский','Программирование','Рисование'])
  await send('Что я сегодня изучал?')
  const reply=await run(()=>p.messages.at(-1).text)
  for(const s of ['Испанский · 17 мин','Рисование · 21 мин','Английский · 10 мин','Программирование · 25 мин'])assert.ok(reply.includes(s),reply)
  await run(()=>go('study'))
  assert.equal(await page.locator('[data-act^="reviewStudy:"]').count(),0)
  await click('edit:'+es)
  assert.equal(await run(()=>$('goal').elements.title.readOnly),false)
  await field('title','Испанский A2');await submit('goal')
  if(!copy){
   await click('finish')
   assert.deepEqual((await active()).days[today].study,{...expected,[es]:22})
   assert.equal((await active()).days[today].lessons.at(-1).topic,es)
  }
  await page.locator('[data-act="edit:'+es+'"]').evaluate(el=>el.scrollIntoView({block:'center'}))
  await snap(copy?'subjects-legacy-copy':'subjects-legacy-update')
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function archivedAndUndo(browser){
 const u=oldProfile()
 u.goalArchive={studies:[u.studies.shift()]}
 u.messages=[{id:'receipt',text:'',date:today,logged:'Английский · 10 мин',changes:[
   {s:today,id:'former1',type:'eng',prev:7,after:17},{s:today,id:'former2',type:'dev',prev:null,after:21}]}]
 const {page,errors,click,field,submit,send,active}=await createApp(browser,{data:database(u)})
 const run=f=>page.evaluate(f)
 try{
  const first=await active(),es=first.goalArchive.studies[0].id,art=first.studies[0].id
  assert.notEqual(es,'eng')
  assert.deepEqual(first.messages[0].changes.map(a=>a.studyId),[es,art])
  assert.deepEqual(await run(()=>Object.values(studyTitles(true)).includes('Испанский')),true)
  assert.deepEqual(await run(()=>Object.values(studyTitles()).includes('Испанский')),false)
  await run(()=>go('chat'))
  await send('Прошёл урок английского за 10 минут');await submit('lessonReport')
  await click('undoLog:receipt')
  assert.deepEqual((await active()).days[today].study,{[es]:7,eng:10})
  await run(()=>go('study'));await click('newStudy')
  await field('title','Испанский');await field('goal',20);await submit('goal')
  assert.equal(entries(await active()).Испанский,es)
  await page.reload()
  assert.equal((await active()).studies.length,2)
  assert.deepEqual(await run(()=>day().study),{[es]:7,eng:10})
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function mixed(browser){
 const u=oldProfile()
 u.ready3=true;u.firstDay=yesterday
 u.days[yesterday]=dayWith({eng:9,dev:6})
 u.days[today].study={eng:27,dev:46}
 u.tasks=[
  {id:'course1',title:'Английский',subject:'eng',kind:'duo',state:'done',logged:10,mins:10,day:today,time:'08:00',lessonReceipt:'token'},
  {id:'course2',title:'Английский',subject:'eng',kind:'duo',state:'todo',mins:10,day:today,time:'17:00',remind:true}]
 u.messages=[{id:'log1',text:'',date:today,logged:'Программирование · 25 мин',changes:[{s:today,id:'code1',type:'dev',prev:21,after:46}]},
  {id:'log2',text:'',date:today,logged:'Английский · 10 мин',changes:[{s:today,id:'course1',type:'lessonReport',topic:'eng',mins:10,prev:17,token:'token',previous:null}]}]
 u.days[today].lessons=[
  {id:'tracked1',topic:'eng',amount:10,source:'course1'},{id:'code1',topic:'dev',amount:25,source:'chat'},
  {id:'timer1',topic:'eng',amount:7,source:'timer'}]
 const {page,errors,click,field,submit,active,snap}=await createApp(browser,{width:320,height:627,data:database(u)})
 const run=f=>page.evaluate(f)
 try{
  const first=await active(),{Испанский:es,Рисование:art}=entries(first)
  assert.deepEqual(first.tasks,u.tasks)
  assert.deepEqual(first.messages,u.messages)
  assert.deepEqual(first.days[today].study,{eng:10,dev:25,[es]:17,[art]:21})
  assert.deepEqual(first.days[today].lessons.map(l=>l.topic),['eng','dev',es])
  await run(()=>{document.documentElement.style.fontSize='135%';go('study')})
  await click('reviewStudy:'+es)
  assert.match(await page.innerText('#sheet'),/Испанский.*Английский/)
  assert.ok(await run(()=>$('sheet').scrollWidth<=$('sheet').clientWidth+1))
  await snap('subjects-review-320')
  await click('hide')
  assert.deepEqual(await active(),first)
  // A new timer should not be transferred with historical minutes.
  await page.selectOption('#focus [name=topic]',es);await field('duration',3);await submit('focus')
  await run(()=>{window.extraTime+=181000});await click('finish')
  await page.reload();await run(()=>go('study'))
  await click('reviewStudy:'+es);await page.selectOption('#reviewDay',today);await click('moveStudy:'+es)
  let now=await active()
  assert.deepEqual(now.days[today].study,{eng:27,dev:25,[es]:3,[art]:21})
  assert.deepEqual(now.days[yesterday].study,{[es]:9,[art]:6})
  assert.deepEqual(now.days[today].lessons.map(l=>l.topic),['eng','dev','eng',es])
  assert.deepEqual(now.tasks,u.tasks)
  await click('reviewStudy:'+es);await click('keepStudy:'+es)
  await click('minutes:'+art);await field('minutes',12);await submit('study')
  await click('reviewStudy:'+art);await click('moveStudy:'+art)
  now=await active()
  assert.deepEqual(now.days[today].study,{eng:27,dev:25,[es]:3,[art]:12})
  assert.deepEqual(now.days[yesterday].study,{[es]:9,dev:6})
  assert.ok(now.studies.every(h=>!h.studyReview))
  await page.reload();await run(()=>go('chat'))
  await click('undoLog:log1');await click('undoLog:log2')
  now=await active()
  assert.equal(now.days[today].study.eng,17)
  assert.equal(now.days[today].study.dev||0,0)
  assert.equal(now.days[today].study[art],12)
  assert.equal(now.days[today].study[es],3)
  assert.deepEqual(now.tasks,[u.tasks[1]])
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function aliases(browser){
 const u=oldProfile()
 u.studies[0].name=' English ';u.studies[1].name='Шахматы'
 u.days[today].study.chess=12
 const {page,errors,active}=await createApp(browser,{data:database(u)})
 try{
  const first=await active(),id=first.studies[1].id
  assert.equal(first.studies[0].id,'eng')
  assert.ok(id!=='dev'&&id!=='chess')
  assert.deepEqual(first.days[today].study,{eng:17,[id]:21,chess:12})
  await page.reload()
  assert.deepEqual(await page.evaluate(()=>p.studies),first.studies)
  assert.deepEqual(await page.evaluate(()=>restoreProfile(JSON.parse(JSON.stringify(p)),false).studies),first.studies)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function archivedMixed(browser){
 const u=oldProfile()
 u.ready3=true;u.firstDay=yesterday
 u.goalArchive={studies:[u.studies.shift()]}
 u.days[yesterday]=dayWith({eng:12})
 u.days[today].study={eng:17,dev:0}
 u.messages=[{id:'oldlog',date:today,text:'',logged:'Английский · 10 мин',changes:[
  {s:today,id:'former1',type:'eng',prev:7,after:17}]}]
 const {page,errors,click,active}=await createApp(browser,{data:database(u)})
 const run=f=>page.evaluate(f)
 try{
  const first=await active(),es=first.goalArchive.studies[0].id,art=first.studies[0].id
  assert.deepEqual(first.days[today].study,{[es]:17,[art]:0})
  const restored=await run(()=>restoreProfile(JSON.parse(JSON.stringify(p)),false))
  assert.deepEqual(restored.goalArchive,first.goalArchive)
  await run(()=>go('study'))
  assert.doesNotMatch(await page.innerText('#page'),/Испанский/)
  await click('goalArchive:studies');await click('archivedStudy:'+es);await click('reviewStudy:'+es)
  await run(()=>{window.confirm=()=>false})
  await click('moveStudy:'+es)
  assert.deepEqual(await active(),first)
  await run(()=>{window.confirm=()=>true})
  await click('moveStudy:'+es)
  const moved=await active()
  assert.deepEqual(moved.days[today].study,{eng:17,[art]:0})
  assert.deepEqual(moved.days[yesterday].study,{eng:12})
  assert.equal(moved.goalArchive.studies[0].id,es)
  assert.equal(moved.messages[0].changes[0].studyId,'eng')
  await run(()=>go('chat'));await click('undoLog:oldlog')
  assert.deepEqual((await active()).days[today].study,{eng:7,[art]:0})
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const browser=await launch()
 try{
  await renamed(browser,false);await renamed(browser,true);console.log('PASS 2.3 renamed subjects on update and import')
  await archivedAndUndo(browser);console.log('PASS restored archived subject and 2.3 undo')
  await mixed(browser);console.log('PASS 3.x linked minutes, manual edits, timer, choices and undo')
  await aliases(browser);console.log('PASS built-in aliases and separate goals')
  await archivedMixed(browser);console.log('PASS private archived review, cancel, transfer all and undo')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
