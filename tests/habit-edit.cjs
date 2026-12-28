'use strict'
const assert=require('node:assert/strict')
const {createApp,launch}=require('./webview.cjs')
const today='2026-04-14'
const privateNote='После <em>дороги</em> & работы · только в дневнике'

async function exercise(browser,width,large,kind,unit){
 const {page,click,field,submit,dialogs,errors,active,snap}=await createApp(browser,{width,height:width===320?627:792})
 const run=f=>page.evaluate(f)
 const items=async()=>((await active()).days[today]?.uses||[])
 const current=async id=>(await items()).find(x=>x.id===id)
 const status=async expected=>{
  assert.equal(await page.getAttribute('.habit-day','data-status'),expected)
  assert.equal(await run(()=>habitDayStatus(day(),quitMode)),expected)
 }
 const check=async name=>{
  const problems=await page.evaluate(enlarge=>{
   const host=$('sheet'),issues=[]
   if(enlarge){
    const sizes=[...host.querySelectorAll('*:not([data-scaled])')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
    for(const [el,size] of sizes){el.style.setProperty('font-size',size*1.35+'px','important');el.dataset.scaled='1'}
   }
   if(host.scrollWidth>host.clientWidth+1)issues.push(host.id)
   for(const el of host.querySelectorAll('button,h2,h3,small,label,p,strong,b,summary,select,input,textarea')){
    const rect=el.getBoundingClientRect()
    if(rect.width&&(rect.left< -2||rect.right>innerWidth+2||el.tagName==='BUTTON'&&el.scrollWidth>el.clientWidth+2))
     issues.push(el.dataset.act||el.className||el.tagName)
   }
   return issues
  },large)
  assert.deepEqual(problems,[],name)
  await snap('habit-edit-'+width+(large?'-135-':'-')+name)
 }
 const valid=()=>run(()=>$('habitEdit').checkValidity())
 const keys=()=>run(()=>[...new FormData($('habitEdit')).keys()])
 try{
  await click('later');await click('go:chat');await click('habitPicker');await click('quit:'+kind)
  if(kind==='vape')await click('unit:puffs')
  await status('none')
  assert.equal(await page.innerText('.habit-day strong'),'Нет данных')
  assert.match(await page.innerText('.habit-volume'),/Нет данных/)
  assert.equal(await run(()=>habitStats(quitMode).recorded),0)
  await check('empty')
  await click('purchase');await field('paid',110.55);await field('at','08:20');await submit('consumeForm')
  const purchase=(await items())[0]
  await status('none')
  await click('editUse:'+purchase.id)
  assert.deepEqual(await keys(),['at','paid','memo'])
  assert.match(await page.innerText('.habit-edit-heading'),/Только покупка/)
  await check('purchase')
  for(const price of ['',0,-3,1.005,1000001]){
   await field('paid',price);assert.equal(await valid(),false)
  }
  await field('paid',120.32);await field('at','23:59');await submit('habitEdit')
  assert.deepEqual(await current(purchase.id),purchase)
  await field('at','07:59');await field('memo',privateNote);await submit('habitEdit')
  assert.deepEqual(await current(purchase.id),{...purchase,at:today+'T07:59',paid:120.32,note:privateNote})
  assert.equal(await run(()=>habitBy(quitMode)),undefined)
  const report=await run(()=>habitStats(quitMode))
  assert.deepEqual([report.recorded,report.amounts,report.cost,report.urges],[0,[],120.32,0])
  await status('none')
  await click('clean');await status('yes')
  assert.equal(await page.innerText('.habit-day strong'),'Без употребления')
  await check('clean')
  await click('consume');await field('count',5);await field('at','08:30');await field('paid',10.25);await submit('consumeForm')
  const original=(await items())[1]
  assert.equal(original.priorMark,'yes')
  assert.equal(original.unit,unit)
  await status('no')
  if(kind==='vape')await click('unit:ml')
  assert.match(await page.innerText('.habit-day strong'),/^5 /)
  await click('editUse:'+original.id)
  assert.deepEqual(await keys(),['count','at','paid','memo'])
  assert.equal(await page.inputValue('#habitEdit [name=count]'),'5')
  assert.equal(await page.inputValue('#habitEdit [name=paid]'),'10.25')
  assert.equal(await page.inputValue('#habitEdit [name=at]'),'08:30')
  await check('count')
  for(const n of ['',0,-1,0.5,100001]){
   await field('count',n);assert.equal(await valid(),false)
  }
  await field('count',1);await field('at','06:15');await field('paid',4.98);await field('memo',privateNote)
  await submit('habitEdit')
  const corrected={...original,at:today+'T06:15',n:1,paid:4.98,note:privateNote}
  assert.deepEqual(await current(original.id),corrected)
  await status('no')
  assert.equal(await page.locator('.habit-edit-row').first().getAttribute('data-act'),'editUse:'+purchase.id)
  assert.match(await page.innerText('.habit-day strong'),/^1 /)
  assert.equal(await run(()=>habitStats(quitMode).recorded),1)
  assert.equal(Math.round(await run(()=>habitStats(quitMode).cost)*100),12530)
  assert.match(await page.textContent('#sheet details:last-child'),/Покупка · 120,32 .*Расход · 4,98/)
  assert.equal(await page.locator('.habit-record em').count(),0)
  assert.match(await page.innerText('.habit-edit-row >> nth=1'),/<em>дороги<\/em>/)
  await check('records')
  // Two episodes can be removed in either order. The earlier explicit mark survives.
  await click('one')
  const second=(await items())[2]
  if(kind==='vape'){
   await click('unit:sessions')
   await click('editUse:'+second.id)
   await field('count',0.05);assert.equal(await valid(),false)
   await field('count',0.3);await submit('habitEdit')
   assert.deepEqual(await current(second.id),{...second,n:0.3,unit:'ml'})
   assert.deepEqual(await run(()=>habitStats(quitMode).amounts),[{unit:'puffs',n:1},{unit:'ml',n:0.3}])
   for(const selector of ['.habit-day','.habit-volume']){
    const detail=await page.innerText(selector)
    assert.match(detail,/1 затяжка/);assert.match(detail,/0,3 мл/);assert.doesNotMatch(detail,/0 сеанс/)
   }
   await check('units')
  }
  const [a,b]=large?[second,original]:[original,second]
  await click('delUse:'+a.id);await status('no')
  await click('delUse:'+b.id);await click('restoreUse:'+b.id);await status('yes')
  assert.equal((await items()).length,1)
  await click('urge');await field('urge',8);await click('pauseReef')
  await run(()=>extraTime+=7000);await click('pauseEnd');await field('after',0);await submit('pauseForm')
  const pair=(await items())[1]
  await click('editUse:'+pair.id)
  assert.deepEqual(await keys(),['urge','after','at','memo'])
  assert.deepEqual(await page.locator('#habitEdit output').allInnerTexts(),['8','0'])
  await field('urge',6);await field('after',4);await field('at','08:03');await field('memo',privateNote)
  assert.deepEqual(await page.locator('#habitEdit output').allInnerTexts(),['6','4'])
  assert.equal(await page.getAttribute('#afterScale','aria-valuetext'),'4 из 10')
  await check('pause');await submit('habitEdit')
  assert.deepEqual(await current(pair.id),{...pair,urge:6,pause:{...pair.pause,after:4},at:today+'T08:03',note:privateNote})
  assert.deepEqual(await run(()=>habitStats(quitMode).pauses),{count:1,before:6,after:4})
  await status('yes')
  await click('urge');await field('urge',5);await submit('urgeForm')
  const single=(await items())[2]
  await click('editUse:'+single.id)
  assert.deepEqual(await keys(),['urge','at','memo'])
  await field('urge',1);await submit('habitEdit')
  assert.deepEqual(await current(single.id),{...single,urge:1})
  assert.equal(await run(()=>habitStats(quitMode).urges),2)
  await click('hide');await click('backHome');await click('main:journal')
  assert.match(await page.innerText('.timeline'),/6 → 4 из 10/)
  await click('editUse:'+pair.id)
  assert.equal(await page.inputValue('#habitEdit textarea'),privateNote)
  await check('journal')
  await field('memo','');await field('after',0);await submit('habitEdit')
  assert(await run(()=>$('shade').hidden&&tab==='journal'))
  assert.equal((await current(pair.id)).note,'')
  assert.match(await page.innerText('.timeline'),/6 → 0 из 10/)
  await click('editUse:'+pair.id);await field('memo','Черновик')
  await run(()=>{window.realConfirm=window.confirm;window.confirm=()=>false})
  await click('openUseTracker');await click('cancelUseEdit')
  assert.equal(await page.inputValue('#habitEdit textarea'),'Черновик')
  await run(()=>window.confirm=window.realConfirm)
  await click('openUseTracker');assert.match(dialogs.at(-1),/без сохранения/)
  assert.equal((await current(pair.id)).note,'')
  await status('yes')
  await click('habitCoach:'+kind)
  assert.equal(await run(()=>draft),'')
  assert(!(await page.textContent('#habitReview')).includes(privateNote))
  assert(!JSON.stringify(await run(()=>({draft,sent,timerList,messages:p.messages}))).includes(privateNote))
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

async function receipts(browser){
 const {page,click,field,submit,dialogs,errors,active,read,send}=await createApp(browser)
 const run=f=>page.evaluate(f)
 const savedDay=async()=>(await active()).days[today]
 const saveMessage=async text=>{
  await send(text);await click('saveReview')
  const m=(await active()).messages.at(-1)
  assert(m.changes?.length,text)
  return m
 }
 try{
  await click('later');await click('go:chat');await click('habitPicker');await click('quit:smoke')
  await click('clean');await click('hide')
  // Merely opening an entry or saving the same values leaves the original undo intact.
  const single=await saveMessage('Выкурил 2 сигареты')
  const action=single.changes[0]
  await run(()=>go('journal'));await click('editUse:'+action.id);await field('count',2)
  await submit('habitEdit')
  assert.deepEqual((await active()).messages.at(-1),single)
  await run(()=>go('chat'));await click('undoLog:'+single.id)
  assert.equal((await savedDay()).habits[action.h],'yes')
  assert.equal((await savedDay()).uses.length,0)
  // In 2.3 the only copy of the pre-use mark is in the old receipt.
  const mixed=await saveMessage('Выкурил 5 сигарет и выпил 200 мл воды')
  const use=mixed.changes.find(x=>x.type==='smoke')
  assert.equal(mixed.changes.length,2)
  assert.equal(use.prev,'yes')
  await run(()=>{
   const e=day().uses[0]
   delete e.priorHabit;delete e.priorMark
   save();go('journal')
  })
  await click('editUse:'+use.id);await field('count',1);await field('memo',privateNote)
  await run(()=>window.failSave=true);await submit('habitEdit')
  assert(await page.isVisible('#writeProblem'))
  assert.equal((await savedDay()).uses[0].n,5)
  assert.deepEqual((await active()).messages.at(-1),mixed)
  await run(()=>window.failSave=false);await page.click('#retrySave')
  const corrected=(await savedDay()).uses[0]
  assert.deepEqual([corrected.id,corrected.n,corrected.note,corrected.priorHabit,corrected.priorMark],
   [use.id,1,privateNote,use.h,'yes'])
  assert.deepEqual((await active()).messages.at(-1).changes,mixed.changes.map(x=>x.id===use.id?{...x,replaced:true}:x))
  await page.reload();await run(()=>go('chat'))
  assert.match(await page.innerText('#page'),/Запись о привычке изменена/)
  assert(!(await page.innerText('#page')).includes(privateNote))
  await click('undoLog:'+mixed.id)
  assert.match(dialogs.at(-1),/только остальные/)
  const dayAfterUndo=await savedDay()
  assert.deepEqual(dayAfterUndo.uses,[corrected])
  assert.equal(dayAfterUndo.water,undefined)
  assert.equal(dayAfterUndo.habits[use.h],'no')
  await run(()=>quit('smoke'));await click('delUse:'+use.id);await click('restoreUse:'+use.id)
  assert.equal((await savedDay()).habits[use.h],'yes')
  // Two legacy entries can share one receipt. Its second 'no' belonged to
  // the first entry, not to the user's choice before the day was logged.
  await run(()=>{
   localEntry('Две записи за день',[{type:'smoke',amount:3},{type:'smoke',amount:2}])
   for(const e of day().uses){delete e.priorHabit;delete e.priorMark}
   save();go('journal')
  })
  const twins=(await active()).messages.at(-1),second=twins.changes[1]
  assert.deepEqual(twins.changes.map(x=>x.prev),['yes','no'])
  await click('editUse:'+second.id);await field('count',1);await submit('habitEdit')
  await run(()=>go('chat'));await click('undoLog:'+twins.id)
  assert.deepEqual((await savedDay()).uses.map(e=>[e.id,e.priorMark,e.n]),[[second.id,'yes',1]])
  await run(()=>quit('smoke'));await click('delUse:'+second.id);await click('restoreUse:'+second.id)
  assert.equal((await savedDay()).habits[use.h],'yes')
  // Deleting the earlier legacy event first preserves the known mark, too.
  await run(()=>{
   localEntry('Две старые записи',[{type:'smoke',amount:3},{type:'smoke',amount:2}])
   for(const e of day().uses){delete e.priorHabit;delete e.priorMark}
   save();quit('smoke')
  })
  const [before,after]=(await savedDay()).uses
  await click('delUse:'+before.id)
  assert.equal((await savedDay()).uses[0].priorMark,'yes')
  await click('delUse:'+after.id);await click('restoreUse:'+after.id)
  assert.equal((await savedDay()).habits[use.h],'yes')
  // Editing a manual entry must never disable undo for a distinct chat entry.
  await click('one')
  const manual=(await savedDay()).uses[0]
  await click('hide')
  const other=await saveMessage('Выкурил 3 сигареты')
  await run(()=>go('journal'));await click('editUse:'+manual.id);await field('count',2);await submit('habitEdit')
  await run(()=>go('chat'));await click('undoLog:'+other.id)
  assert.deepEqual((await savedDay()).uses,[{...manual,n:2}])
  await run(()=>quit('smoke'));await click('delUse:'+manual.id);await click('restoreUse:'+manual.id)
  assert.equal((await savedDay()).habits[use.h],'yes')
  // An old craving marker carries no initial score. It may stay that way.
  await run(()=>localEntry('Тяга',[{type:'craving',amount:0}]))
  const urgeReceipt=(await active()).messages.at(-1),urge=(await savedDay()).uses[0]
  await run(()=>go('journal'));await click('editUse:'+urge.id)
  assert.equal(await page.inputValue('#habitEdit select'),'')
  await field('at','06:40');await submit('habitEdit')
  assert.deepEqual((await savedDay()).uses[0],{...urge,at:today+'T06:40'})
  await click('editUse:'+urge.id);await page.selectOption('#habitEdit select','7')
  await submit('habitEdit')
  const rated=(await savedDay()).uses[0]
  assert.deepEqual([rated.urge,rated.n,rated.pause,rated.paid],[7,0,undefined,0])
  await run(()=>go('chat'))
  assert.equal(await page.locator('[data-act="undoLog:'+urgeReceipt.id+'"]').count(),0)
  await page.evaluate(id=>undoEvents(id),urgeReceipt.id)
  assert.deepEqual((await savedDay()).uses,[rated])
  // Keep the original precision and ID from a legacy chat when editing another field.
  await run(()=>localEntry('0,01 мл жидкости',[{type:'vape',amount:0.01,unit:'ml'}]))
  const tiny=(await savedDay()).uses[1]
  await run(()=>quit('vape'))
  assert.equal(await page.innerText('.habit-day strong'),'0,01 мл')
  await click('editUse:'+tiny.id);await field('memo',privateNote);await submit('habitEdit')
  assert.deepEqual((await savedDay()).uses[1],{...tiny,note:privateNote})
  const source=await active()
  await click('hide');await run(()=>window.transferResult(p.id,JSON.stringify(p)))
  const copy=await active()
  assert.notEqual(copy.id,source.id)
  assert.deepEqual(copy.days[today].uses,source.days[today].uses)
  assert.deepEqual(copy.messages,source.messages)
  await run(()=>go('journal'));await click('editUse:'+tiny.id)
  await field('count','0.2');await field('memo','Только в копии');await submit('habitEdit')
  assert.equal((await savedDay()).uses[1].n,0.2)
  const original=(await read()).users.find(u=>u.id===source.id)
  assert.deepEqual(original.days[today].uses,source.days[today].uses)
  assert.equal(original.days[today].uses[1].note,privateNote)
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

async function datesAndGaps(browser){
 const {page,click,field,submit,errors,active}=await createApp(browser)
 const run=f=>page.evaluate(f)
 try{
  await click('later')
  await run(()=>{
   const h=ensureHabit('smoke')
   const entry={kind:'smoke',unit:'cigs',n:0,paid:0,urge:0}
   day().habits[h.id]='skip'
   day(shift(date,-1)).habits[h.id]='no'
   day(shift(date,-2)).habits[h.id]='yes'
   for(const [offset,fields] of [[3,{paid:10.45}],[4,{urge:6.5}],[6,{n:3}],[7,{n:9,paid:200}]]){
    const s=shift(date,-offset)
    day(s).uses=[{...entry,id:'legacy'+offset,at:s+'T15:15',...fields}]
   }
   save();quit('smoke')
  })
  assert.equal(await page.innerText('.habit-day strong'),'Пропуск')
  assert.equal(await page.locator('.habit-strip .h-skip').count(),1)
  const week=await run(()=>weeklyStats().habits.find(x=>x.h.tag==='smoke'))
  assert.deepEqual(week.marks,['no','none','none','none','yes','no','skip'])
  assert.deepEqual([week.yes,week.n],[1,3])
  const report=await run(()=>habitStats('smoke'))
  assert.deepEqual([report.amount,report.count,report.recorded,report.urges,report.cost],[3,1,3,1,10.45])
  assert.match(await page.textContent('#sheet details:last-child'),/Количество не указано/)
  await run(()=>{date=shift(today(),-1);quit('smoke')})
  assert.equal(await page.innerText('.habit-day strong'),'Количество не указано')
  assert.doesNotMatch(await page.innerText('.habit-day strong'),/0/)
  await run(()=>{date=shift(today(),-4);quit('smoke')})
  await click('editUse:legacy4')
  assert.equal(await page.innerText('#habitEdit output'),'6,5')
  await field('memo','Короткая заметка');await submit('habitEdit')
  assert.equal((await active()).days['2026-04-10'].uses[0].urge,6.5)
  await click('editUse:legacy4');await field('urge',7.4);await submit('habitEdit')
  assert.equal((await active()).days['2026-04-10'].uses[0].urge,7.4)
  assert.equal(await run(()=>habitDayStatus(day(),'smoke')),'none')
  await run(()=>{date=shift(today(),-6);quit('smoke')})
  await click('editUse:legacy6');await field('at','23:59');await field('count',2)
  await submit('habitEdit')
  const past=(await active()).days['2026-04-08'].uses[0]
  assert.equal(past.at,'2026-04-08T23:59')
  assert.match(await page.innerText('.habit-day'),/23:59/)
  assert.doesNotMatch(await page.innerText('.habit-day'),/сейчас/)
  assert.equal(past.n,2)
  assert.equal(past.priorMark,undefined)
  assert.deepEqual((await active()).days['2026-04-08'].habits,{})
  await click('editUse:legacy6');await field('count',7);await field('memo','Черновик')
  // An obsolete editor must not overwrite a different day, profile or later correction.
  assert(await run(()=>{
   const original=date,user=p,values=Object.fromEntries(new FormData($('habitEdit')))
   date=today();saveHabitEdit(values);date=original
   p={...user,id:'otherprofile'};saveHabitEdit(values);p=user
   const e=day().uses[0]
   if(e.n!==2||e.note)return false
   e.note='Более поздняя правка';saveHabitEdit(values)
   return e.n===2&&e.note==='Более поздняя правка'
  }))
  assert.deepEqual((await active()).days['2026-04-08'].uses,[past])
  await click('cancelUseEdit')
  assert.equal(await run(()=>day().uses[0].note),'Более поздняя правка')
  await run(()=>{date=today();quit('smoke')})
  await click('one')
  const last=(await active()).days[today].uses[0]
  assert.equal(last.priorMark,'skip')
  await click('editUse:'+last.id);await field('count',4);await submit('habitEdit')
  await click('delUse:'+last.id);await click('restoreUse:'+last.id)
  assert.equal(await page.innerText('.habit-day strong'),'Пропуск')
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

;(async()=>{
 const browser=await launch()
 try{
  await receipts(browser)
  console.log('PASS habit-edit journal, legacy chat, partial undo, retries, transfer and separate profiles')
  await datesAndGaps(browser)
  console.log('PASS habit-edit dates, missing data, weekly summaries, stale changes and skipped days')
  for(const args of [[320,false,'smoke','cigs'],[320,true,'vape','puffs'],[390,false,'drink','cans'],[390,true,'alcohol','servings']]){
   await exercise(browser,...args)
   console.log('PASS habit-edit',args[2],args[0],args[1]?'135%':'100%')
  }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
