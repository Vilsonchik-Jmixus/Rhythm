
'use strict';
let balanceJob=null;
function balanceInfo(b){
 if(!b)return {label:'Баланс ещё не проверен',warn:false};
 if(!b.active)return {label:'Ключ отключён',warn:true};
 if(b.unlimited)return {label:'Без лимита',warn:false};
 if(b.left===0)return {label:'Токены закончились',warn:true};
 let days=b.spent>0?b.left/b.spent:null;
 return {label:days==null?'Недостаточно данных для прогноза':days<1?'Меньше суток':`Примерно ${fmt(days)} дн.`,warn:b.left<=50000||days!=null&&days<=3}
}
function balanceWarning(){
 let b=p.balance;
 return b&&balanceInfo(b).warn?btn('balance',balanceInfo(b).label+' · Проверить','warningLink'):''
}
function balancePanel(){
 let b=p.balance,info=balanceInfo(b);
 sheet('Баланс Target Shop',`<div id="balancePanel" class="hero"><small>Остаток токенов</small><div class="big">${b&&!b.unlimited?fmt(b.left):'—'}</div><b class="${info.warn?'orange':''}">${info.label}</b>
 ${b?note('За последние 24 ч · '+(b.spent>=0?fmt(b.spent):'нет данных'))+note('Проверено '+new Date(b.time).toLocaleString('ru')):''}</div>`+
 note('Прогноз по расходу за последние сутки. Фактический расход зависит от модели и запросов. Предупреждение появится при остатке на три дня или меньше либо при 50 000 токенов и ниже.')+
 `<p id="balanceState" role="status">${balanceJob?'Проверяю…':''}</p>`+
 btn('refreshBalance','Проверить сейчас','action full')+
 btn('autoBalance',p.autoBalance?'Отключить автопроверку':'Проверять автоматически','outline full')+
 note('Автопроверка выполняется при открытии и после запросов, не чаще одного раза в час. Баланс на сайте может измениться раньше.')+
 btn('key','Заменить ключ','full')+btn('balanceSite','Открыть сайт без передачи ключа','ghost full'))
}
function refreshBalance(auto=false){
 if(!p||!targetShop()||balanceJob||!Ritm.checkBalance)return;
 if(auto&&(!p.autoBalance||Date.now()-(p.lastCheck||0)<3600000))return;
 if(!auto&&!confirm('Проверить остаток? Target Shop принимает ключ в адресе запроса HTTPS. Он может сохраниться в журналах сервиса.'))return;
 balanceJob={token:uid(),user:p.id};
 p.lastCheck=Date.now();save();
 if($('balanceState'))$('balanceState').textContent='Проверяю…';
 let token=balanceJob.token;
 Ritm.checkBalance(p.id,token);
 setTimeout(()=>window.balanceResult(token,''),30000)
}
window.balanceResult=(token,value)=>{
 if(token!==balanceJob?.token)return;
 let id=balanceJob.user;balanceJob=null;
 if(id!==p?.id)return;
 if(!value){let msg='Нет ответа от Target Shop. Проверь ключ и интернет.';if($('balanceState'))$('balanceState').textContent=msg;else toast(msg);return}
 p.balance={...JSON.parse(value),time:Date.now()};save();
 if($('balancePanel'))balancePanel();
 if($('balanceBanner'))$('balanceBanner').innerHTML=balanceWarning();
 if(balanceInfo(p.balance).warn)toast(balanceInfo(p.balance).label+' · Проверь баланс')
}
function resetBalance(){balanceJob=null;delete p.balance;delete p.lastCheck;p.autoBalance=false}
function balanceClick(act){
 if(act==='balance')balancePanel();
 if(act==='balanceSite')Ritm.balanceSite?.();
 if(act==='refreshBalance')refreshBalance();
 if(act==='autoBalance'){
 if(!p.autoBalance&&!confirm('Разрешить проверку до одного раза в час? Ключ передаётся в адресе запроса HTTPS на target-app.shop и может остаться в журналах сервиса.'))return;
 p.autoBalance=!p.autoBalance;save();balancePanel();if(p.autoBalance)refreshBalance(true)
 }
}
