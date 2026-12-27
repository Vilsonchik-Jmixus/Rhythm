'use strict'
// Plan values are per diner. Totals in the diary are already scaled to each serving.
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')

async function exercise(browser,width){
 const {page,errors,click,field,submit,snap}=await createApp(browser,{width,height:width===320?627:792,skipTour:true})
 const run=fn=>page.evaluate(fn)
 const state=()=>run(()=>[date,kitchenNow(),getDay(date).food||[]])
 const text=async(selector='.menu-actual')=>(await page.innerText(selector)).replaceAll('\u00a0',' ')
 const values=async(selector='.compare-day')=>(await page.locator(selector+' .compare-columns strong').allInnerTexts()).map(s=>s.replaceAll('\u00a0',' '))
 const shot=async label=>{
  const issues=await run(()=>{
   const root=document.getElementById('shade').hidden?document.getElementById('shell'):document.getElementById('sheet')
   const bad=[]
   if(root.scrollWidth>root.clientWidth+1)bad.push(root.id)
   for(const e of root.querySelectorAll('button,h2,h3,b,strong,.compare-columns,.compare-entry,summary')){
    const box=e.getBoundingClientRect()
    if(!box.width)continue
    if(box.left< -2||box.right>document.documentElement.clientWidth+2||e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+2)
     bad.push([e.tagName,e.name||e.dataset.act||e.className])
   }
   return bad
  })
  assert.deepEqual(issues,[],label)
  assert(!/\b(?:null|undefined|NaN|Infinity)\b/.test(await page.innerText('body')),label)
  await snap('menu-actual-'+width+'-'+label)
 }
 const open=()=>click('menuActual')
 const group=i=>'.compare-meal:nth-of-type('+i+')'
 try{
  await click('later')
  await run(()=>go('kitchen'))
  assert.equal(await page.locator('[data-act=menuActual]').count(),0)
  const blank=await state()
  await run(()=>foodClick('menuActual'))
  assert.match(await text('#sheet'),/меню пока нет/)
  await click('hide')
  assert.deepEqual(await state(),blank)
  await click('sampleMenu')
  await click('menuPrefs')
  await field('people',3)
  await submit('menuBounds')
  await shot('kitchen')
  const before=await state()
  assert.equal(before[1].people,3)
  await open()
  assert.match(await text(),/Меню на 3 чел/)
  assert.deepEqual(await values(),['1 925,3 ккал','Нет записей'])
  assert.deepEqual(await values(group(1)),['465 ккал','Нет записей'])
  assert.deepEqual(await page.locator('.compare-meal h3').allInnerTexts(),['Завтрак','Обед','Ужин','Перекус'])
  assert.deepEqual(await state(),before)
  await shot('empty')
  const id=before[1].dishes[0].id
  // Previewing a serving alone does not log the dish.
  await click('eat:'+id)
  assert(await page.isVisible('#food'))
  await click('hide')
  assert.deepEqual(await state(),before)
  await open()
  await click('eat:'+id)
  await page.check('[name=serveMode][value=half]')
  await submit('food')
  const recorded=await state()
  assert.equal(recorded[2].length,1)
  assert.equal(recorded[2][0].k,232.5)
  await open()
  assert.deepEqual(await values(),['1 925,3 ккал','232,5 ккал'])
  assert.match(await text(group(1)),/Половина/)
  assert.match(await text('.compare-day'),/Белки 13,5 г/)
  assert.equal(await page.locator('#sheet [data-act="eat:'+id+'"]').count(),0)
  await shot('half')
  await page.locator('.compare-meal summary').first().click()
  await page.locator('.compare-meal').first().evaluate(s=>s.scrollIntoView())
  await shot('half-details')
  await click('meal:'+recorded[2][0].id)
  assert(await page.isChecked('[name=serveMode][value=half]'))
  await click('hide')
  assert.deepEqual(await state(),recorded)

  // Editing the current plan cannot retroactively rescale a diary snapshot.
  await run(()=>{kitchenNow().dishes[0].parts[0].amount=120;render()})
  await open()
  assert.deepEqual(await values(group(1)),['617 ккал','232,5 ккал'])
  assert.deepEqual((await state())[2],recorded[2])
  await click('hide')
  await run(()=>{kitchenNow().dishes[0].parts[0].amount=80;render()})
  // Several entries in one meal, including the same title twice, an unknown label,
  // weight and percentage servings, and an unplanned meal with an explicit zero.
  await run(()=>{
   const m=kitchenNow(),food=day().food,curd=m.items[1]
   m.dishes.push({meal:'Обед',id:uid(),title:'Творог',parts:[{item:curd.id,amount:100}],recipe:''})
   for(const values of [{mode:'weight',portion:100,output:300},{mode:'part',percent:25}]){
    const v=servingMath({...values,total:{k:600,m0:60,m1:20,m2:45},items:[]})
    food.push({...v,id:uid(),title:'Домашнее блюдо',meal:'Обед',time:'08:15'})
   }
   food.push({id:uid(),title:'Без подсчёта',meal:'Завтрак',time:'08:45',k:null,m0:null,m1:null,m2:null})
   food.push({id:uid(),title:'Чай',meal:'Дополнительно',time:'09:01',k:0,m0:0,m1:0,m2:0})
   render()
  })
  const multiple=await state()
  await open()
  assert.deepEqual(await values(),['2 045,3 ккал','от 582,5 ккал'])
  assert.deepEqual(await values(group(1)),['465 ккал','от 232,5 ккал'])
  assert.deepEqual(await values(group(2)),['765,5 ккал','350 ккал'])
  assert.deepEqual(await values(group(5)),['Нет блюд','0 ккал'])
  assert.match(await text(group(2)),/100 из 300 г/)
  assert.match(await text(group(2)),/25 %/)
  assert.equal(await page.locator(group(2)+' [data-act^="meal:"]').count(),2)
  assert.equal(await page.locator(group(2)+' [data-act^="eat:"]').count(),2)
  assert.deepEqual(await state(),multiple)
  await page.locator('.compare-meal').nth(1).evaluate(s=>s.scrollIntoView())
  await shot('multiple')
  await click('hide')

  await run(()=>{
   // An unknown nutrient is never rendered as an actual zero.
   const m=kitchenNow()
   Object.assign(m.items[0],{k:null,m1:null})
   getDay(date).food.splice(0,1)
   getDay(date).food[2].title='<b>'+'Я'.repeat(90)+'</b>'
   render()
  })
  await open()
  assert.deepEqual(await values(group(1)),['—','—'])
  assert.match(await text('.compare-day'),/Жиры от /)
  assert.match(await text(group(1)),/<b>/)
  assert.equal(await page.locator(group(1)+' .compare-entry b').count(),0)
  await shot('unknown')
  await click('go:diary')
  assert.deepEqual(await run(()=>[tab,date]),['diary',before[0]])
  await click('nutritionNumbers')
  await click('go:kitchen')
  await open()
  assert.deepEqual(await values(),['5 блюд','4 записи'])
  assert.doesNotMatch(await page.textContent('.menu-actual'),/ккал|БЖУ|Белки|Жиры|Углеводы|\d+\s*(?:г(?![а-я])|%)/)
  assert.match(await text(group(2)),/Домашнее блюдо/)
  await shot('hidden')
  await click('hide')
  // Future plans and empty saved menus must not offer a write into the diary.
  await run(()=>{p.hideNutrition=false;date=shift(date,1);p.menus[date]=exampleBasket();render()})
  await open()
  assert.equal(await page.locator('#sheet [data-act^="eat:"]').count(),0)
  assert.equal((await values())[1],'Нет записей')
  assert.match(await text(),/в день приёма пищи/)
  await click('hide')
  await run(()=>{kitchenNow().dishes=[];render()})
  assert.equal(await page.locator('[data-act=menuActual]').count(),0)
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(errors,[])
  console.log('PASS menu / diary',width)
 }catch(err){
  await snap('menu-actual-failure-'+width).catch(()=>{})
  console.error((await page.innerText('body')).slice(-750));throw err
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{for(const width of [320,390])await exercise(b,width)}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
