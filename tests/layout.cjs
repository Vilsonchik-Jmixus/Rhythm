'use strict'
const {launch,createApp}=require('./webview.cjs')
const assert=require('node:assert/strict')
const issues=[]
let count=0
async function test(browser,width,height){
 const {page,errors,click,field,submit,snap}=await createApp(browser,{width,height,animate:width===480})
 const verify=async(name,photo=false)=>{
  await page.evaluate(()=>document.fonts.ready)
  const problem=await page.evaluate(()=>{
   const root=document.documentElement
   const problems=[]
   if(root.scrollWidth>root.clientWidth+1)problems.push('Viewport '+root.scrollWidth+' > '+root.clientWidth)
   const scope=document.getElementById('shade').hidden?'#shell':'#sheet'
   const host=document.querySelector(scope)
   if(host.scrollWidth>host.clientWidth+2)problems.push('Contents '+host.scrollWidth+' > '+host.clientWidth)
   if(!document.fonts.check('16px Golos')||!document.fonts.check('800 32px Manrope'))problems.push('Font not loaded')
   const nav=document.querySelector('#bar')
   if(!nav.hidden&&nav.getBoundingClientRect().bottom>visualViewport.height+1)problems.push('Navigation clipped')
   const targets=host.querySelectorAll('button,textarea,select,input,h1,h2,h3,b,label,.rows')
   for(const el of targets){
    if(!el.getClientRects().length||el.type==='hidden')continue
    const box=el.getBoundingClientRect()
    if(box.width<=1)continue
    if(box.left< -2||box.right>root.clientWidth+2||el.tagName==='BUTTON'&&el.textContent.trim()&&el.scrollWidth>el.clientWidth+3){
     problems.push([el.tagName,el.dataset.act||el.name||el.className,el.textContent.trim().slice(0,20),
       Math.round(box.left),Math.round(box.right),el.scrollWidth,el.clientWidth].join(' '))
    }
   }
   return problems
  })
  count++
  if(problem.length)issues.push([width,name,problem.slice(0,6)])
  if(problem.length||photo)await snap('layout-'+width+'-'+name)
 }
 const show=async t=>page.evaluate(t=>go(t),t)
 const close=()=>click('hide')
 try{
  await verify('welcome')
  await click('area:duo');await click('area:project');await click('area:health');await click('area:habit')
  await click('wizardNext');await click('subject:math');await verify('choices')
  await field('minutes',45)
  await field('project','Подготовить черновик интерфейса для длинного названия проекта')
  await submit('planPrefs');await verify('preview')
  await click('acceptDay');await verify('home',true)
  await click('settings');await verify('settings');await close()
  await click('trackers');await verify('trackers');await close()
  await click('hub');await verify('sections');await close()
  for(const section of ['agenda','journal','chat','diary','study','health','goals','sport','kitchen']){
   await show(section);await verify(section,width===320&&['chat','agenda','health'].includes(section))
  }
  await click('sampleMenu');await verify('dishes');await click('foodTab:cart');await verify('cart')
  await click('multiBuy');await verify('multi-buy');await close()
  await show('study');await click('studyCoach');await verify('practice');await close()
  await click('minutes:music');await verify('study-duration');await close()
  await show('today')
  const sheets=['alerts','sleepPanel','note','meal','quit:vape','mood','waterPanel','week','reefSettings','duo','addPlan','aiSettings','coaching','menuAI','body','learn','projectList','projectNew','mealIdeas','habitPicker']
  for(const act of sheets){
   await page.evaluate(act=>{
    const temp=document.createElement('button')
    temp.dataset.act=act;temp.type='button';document.body.appendChild(temp);temp.click();temp.remove()
   },act)
   assert(await page.isVisible('#sheet'),act)
   await verify(act.replace(':','-'))
   await close()
  }
  await page.evaluate(()=>{p.still=true;render()})
  assert.equal(await page.locator('.current-reef').first().evaluate(e=>getComputedStyle(e).animationName),'none')
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{for(const dims of [[320,627],[390,792],[480,882],[740,390],[1280,900]])await test(b,...dims)}
 finally{await b.close()}
 console.log(count+' screen-width checks')
 if(issues.length){console.log(JSON.stringify(issues,null,1));process.exitCode=1}
})().catch(err=>{console.error(err);process.exitCode=1})
