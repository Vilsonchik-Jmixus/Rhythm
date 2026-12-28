'use strict'
// A provider can suggest ingredients, never a target date. No credentials or external calls.
const {launch,createApp}=require('./webview.cjs')
const assert=require('node:assert/strict')
const accounts={items:[{id:'slot',type:'openai',name:'Тест'}],chat:'slot'}
async function suggestion(browser,selected,text,target,width){
 const {page,errors,click,send,active,dialogs,snap}=await createApp(browser,{accounts,width,height:width===320?596:792})
 const run=f=>page.evaluate(f)
 try{
  await click('later')
  await page.evaluate(selected=>{
   date=shift(today(),selected);go('chat')
   window.simulatedAnswer={
    reply:'Творог на завтрак',day:'2022-10-19',menuDay:'2022-10-19',people:1,budget:500,shop:'Дом',
    products:[{name:'Творог',home:0,price:75,pack:200,k:120,m0:16,m1:5,m2:3}],
    dishes:[{meal:'Завтрак',title:'Творог',parts:[{product:0,grams:180}]}]
   }
  },selected)
  const initial=await run(()=>date)
  const expected=await page.evaluate(n=>shift(today(),n),target)
  await send(text)
  assert((await page.innerText('#sheet')).includes(await page.evaluate(day=>mealWhen(day),expected)))
  assert.deepEqual(await run(()=>sent),[])
  assert.equal(await page.isChecked('#ctx'),false)
  assert.equal(await page.isChecked('#healthData'),false)
  await click('confirmSend')
  await page.locator('.proposal-card').waitFor()
  const chat=(await active()).messages.at(-1)
  assert.equal(chat.date,initial)
  assert.equal(chat.menuDay,expected)
  assert.match(await page.innerText('.proposal-card'),/1 блюдо · 75,00 ₽/)
  assert.equal(await run(()=>sent[0].text.format.name),'menu')
  assert.equal(await run(()=>sent[0].input[0].content[0].text),text)
  assert.equal(await run(()=>Object.keys(p.menus||{}).length),0)
  assert.equal(await run(()=>day().food.length),0)
  if(selected===0){
   await snap('menu-day-ai-'+width)
   await page.reload();await run(()=>go('chat'))
  }
  if(selected===-2){
   // Time passes after the quote. The absolute date, not the relative word, wins.
   await run(()=>{extraTime+=86400000;p.menus={};p.menus[p.messages.at(-1).menuDay]=exampleBasket();save()})
  }
  await click('acceptMenu:'+chat.id)
  assert.deepEqual(await run(()=>[date,tab,Object.keys(p.menus),p.menus[date].dishes.length]),[expected,'kitchen',[expected],1])
  assert.equal(await run(()=>Object.values(p.days).flatMap(d=>d.food).length),0)
  assert.equal((await active()).messages.at(-1).basket,undefined)
  if(selected===-2)assert(dialogs.some(x=>x.includes('Заменить меню')))
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function options(browser){
 const {page,errors,click,send}=await createApp(browser,{accounts,width:320,height:596})
 const run=f=>page.evaluate(f)
 try{
  await click('later')
  await run(()=>go('chat'))
  await send('Составь меню на завтра за 500 ₽')
  await run(()=>{extraTime+=86400000})
  await click('confirmSend')
  assert.equal(await run(()=>sent.length),0)
  assert.match(await page.innerText('#sheet'),/16 апреля/)
  await click('hide')
  await send('Составь меню на сегодня и завтра за 500 ₽')
  assert.match(await page.innerText('#sheet'),/Ответ текстом/)
  await run(()=>{Ritm.ask=(id,token,body)=>{sent.push(JSON.parse(body));answer(token,'Сначала уточним продукты.')}})
  await click('confirmSend')
  assert.deepEqual(await run(()=>[sent.length,sent[0].text||null,p.messages.at(-1).text,!!p.messages.at(-1).basket]),
   [1,null,'Сначала уточним продукты.',false])
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{
  await suggestion(b,0,'Составь меню на завтра за 500 ₽',1,390)
  await suggestion(b,-2,'Подбери меню на послезавтра',2,320)
  await suggestion(b,-1,'Составь меню на завтрак',-1,320)
  await suggestion(b,2,'Составь меню на сегодня',0,320)
  await options(b)
  console.log('PASS AI menu proposals, date preview, previous chat, midnight, text-only and explicit approval')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
