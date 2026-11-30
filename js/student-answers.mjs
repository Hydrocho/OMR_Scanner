import {names, subjects} from './form-layout.mjs';
import {rotate} from './recognize.mjs';
import {$, esc, popup, toast} from './ui.mjs';
import {grade as scoreAnswers,classLabel} from './core.mjs';

export function regradeAnswers(row,values){
 const answers=values.map((raw,i)=>{
  const text=raw.trim(),digits=text.replaceAll(',','');
  if((text&&!/^[1-5](?:,?[1-5])*$/.test(text))||new Set(digits).size!==digits.length)
   throw Error((i+1)+'번 답을 확인하세요. 복수 마킹은 1,2처럼 입력하세요.');
  return digits;
 });
 return {...row,answers,...scoreAnswers(row.key,answers)};
}

export function removeResults(exam,keys){
 const next={...exam,results:{...exam.results},scans:{...exam.scans}};
 for(const key of keys)delete next.results[key];
 const used=new Set(Object.values(next.results).map(r=>r.scanId));
 for(const id of Object.keys(next.scans))if(!used.has(id))delete next.scans[id];
 return next;
}

export function studentAnswers(exam,commit){
 let results=Object.values(exam.results),editing=false,busy=false;
 const content=$('#content');
 if(!results.length){
  content.innerHTML='<div class="panel empty">답안지 판독에서 채점을 확정하면 학생 답안이 표시됩니다.</div>';
  return ()=>true;
 }
 const codes=new Set(results.map(r=>r.code));
 content.innerHTML=`<div class="tools"><details class="answer-management" name="answer-management"><summary>학급 자료 관리</summary>
  <div><button id="remove-class">학급 자료 삭제</button></div></details></div>
  <section class="panel">
  <div class="tools"><label>과목 <select id="answer-subject">${subjects.filter(([c])=>codes.has(c)).map(([c,s])=>`<option value="${c}">${s}</option>`).join('')}</select></label>
  <label>학년 <select id="answer-grade"></select></label>
  <label>학급 <select id="answer-class"></select></label>
  <label>번호 <select id="answer-student"></select></label>
  <details class="answer-management" name="answer-management"><summary>학생 자료 관리</summary><div>
   <button id="remove-student"></button></div></details></div>
  <div class="answer-columns"><section><div class="head"><h2>확정 답안</h2><div id="answer-actions"></div></div><div id="answer-detail"></div></section>
  <section><h2>스캔 원본</h2><div id="answer-source"></div></section></div></section>`;
 const student=$('#answer-student'),subject=$('#answer-subject');
 const grade=$('#answer-grade'),room=$('#answer-class');
 function options(select,values,label){
  const previous=select.value;
  select.replaceChildren(...[...new Set(values)].sort().map(v=>new Option(label(v),v)));
  if(values.includes(previous))select.value=previous;
 }
 function subjectIds(){
  return results.filter(r=>r.code===subject.value).map(r=>r.sid);
 }
 function chooseSubject(){
  options(grade,subjectIds().map(id=>id[0]),v=>v+'학년');
  chooseGrade();
 }
 function chooseGrade(){
  options(room,subjectIds().filter(id=>id.startsWith(grade.value)).map(id=>id.slice(1,3)),v=>Number(v)+'반');
  chooseClass();
 }
 function chooseClass(){
  const prefix=grade.value+room.value;
  options(student,subjectIds().filter(id=>id.startsWith(prefix)),id=>Number(id.slice(3))+'번');
  show();
 }
 function renderAnswers(){
  const row=exam.results[subject.value+'-'+student.value];
  $('#remove-student').textContent='이 학생의 '+names[row.code]+' 자료 삭제';
  $('#remove-class').textContent='이 학급의 '+names[row.code]+' 자료 삭제';
  for(const select of [subject,grade,room,student])select.disabled=editing;
  for(const menu of content.querySelectorAll('.answer-management')){
   menu.open=false;
   menu.hidden=editing;
  }
  $('#answer-actions').innerHTML=editing?'<button id="cancel-answers">취소</button> <button id="save-answers" class="primary">저장하기</button>':'<button id="edit-answers">답안 수정</button>';
  const body=row.key.map(([correct,points],i)=>{
   const a=row.answers[i]||'';
   const answer=a.length>1?'복수 ('+[...a].join(', ')+')':a||'무응답';
   const cell=editing?`<input class="answer-value" aria-label="${i+1}번 학생 답" maxlength="9" value="${esc([...a].join(','))}">`:esc(answer);
   return `<tr><th scope="row">${i+1}</th><td>${cell}</td><td>${esc(correct)}</td><td>${a===correct?esc(points):0} / ${esc(points)}</td></tr>`;
  }).join('');
  const identity=[row.sid,exam.roster?.[row.sid]].filter(Boolean).join(' · ');
  $('#answer-detail').innerHTML=`<p class="note">${esc(identity)} · ${esc(names[row.code])} · ${row.total} / ${row.max}점</p>
   <div class="scroll"><table><thead><tr><th>문항</th><th>학생 답</th><th>정답</th><th>득점 / 배점</th></tr></thead><tbody>${body}</tbody></table></div>`;
  if(!editing){
   $('#edit-answers').onclick=()=>{editing=true;renderAnswers();$('.answer-value')?.focus()};
   return;
  }
  $('#cancel-answers').onclick=()=>{if(!busy){editing=false;renderAnswers()}};
  $('#save-answers').onclick=async()=>{
   if(busy)return;
   busy=true;
   const detail=$('#answer-detail');detail.inert=true;$('#answer-actions').inert=true;
   try{
    const nextRow=regradeAnswers(row,Array.from(detail.querySelectorAll('input'),input=>input.value));
    const next={...exam,results:{...exam.results,[row.code+'-'+row.sid]:nextRow}};
    await commit(next);exam=next;results=Object.values(next.results);
    editing=false;renderAnswers();toast('답안과 점수를 저장했습니다.');
   }catch(err){toast(err.message)}
   finally{busy=false;detail.inert=false;$('#answer-actions').inert=false}
  };
 }
 function show(){
  renderAnswers();
  const row=exam.results[subject.value+'-'+student.value];
  const source=$('#answer-source'),file=exam.scans?.[row.scanId];
  if(!file){
   source.textContent='이 답안에는 저장된 원본이 없습니다. 원본 PDF를 다시 판독하고 채점을 확정하면 연결됩니다.';
   return;
  }
  source.innerHTML=`<p class="note">${esc(file.name)} · ${row.page}쪽</p><button type="button" disabled>한 페이지로 보기</button><div class="student-scan">불러오는 중…</div>`;
  const viewer=source.querySelector('.student-scan'),zoom=source.querySelector('button');
  zoom.onclick=()=>{zoom.textContent=viewer.classList.toggle('fit-page')?'너비에 맞춰 보기':'한 페이지로 보기'};
  renderOriginal(file,row,viewer,zoom);
 }
 subject.onchange=chooseSubject;
 grade.onchange=chooseGrade;
 room.onchange=chooseClass;
 student.onchange=show;
 function confirmRemoval(wholeClass){
  $(wholeClass?'#remove-class':'#remove-student').closest('details').open=false;
  const sid=student.value,prefix=sid.slice(0,3);
  const code=subject.value;
  const entries=Object.entries(exam.results).filter(([,r])=>r.code===code&&(wholeClass?r.sid.startsWith(prefix):r.sid===sid));
  const target=(wholeClass?classLabel(prefix):sid+' 학생')+' · '+names[code];
  const phrase=classLabel(prefix)+' '+names[code]+' 삭제';
  const count=new Set(entries.map(([,r])=>r.sid)).size;
  const dialog=popup(`<section class="delete-confirm"><h2>${esc(target)} 자료 삭제</h2>
   <div class="delete-summary"><strong>${esc(exam.name)}</strong><p>${count}명 · ${esc(names[code])} 답안 ${entries.length}건</p></div>
   <p>${wholeClass?'이 학급':'이 학생'}의 ${esc(names[code])} 답안과 성적을 영구 삭제합니다.</p>
   ${wholeClass?`<label>확인을 위해 <strong>${esc(phrase)}</strong>를 입력하세요.<input id="delete-phrase" autocomplete="off"></label>`:''}
   <div class="tools"><button id="delete-cancel" autofocus>취소</button><button id="delete-final" ${wholeClass?'disabled':''}>영구 삭제</button></div></section>`);
  const input=$('#delete-phrase'),final=$('#delete-final'),cancel=$('#delete-cancel');
  if(input)input.oninput=()=>{final.disabled=input.value!==phrase};
  cancel.onclick=()=>dialog.close();
  dialog.oncancel=e=>{if(busy)e.preventDefault()};
  dialog.addEventListener('close',()=>{dialog.oncancel=null},{once:true});
  final.onclick=async()=>{
   if(busy||(input&&input.value!==phrase))return;
   busy=true;dialog.firstElementChild.inert=true;
   try{
    const next=removeResults(exam,entries.map(([key])=>key));
    await commit(next);exam=next;results=Object.values(next.results);dialog.close();
    if(results.length){
     const codes=new Set(results.map(r=>r.code));
     options(subject,subjects.filter(([code])=>codes.has(code)).map(([code])=>code),code=>names[code]);
     chooseSubject();
    }else content.innerHTML='<div class="panel empty">저장된 학생 답안이 없습니다.</div>';
    toast('선택한 자료를 삭제했습니다.');
   }catch(err){toast(err.message)}
   finally{busy=false;dialog.firstElementChild.inert=false}
  };
 }
 $('#remove-student').onclick=()=>confirmRemoval(false);
 $('#remove-class').onclick=()=>confirmRemoval(true);
 chooseSubject();
 return ()=>!busy&&(!editing||confirm('저장하지 않은 답안 수정을 닫을까요?'));
}

async function renderOriginal(file,row,viewer,zoom){
 let pdf;
 try{
  const {openPDF,renderPage}=await import('./pdf-reader.mjs');
  if(!viewer.isConnected)return;
  pdf=await openPDF(file);
  if(!viewer.isConnected)return;
  const canvas=rotate(await renderPage(pdf,row.page),row.angle||0);
  if(!viewer.isConnected)return;
  canvas.setAttribute('aria-label',row.sid+' 스캔 답안지 '+row.page+'쪽');
  viewer.replaceChildren(canvas);
  zoom.disabled=false;
 }catch{
  viewer.textContent='원본 페이지를 표시하지 못했습니다.';
 }finally{
  if(pdf)await pdf.loadingTask.destroy();
 }
}
