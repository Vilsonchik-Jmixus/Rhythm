'use strict'
// Enlarge text independently of the layout. The bottom sheet must continue
// to scroll without losing the close button, actions or any input.
const {createApp,launch}=require('./webview.cjs')
const assert=require('node:assert/strict')
async function exercise(b,width,scale){
 const {page,errors,click,submit,field,snap}=await createApp(b,{width,height:width===320?568:720})
 const run=fn=>page.evaluate(fn)
 const issues=[]
 const inspect=async name=>{
  const list=await page.evaluate(multiplier=>{
   const host=$('shade').hidden?$('page'):$('sheet')
   const sizes=[host,...host.querySelectorAll('*:not(svg):not(path)')].filter(e=>e.getClientRects().length).map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
   for(const [el,size] of sizes)el.style.setProperty('font-size',size*multiplier+'px','important')
   const offenders=[]
   if(host.scrollWidth>host.clientWidth+3||document.documentElement.scrollWidth>innerWidth+3)offenders.push('overall '+host.scrollWidth+'/'+host.clientWidth)
   for(const el of host.querySelectorAll('button, input, select, b, label, h1, h2, h3, small, summary, p')){
    const r=el.getBoundingClientRect()
    if(r.width<2||r.height<2)continue
    if(r.left< -2||r.right>innerWidth+2||el.matches('button, h1, h2, h3, label, small, p')&&el.scrollWidth>el.clientWidth+4&&el.clientWidth>0)
     offenders.push((el.name||el.dataset.act||el.innerText.slice(0,20))+' '+Math.round(r.left)+'-'+Math.round(r.right)+' '+el.scrollWidth+'/'+el.clientWidth)
   }
   return offenders
  },scale)
  await snap('large-'+width+'-'+name)
  if(list.length)issues.push([name,list.slice(0,6)])
 }
 try{
  await inspect('welcome')
  await click('area:duo');await click('area:project');await click('wizardNext')
  await inspect('choices')
  await click('editBusy');await inspect('busy')
  await submit('busyDay')
  await field('minutes',25);await submit('planPrefs')
  await inspect('draft')
  await click('acceptDay')
  await run(()=>{go('agenda');render()})
  await inspect('agenda')
  const id=await run(()=>p.tasks[0].id)
  await click('task:'+id);await inspect('task')
  await click('startTask:'+id);await inspect('mood')
  await click('hide')
  await run(()=>nudgeReview(p.tasks[0],2));await inspect('delay')
  await click('hide')
  await run(()=>weekPattern());await inspect('work')
  await click('editWeek:new');await inspect('week')
  await click('hide')
  await run(()=>{Ritm.preciseAccess=()=>false;Ritm.nextSignal=()=>0;alerts()});await inspect('alarms')
  await click('deliveryPanel');await inspect('precision')
  assert.deepEqual(errors,[])
  assert.deepEqual(issues,[])
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{for(const w of [320,360]){await exercise(b,w,1.35);console.log('PASS 135% planning, reminder and schedule text',w)}}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
