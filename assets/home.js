'use strict';

// Launcher actions are navigation requests, just like tapping a tab. They never
// contain a profile, diary data or credentials and never submit a record.
function homeHelp(){
 sheet('На главный экран',
  '<div id="homeHelp" class="task-brief"><div class="flex">'+tagText('Виджет Android')+
  '<h3>Риф под рукой</h3>'+note('Коснись Рифа, чтобы открыть чат. Внизу три кнопки для быстрых записей и покупок.')+
  '</div>'+reef('welcome','small-pet',true)+'</div>'+
  (Ritm.pinReef?btn('pinReef','Добавить виджет','full action'):'')+
  '<p id="widgetGuide" role="status" hidden></p>'+
  note('Или удерживай свободное место на рабочем столе. Открой «Виджеты», найди Rhythm и перетащи Рифа на экран.')+
  miniTitle('Без виджета')+
  note('Удерживай значок Rhythm. Если телефон поддерживает ярлыки, появятся быстрые действия. Доступные кнопки зависят от рабочего стола.')+
  note(ic('lock')+' На виджете нет текстов заметок, целей, цен и показателей. Запись нужно подтвердить в приложении.')+
  btn('settings','Назад в профиль','full ghost'))
}
window.showWidgetGuide=()=>{
 const guide=$('widgetGuide');
 if(!guide)return;
 guide.textContent='Попробуй добавить виджет через меню рабочего стола.';
 guide.hidden=false;guide.scrollIntoView({block:'nearest'})
};
function shoppingRequest(text){
 const plain=foodName(text).replace(/^риф[\s!,]+/,'').replace(/[?!.]+$/,'').trim();
 return /^\/покупки$/.test(plain)||!p.noLocal&&/^(?:(?:открой|покажи)(?: мне)? )?(?:(?:мой|сохраненный|общий) )?список (?:покупок|в магазин)$|^(?:открой|покажи) (?:мои )?покупки$|^что осталось купить$/.test(plain)
}
function openShopping(){
 if(openSavedShop())return;
 foodTab=p.menus?.[date]?'cart':'menu';
 go('kitchen')
}
function commandHere(action){
 setCurrentDraft(null);
 if($('draft')){$('draft').value='';resizeDraft();route()}
 action()
}
window.openHomeAction=key=>{
 if(!['chat','note','food','shop'].includes(key)||!p||window.demoMode)return;
 if(needsSetup()||planner||tour)return toast('Заверши или пропусти знакомство, чтобы открыть этот раздел.');
 // Keep an editor, incoming notification or recording on screen. Do not silently
 // navigate later when a different person or a different day might be active.
 if(!$('writeProblem').hidden||pending||voicePending||waitingNotices.length||pageHasDraft()||
    (!zHidden()&&!$('homeHelp'))||tab==='chat'&&currentDraft()&&key!=='chat')
  return toast('Сначала закончи текущую запись или вернись назад.');
 if(key==='chat'&&tab==='chat'&&currentDraft()){
  $('draft')?.focus();return
 }
 const now=today();
 prevToday=now;date=now;
 if(key==='note'){journalFilter='all';go('journal');noteEditor();return}
 if(key==='food'){proposal=null;go('diary');meal();return}
 if(key==='shop'){
  // Refresh the page beneath the list too, so dismissing it can never leave
  // a previous date on screen while the editor points to today.
  if(p.savedShop)go('today');
  openShopping();return
 }
 go('chat');jump()
};
