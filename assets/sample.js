window.demoMode=location.hash==='#demo'&&!window.Ritm;
if(window.demoMode){
 window.Ritm={load:()=>'',save:()=>true,plan:()=>{},allowed:()=>false,connected:()=>false};
 document.addEventListener('click',e=>{
  let a=e.target.closest('button')?.dataset.act||'';
  if(!/^(go:|hub$|hide$|goals$|week$|settings$|alerts$|learn$|year$|quit:|mood$|body$|survey$|sync$|guide:)/.test(a)){
   e.preventDefault();e.stopImmediatePropagation()
  }
 },true);
 document.addEventListener('focusin',e=>{if(e.target.matches('input,textarea,select'))e.target.blur()});
 window.addEventListener('load',()=>{
  let u=fresh('Демо');db.users.push(u);login(u.id);u.target=2000;u.dialogue=true;
  day().food=[{title:'Завтрак',k:410,m0:22,m1:14,m2:49,id:uid()}];day().steps=4380;
  document.body.classList.add('demo');render();
 })
}
