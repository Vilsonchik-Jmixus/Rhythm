'use strict';

function activityWeek() {
 const days=Array.from({length:7},(_,i)=>shift(date,i-6));
 const values=days.map(s=>training(getDay(s)));
 const max=Math.max(...values);
 if(!max)return note('Запиши прогулку или тренировку, чтобы увидеть динамику за неделю.');
 return '<div class="well-week" role="img" aria-label="Минуты движения за неделю. '+
  days.map((s,i)=>stamp(s)+' — '+fmt(values[i])).join(', ')+'">'+days.map((s,i)=>
  `<span><i style="height:${Math.max(3,values[i]*36/max)}px;${values[i]?'':'background:#545458'}"></i>${new Date(s+'T12:00').toLocaleDateString('ru',{weekday:'short'})}</span>`).join('')+'</div>';
}

function wellness(){
 const d=day(),visits=p.visits.slice().sort((a,b)=>Number(!!a.done)-Number(!!b.done)||a.when.localeCompare(b.when));
 const visitRow=v=>row('clock',esc(v.title),new Date(v.when).toLocaleString('ru',{month:'short',day:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'})+(v.done?' · Завершён':v.muted?' · Без напоминания':mutedVisit(v)?' · Тихие часы':''),icon('visit:'+v.id,'arrow','Открыть визит'));
 const labs=p.labs.slice().sort((a,b)=>b.date.localeCompare(a.date));
 const labRow=l=>row('bars',esc(l.name)+' · '+esc(l.value)+' '+esc(l.unit),stamp(l.date)+' '+l.date.slice(0,4)+' · '+esc(l.ref||'Нет интервала'),icon('lab:'+l.id,'arrow','Показатель'));
 const link=(action,k,title)=>btn(action,ic(k)+'<span>'+title+'</span>','well-link');
 return `<div class="wellness">
  <section class="hero">
   <div class="split"><h3 class="row">${ic('sport')}Движение</h3>${btn('go:sport','Записать '+ic('plus'),'well-add')}</div>
   <div class="well-grid well-values">
    <div><b>${fmt(training(d))}</b> мин</div>
    <div><b>${d.steps==null&&d.watch?.steps==null?'—':fmt(stepsOf(d))}</b> шагов</div>
   </div>
   ${activityWeek()}
  </section>
  <div class="well-grid">${link('mood','diary','Эмоции')}${link('go:goals','goals','Привычки')}</div>
  <section class="card">
   <h3>Сон и самочувствие</h3>
   ${d.watch?.sleep!=null?note('Сон по данным часов · '+fmt(+d.watch.sleep)+' ч'):''}
   ${form('health',`<div class="row">${num('sleep','Сон, часов',d.sleep,24,0,'')}${num('score','Оценка 1–10',d.score,10,1,'')}</div>
    <label>Заметка о самочувствии<textarea name="note" rows="2" maxlength="2000" placeholder="Как прошёл день?">${esc(d.note)}</textarea></label>`)}
   ${d.note?btn('consult','Обсудить запись в чате','outline full'):''}
  </section>
  <section class="card">
   <h3>Визиты к специалистам</h3>
   ${visits.length?visitRow(visits[0]):note('Добавь встречу с психологом или приём у врача.')}
   ${visits.length>1?`<details><summary>Другие визиты · ${visits.length-1}</summary>${visits.slice(1).map(visitRow).join('')}</details>`:''}
   ${btn('visit','Запланировать визит','full outline')}
  </section>
  <section class="card">
   <h3>Анализы</h3>
   ${note('Сверяй значения и интервалы с бланком лаборатории. Для сравнения используй одинаковые единицы.')}
   <div class="well-grid">${link('labs','photo','Фото / PDF')}${link('lab','plus','Вручную')}</div>
   ${labs.length?`<details><summary>Показатели · ${labs.length}</summary>${labs.map(labRow).join('')}</details>`:''}
  </section>
  <div class="warn">ИИ может ошибаться. Обсуди диагноз и лечение с врачом. При угрозе жизни сразу обратись за экстренной помощью.</div>
 </div>`;
}
