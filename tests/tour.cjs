'use strict'
const {launch,createApp}=require('./webview.cjs')
const assert=require('node:assert/strict')
const visible=async page=>page.isVisible('#tour')
async function exercise(browser,width,height){
 const {page,errors,click,field,submit,snap,active,read}=await createApp(browser,{width,height,skipTour:false})
 const run=fn=>page.evaluate(fn)
 const next=()=>page.click('[data-tour=next]')
 const verify=async(step)=>{
  await page.waitForFunction(n=>window.document.querySelector('#tourCard')?.style.visibility!=='hidden'&&tour?.step===n,step)
  await run(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  const {ok,detail}=await run(()=>{
   const box=el=>el.getBoundingClientRect()
   const t=box(tour.target),spot=box($('tourSpot')),card=box($('tourCard'))
   const max=visualViewport.height
   const next=box(document.querySelector('[data-tour=next]'))
   const ok=next.bottom<=card.bottom+1&&next.top>=card.top-1&&spot.top>=0&&spot.bottom<=max&&spot.height>=30&&card.top>=0&&card.bottom<=max+1&&
    (card.bottom<=spot.top||card.top>=spot.bottom)&&t.bottom<=max+1&&t.top>=0&&t.right<=visualViewport.width+1&&
    (tour.target.closest('#bar')||t.bottom<=box($('bar')).top+1)&&
    (spot.top<=t.top+1&&spot.bottom>=t.bottom-1)&&
    $('tourCard').scrollWidth<=$('tourCard').clientWidth+1&&$('shell').inert&&document.activeElement.id==='tourTitle'
   return {ok:!!ok,detail:[max,next.toJSON(),t.toJSON(),spot.toJSON(),card.toJSON()]}
  })
  if(!ok||width===390)await snap('tour-'+(step+1)+(width===390?'':'-'+width))
  assert(ok,JSON.stringify({width,height,step,detail}))
 }
 try{
  await click('later')
  assert(await visible(page))
  await verify(0)
  await next();await verify(1)
  await run(()=>window.back());await verify(0)
  await next();await next();await verify(2)
  await next();await verify(3)
  await next();await verify(4);await next()
  assert(!await visible(page))
  assert.equal((await read()).tourVersion,1)
  assert.equal((await active()).notes.length,0)
  assert.equal((await active()).tasks.length,0)
  assert.equal((await active()).habits.length,0)
  assert.equal((await active()).studies.length,0)
  assert.deepEqual(await run(()=>[tab,permitCalls,duolingoOpened,sent.length,!!voicePending]),['today',0,0,0,false])
  await page.reload()
  assert(!await visible(page))
  await click('settings');await click('showTour')
  await page.click('[data-tour=skip]')
  assert.equal(await page.textContent('#sheetTitle'),'Профиль')
  await click('hide')
  if(width===390){
   await run(()=>{
    p.trackers=['water','mood']
    for(let i=0;i<15;i++)p.notes.push({id:uid(),title:'Заметка '+i,day:today(),text:'Проверяем прокрутку',time:'09:45'})
    render();save()
   })
   await click('settings');await click('showTour');await next();await verify(1)
   assert.equal(await run(()=>tour.target.dataset.act),'trackers')
   await next();await next();await verify(3)
   await page.setViewportSize({width:320,height:540});await verify(3)
   await next();await verify(4)
   await next()
   assert.equal((await active()).notes.length,15)
  }
  assert.deepEqual(errors,[])
  console.log('PASS tour',width,height)
 }finally{await page.close()}
}
async function run(){
 const browser=await launch()
 try{
  for(const [w,h] of [[320,568],[390,792],[480,880],[1280,900],[740,390],[640,320],[568,320]])await exercise(browser,w,h)
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
