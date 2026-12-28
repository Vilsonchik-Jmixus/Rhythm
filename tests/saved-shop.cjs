'use strict'
// A local WebView with synthetic profiles, a simulated failed write and no
// provider. The user's menu, diary, daily shopping checks and chat stay intact.
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')

async function inspectSnapshot(page){
 const result=await page.evaluate(()=>{
  const snapshot=p.savedShop;
  const invalid=[
   v=>{v.fullMenus=p.menus},v=>{v.version=2},v=>{v.budget=-1},v=>{v.source=['bad']},
   v=>{v.source[0]='not a valid token'},v=>{v.days.reverse()},v=>{v.days[0]='2026-02-31'},
   v=>{v.range.pop()},v=>{v.range[1]=v.range[0]},v=>{v.rows=[]},
   v=>{v.rows[0].unit='пакет'},v=>{v.rows[0].name=''},v=>{v.rows[0].home=1.04},
   v=>{v.rows[0].marked=1},v=>{v.rows[0].uses=[1]},v=>{v.rows[0].uses[0]=-1},
   v=>{v.rows[0].offers=[]},v=>{v.rows[0].choice=3},v=>{v.rows[0].choice=null},
   v=>{v.rows[0].offers[0].days=['1999-01-01']},v=>{v.rows[0].offers[0].price=3.123},
   v=>{v.rows[0].offers[0].pack=0},v=>{v.rows[0].offers[0].shop=17},
   v=>{v.rows[0].home=100000;v.rows[0].marked=true},v=>{v.rows[0].eggs=true},
   v=>{v.rows[0].recipe='Extra field'},v=>{v.rows[0].offers[0].note='Extra field'}
  ];
  const accepted=[]
  for(const [i,change]of invalid.entries()){
   const test=structuredClone(snapshot)
   change(test)
   if(validateSavedShop(test))accepted.push(i)
   const profile=structuredClone(p);profile.savedShop=test
   try{restoreProfile(profile,false);accepted.push('backup-'+i)}catch(e){}
  }
  const clean=restoreProfile(structuredClone(p),false)
  const legacy=structuredClone(p);delete legacy.savedShop
  const serial=JSON.stringify(snapshot)
  return [accepted,!!restoreProfile(legacy,false),validateSavedShop(clean.savedShop),
   serial===JSON.stringify(clean.savedShop),
   [null,undefined,{},[],1,'x'].some(validateSavedShop),
   serial.includes(p.id)||serial.includes('secret-recipe')||serial.includes('secret-note')||
    /"(?:recipe|title|messages|dishes|person|owner|label|m0|m1|m2|k)"\s*:/.test(serial)]
 })
 assert.deepEqual(result,[[],true,true,true,false,false])
}

async function exercise(browser,width){
 const account={id:'mock',name:'Test',type:'openai'}
 const {page,errors,click,send,field,submit,snap,active}=await createApp(browser,{
  width,height:width===320?660:792,skipTour:true,accounts:{chat:account.id,items:[account]}
 })
 const run=fn=>page.evaluate(fn)
 const text=()=>page.innerText('#sheet')
 const user=()=>run(()=>[p.menus,p.messages,p.tasks,Object.values(p.days).flatMap(d=>d.food)])
 const stored=async()=>(await active()).savedShop
 const restore=async()=>{
  await page.reload();await run(()=>go('kitchen'));await click('savedShop')
  assert(await run(()=>!!$('tripView')?.trip.saved))
 }
 const clickCheck=i=>click('tripCheck:'+i)
 const total=()=>run(()=>combinedTotal($('tripView').trip.rows))
 const shot=async(name,large=false)=>{
  const issues=await page.evaluate(large=>{
   const root=$('shade').hidden?$('shell'):$('sheet')
   if(large){
    const sizes=[...root.querySelectorAll('*')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
    for(const [e,size]of sizes)e.style.setProperty('font-size',size*1.35+'px','important')
   }
   const bad=root.scrollWidth>root.clientWidth+1?[root.id]:[]
   for(const e of root.querySelectorAll('button,h2,h3,b,label,.trip-changed,.trip-save,.trip-shortcut,.trip-line,.trip-stock')){
    const box=e.getBoundingClientRect()
    if(!box.width)continue
    if(box.left< -2||box.right>document.documentElement.clientWidth+2||
     e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+2||
     e.classList.contains('check')&&(box.width<44||box.height<44))
     bad.push([e.tagName,e.name||e.dataset.act||e.className])
   }
   return bad
  },large)
  assert.deepEqual(issues,[],name)
  assert(!/\b(?:null|undefined|NaN|Infinity)\b/.test(await page.innerText('body')))
  await snap('saved-shop-'+width+'-'+name+(large?'-135':''))
 }
 const prompts=[]
 let reject=false
 page.removeAllListeners('dialog')
 page.on('dialog',async dialog=>{
  prompts.push(dialog.message())
  if(reject)await dialog.dismiss();else await dialog.accept()
 })
 try{
  await click('later')
  await run(()=>go('kitchen'))
  assert(!await run(()=>openSavedShop()))
  assert.equal(await page.locator('[data-act=savedShop]').count(),0)
  await click('sampleMenu')
  await run(()=>{
   p.hideNutrition=true
   const first=kitchenNow(),second=duplicateMenu(first)
   first.dishes[0].recipe='secret-recipe'
   first.items[0].name=second.items[0].name='Хлопья «Тест» & <b>текст</b>'
   first.shop=second.shop='Магазин "A" & B'
   p.menus[shift(date,2)]=second
   second.people=2
   day().note='secret-note'
   save();render()
  })
  const before=await user()
  await click('multiBuy');await click('combinedOpen')
  await submit('shopDates');await submit('sharedStock')
  await clickCheck(1)
  await shot('temporary',width===320)
  assert.equal(await stored(),undefined)
  assert.match(await text(),/Временный список/)
  assert.match(await text(),/Взять в магазин/)
  await click('tripSave')
  assert(await run(()=>!combinedTrip&&validateSavedShop(p.savedShop)))
  assert.deepEqual((await stored()).days,['2026-04-14','2026-04-16'])
  assert.deepEqual((await stored()).range,['2026-04-14','2026-04-15','2026-04-16'])
  assert.equal((await stored()).rows[1].marked,true)
  assert.equal((await total()).checkout,1095.19)
  assert.deepEqual(await user(),before)
  assert.match(await text(),/Сохранено в профиле/)
  await inspectSnapshot(page)
  await clickCheck(0)
  await click('tripEdit:0')
  await field('tripPrice','60.01')
  await submit('tripProduct')
  assert.equal((await stored()).rows[0].offers[0].price,60.01)
  assert.equal((await total()).bought,2)
  await click('tripEdit:0');await field('tripPack',100)
  reject=true;await submit('tripProduct')
  assert.match(prompts.at(-1),/Снять отметки .*1/)
  assert.equal((await stored()).rows[0].offers[0].pack,400)
  reject=false;await submit('tripProduct')
  assert.equal((await stored()).rows[0].offers[0].pack,100)
  assert.equal((await total()).bought,1)
  assert.equal((await stored()).rows[1].marked,true)
  await click('tripEdit:2');await field('tripHome',3);await submit('tripProduct')
  assert.equal((await stored()).rows[2].home,126)
  await click('tripEdit:3');await field('tripPrice','');await submit('tripProduct')
  assert.equal((await total()).checkout,null)
  await click('tripStock');await field('stock4',3000);await submit('sharedStock')
  assert.equal((await stored()).rows[4].home,3000)
  const checkpoint=await stored()
  await restore()
  assert.deepEqual(await stored(),checkpoint)
  assert.equal((await total()).checkout,null)
  assert.equal((await total()).bought,1)
  assert.equal((await total()).products[4].packs,0)
  assert.equal((await total()).products[0].packs,3)
  assert.match(await text(),/Хлопья «Тест» & <b>текст<\/b>/)
  assert.match(await text(),/Магазин "A" & B/)
  assert.doesNotMatch(await text(),/ккал|секрет|secret|Меню изменилось/)
  assert.equal(await page.locator('.trip-line b b').count(),0)
  await shot('restored',width===320)
  await click('hide')
  await run(()=>{date=shift(today(),5);go('kitchen')})
  assert(!await run(()=>kitchenNow()))
  await shot('empty-kitchen',width===390)
  await click('savedShop')
  assert.equal(await run(()=>date),'2026-04-19')
  assert.deepEqual(await stored(),checkpoint)
  await click('hide')
  await run(()=>go('chat'))
  await send('Покажи список покупок')
  assert(await run(()=>$('tripView').trip.saved))
  assert.equal(await page.inputValue('#draft'),'')
  assert.equal(await run(()=>date),'2026-04-19')
  await click('hide')
  await run(()=>window.openHomeAction('shop'))
  assert(await run(()=>$('tripView')?.trip.saved))
  assert.equal(await run(()=>date),'2026-04-14')
  assert.deepEqual(await user(),before)
  assert.deepEqual(await run(()=>sent),[])
  await click('hide')
  // No transfer across logins, including old event handlers from an open sheet.
  const owner=await run(()=>p.id)
  await run(()=>{
   openSavedShop()
   window.oldList=$('tripView').trip
   const other=structuredClone(p)
   other.name='Второй';other.id=uid();other.menus={};other.days={};delete other.savedShop
   db.users.push(other);login(other.id);go('kitchen')
  })
  assert.equal(await stored(),undefined)
  assert(!await run(()=>openSavedShop()))
  assert.equal(await page.locator('[data-act=savedShop]').count(),0)
  assert(!await run(()=>saveShop(window.oldList)))
  assert.equal(await stored(),undefined)
  await run(()=>window.openHomeAction('shop'))
  assert(await run(()=>tab==='kitchen'&&zHidden()))
  assert.doesNotMatch(await page.innerText('body'),/Хлопья «Тест»/)
  await page.evaluate(owner=>{login(owner);go('kitchen')},owner)
  await click('savedShop')
  assert.deepEqual(await stored(),checkpoint)
  // Ordinary write-failure recovery. The persistent profile is untouched
  // until retry succeeds; cancellation reopens the last good version.
  await run(()=>window.failSave=true)
  await clickCheck(5)
  assert(await page.isVisible('#writeProblem'))
  assert.deepEqual(await stored(),checkpoint)
  assert(await page.isHidden('#toast'))
  await run(()=>window.failSave=false)
  await page.click('#retrySave')
  assert(await page.isHidden('#writeProblem'))
  const written=await stored()
  assert.equal(written.rows[5].marked,true)
  await click('savedShop')
  await run(()=>window.failSave=true)
  await clickCheck(6)
  assert(await page.isVisible('#writeProblem'))
  await Promise.all([page.waitForNavigation(),page.click('#cancelSave')])
  assert.deepEqual(await stored(),written)
  await run(()=>go('kitchen'))
  await click('savedShop')
  assert.equal((await total()).bought,2)
  await click('hide')
  // Price/portion changes and removed menus cannot replace or mutate a
  // snapshot. Rebuilding prompts for stock, then for explicit replacement.
  await run(()=>{
   const menu=p.menus[today()]
   menu.items[0].price=71
   menu.dishes[0].parts[0].amount+=10
   delete p.menus[shift(today(),2)]
   date=shift(today(),5);go('kitchen');save()
  })
  const changed=await user()
  await click('savedShop')
  assert.match(await text(),/Меню изменилось/)
  assert.match(await text(),/Здесь прежний список/)
  assert.deepEqual(await stored(),written)
  await shot('changed',width===320)
  await click('tripRebuild')
  assert(await page.isDisabled('#shopDates .action'))
  assert.equal(await page.locator('#sheet [data-act=multiBuy]').count(),0)
  await click('tripList')
  assert.deepEqual(await stored(),written)
  await clickCheck(6)
  const older=await stored()
  assert.deepEqual(older.source,written.source)
  assert.equal((await total()).bought,3)
  await click('hide')
  assert.deepEqual(await user(),changed)
  await run(()=>{
   const menu=duplicateMenu(p.menus[today()])
   p.menus[shift(today(),1)]=menu
   render();save()
  })
  await click('savedShop')
  await click('tripRebuild')
  await page.check('[name=trip_2026-04-15]')
  await submit('shopDates');await submit('sharedStock')
  assert.equal((await total()).bought,0)
  assert.equal((await total()).products[0].offer.price,71)
  assert.deepEqual(await stored(),older)
  await shot('replacement',width===390)
  reject=true;await click('tripSave')
  assert.match(prompts.at(-1),/Заменить сохранённый список/)
  assert.match(prompts.at(-1),/Взято.*3/)
  assert.deepEqual(await stored(),older)
  assert(!await run(()=>!!$('tripView').trip.saved))
  reject=false;await click('tripSave')
  assert.deepEqual((await stored()).days,['2026-04-14','2026-04-15'])
  assert.equal((await total()).bought,0)
  assert.doesNotMatch(await text(),/Меню изменилось/)
  await clickCheck(1)
  await click('tripClear')
  assert.equal((await stored()).rows[1].marked,false)
  await clickCheck(0)
  const last=await stored(),previous=await user()
  reject=true;await click('tripDelete')
  assert.match(prompts.at(-1),/Удалить список.*Взято.*1/)
  assert.deepEqual(await stored(),last)
  reject=false;await click('tripDelete')
  assert.equal(await stored(),undefined)
  assert.equal(await page.locator('[data-act=savedShop]').count(),0)
  assert.deepEqual(await user(),previous)
  await page.reload()
  assert(!await run(()=>openSavedShop()))
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(errors,[])
  console.log('PASS saved shop',width)
 }catch(err){
  await snap('saved-failure-'+width).catch(()=>{})
  console.error((await page.innerText('body')).slice(-700))
  throw err
 }finally{await page.close()}
}

async function conflicts(browser){
 const {page,errors,click,field,submit,dialogs,active}=await createApp(browser,{width:320,height:660,skipTour:true})
 const run=fn=>page.evaluate(fn)
 const stored=async()=>(await active()).savedShop
 const pick=(key,value)=>page.selectOption('[name="'+key+'"]',value)
 try{
  await click('later')
  await run(()=>{
   p.hideNutrition=true
   const menu=second=>{
    const row=(id,name,pack,price,m0,home=0,unit='г')=>({id,name,pack,price,m0,k:null,m1:null,m2:null,home,unit})
    const items=[
     row('rice','Рис',second?600:300,second?180:100,7),
     row('milk','Молоко',500,53,3,0,second?'г':'мл'),
     row('curd','Творог',150,42,second?15:16),
     row('salt','Соль',500,second?null:20,0,40)
    ]
    const parts=items.map((x,i)=>({item:x.id,amount:[170,100,80,2][i]}))
    const dishes=[{id:uid(),title:'Пример',meal:meals[1],recipe:'',parts}]
    return {source:'manual',budget:500,people:1,items,dishes,shop:second?'B':'A',checked:{}}
   }
   p.menus={[date]:menu(false),[shift(date,1)]:menu(true)}
   go('kitchen');save()
  })
  const menus=await run(()=>p.menus)
  await click('multiBuy');await click('combinedOpen');await submit('shopDates')
  await pick('offer0','0')
  assert(await page.isHidden('[name=offer3]'))
  await submit('sharedStock')
  await click('tripCheck:0')
  await click('tripSave')
  const kept=await stored()
  assert.equal(kept.rows[3].choice,null)
  assert.equal(kept.rows[0].offers.length,2)
  assert.equal(kept.rows.length,6)
  assert.deepEqual(kept.rows.filter(x=>x.name==='Молоко').map(x=>x.unit),['мл','г'])
  assert.equal(kept.rows.filter(x=>x.name==='Творог').length,2)
  await page.reload();await run(()=>window.openHomeAction('shop'))
  assert(!/ккал|БЖУ/.test(await page.innerText('#sheet')))
  assert.equal(await page.locator('.trip-store').count(),2)
  assert.equal(await page.locator('.trip-line').count(),5)
  await click('tripStock')
  assert.match(await page.innerText('#sheet'),/Разные этикетки/)
  assert.match(await page.innerText('#sheet'),/Разные единицы/)
  await field('stock3',0)
  assert(await page.isVisible('[name=offer3]'))
  assert(!await run(()=>$('sharedStock').checkValidity()))
  await pick('offer3','1');await pick('offer0','1')
  await submit('sharedStock')
  assert.match(dialogs.at(-1),/Снять отметки .*1/)
  assert.match(await page.innerText('#sheet'),/Без цены/)
  const revised=await stored()
  assert.equal(revised.rows[0].choice,1)
  assert.equal(revised.rows[0].marked,false)
  assert.equal(revised.rows[3].choice,1)
  assert.deepEqual(revised.source,kept.source)
  assert.deepEqual(await run(()=>p.menus),menus)
  // Daily checks in another view do not turn into store checks or stale
  // prices. An actual price update warns but does not change this list.
  await click('hide')
  await run(()=>{p.menus[today()].checked.rice=true;save();openSavedShop()})
  assert.equal(await page.locator('.trip-changed').count(),0)
  assert.equal(await page.getAttribute('[data-act="tripCheck:0"]','aria-pressed'),'false')
  await click('hide')
  await run(()=>{p.menus[today()].items[0].price=97;save();openSavedShop()})
  assert.equal(await page.locator('.trip-changed').count(),1)
  assert.deepEqual(await stored(),revised)
  await click('tripRebuild');await submit('shopDates')
  await field('stock0',0);await pick('offer0','0');await submit('sharedStock')
  await run(()=>{p.menus[today()].people=3;save()})
  await click('tripSave')
  assert(await page.isHidden('#shade'))
  assert.deepEqual(await stored(),revised)
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(errors,[])
  console.log('PASS saved shop alternatives, split labels and units, stale saves')
 }finally{await page.close()}
}

;(async()=>{
 const browser=await launch()
 try{
  for(const width of [320,390])await exercise(browser,width)
  await conflicts(browser)
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
