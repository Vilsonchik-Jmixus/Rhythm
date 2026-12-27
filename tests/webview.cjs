'use strict'
// Use the same HTTPS origin and offline resources as the Android WebView.
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require(process.env.PW_CORE||'playwright')
const home='https://appassets.androidplatform.net/'
async function launch(){
 return chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true,
  args:['--disable-background-networking','--disable-sync','--disable-extensions','--disk-cache-size=1048576',
   '--disable-gpu','--renderer-process-limit=1','--no-default-browser-check','--disable-crash-reporter','--disable-component-update']})
}
async function createApp(browser,options={}){
 const width=options.width||390,height=options.height||792
 const page=await browser.newPage({viewport:{width,height},isMobile:width<600,locale:'ru-RU',timezoneId:'Europe/Moscow',
  reducedMotion:options.animate?'no-preference':'reduce'})
 const errors=[],dialogs=[]
 page.on('pageerror',err=>{errors.push(err.stack);console.error(err.stack)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
 page.on('dialog',async dialog=>{dialogs.push(dialog.message());await dialog.accept()})
 await page.route('**/*',async route=>{
  const url=route.request().url()
  const file=url.slice(home.length)
  if(!url.startsWith(home)||!/^((fonts|art)\/)?[\w-]+\.(html|js|css|ttf|png|webp)$/.test(file)){
   errors.push('Unexpected request '+url);return route.abort()
  }
  await route.fulfill({path:path.resolve(__dirname,'../assets',file)})
 })
 page.setDefaultTimeout(4500)
 await page.addInitScript(({data,accounts,now,access,demo})=>{
  const real=Date,origin=real.now()
  window.extraTime=0
  window.Date=class extends real{
   constructor(...args){if(args.length)super(...args);else super(window.Date.now())}
   static now(){return now+real.now()-origin+extraTime}
  }
  if(demo)return
  if(data&&!localStorage.journal)localStorage.journal=JSON.stringify(data)
  window.access=access
  window.sent=[];window.timerList=[];window.duolingoOpened=0;window.permitCalls=0
  window.accountsMock=accounts||{items:[],chat:'',voice:''}
  window.Ritm={
   active:()=>true,allowed:()=>window.access,load:()=>localStorage.journal||'',
   save:json=>{if(window.failSave)return false;localStorage.journal=json;return true},
   plan:json=>timerList=JSON.parse(json),permit:()=>{permitCalls++},
   connected:()=>!!accountsMock.chat,targetShop:()=>accountsMock.items.some(x=>x.type==='target'&&x.id===accountsMock.chat),
   connections:()=>JSON.stringify(accountsMock),
   addConnection:(id,type,name,url)=>{
    const slot={id:'key'+(accountsMock.items.length+100),type,name,host:url?new URL(url).host:'service.example'}
    accountsMock.items.push(slot);accountsMock.chat=slot.id
    if(type==='openai'&&!accountsMock.voice)accountsMock.voice=slot.id
    window.keyResult(id,'ok')
   },
   changeConnection:(_id,action,slot)=>{
    if(action==='remove'){
     accountsMock.items=accountsMock.items.filter(x=>x.id!==slot)
     if(slot===accountsMock.chat)accountsMock.chat=''
     if(slot===accountsMock.voice)accountsMock.voice=''
    }else accountsMock[action]=slot
    return true
   },
   ask:(id,token,body)=>{
    window.sent.push(JSON.parse(body))
    setTimeout(()=>window.answer(token,JSON.stringify(window.simulatedAnswer||{reply:'Тестовый ответ',labs:[],events:[],food:null,profile:[]})),30)
   },
   duolingo:()=>duolingoOpened++,closeApp:()=>window.closedFromApp=true,
   transcribe:(id,t)=>{window.voiceTest=t;window.recording(t,'start')},
   finishVoice:()=>{window.recording(voiceTest,'stop');window.dictated(voiceTest,window.voiceText||'Выпил 250 мл воды')},
   discardVoice:()=>window.voiceCancelled(),update:repo=>window.updateRepo=repo,
   sampleNotice:()=>window.trial=true
  }
 },{demo:!!options.demo,data:options.skipTour===false?options.data:{users:[],...options.data,tourVersion:1},accounts:options.accounts,now:+new Date(options.instant||'2026-04-14T09:10:00+03:00'),access:options.access!==false})
 // Most scenarios exercise the feature after introduction. The tour suite uses the real first run.
 await page.goto(home+'index.html'+(options.demo?'#demo':''))
 await page.evaluate(()=>document.fonts.ready)
 const click=act=>page.locator(':is(#shell:not([inert]), #sheet) [data-act="'+act+'"]:visible').first().click()
 const field=(name,value)=>page.locator(':is(#shell:not([inert]), #sheet) [name="'+name+'"]:visible').first().fill(String(value))
 const submit=id=>page.locator('#'+id+' button:not([type]),#'+id+' button[type=submit]').last().click()
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.journal))
 const active=async()=>{const db=await read();return db.users.find(u=>u.id===db.active)}
 const send=async text=>{await page.fill('#draft',text);await click('send')}
 const snap=async(name,fullPage=false)=>{
  const dir=process.env.QA_DIR||'build/screens'
  fs.mkdirSync(dir,{recursive:true})
  await page.evaluate(async()=>{document.getElementById('toast').hidden=true;await document.fonts.ready})
  await page.screenshot({path:path.join(dir,name+'.png'),fullPage})
 }
 return {page,errors,dialogs,click,field,submit,read,active,send,snap}
}
module.exports={launch,createApp}
