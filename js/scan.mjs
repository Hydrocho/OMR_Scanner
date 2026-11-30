import {names,subjects} from './form-layout.mjs';
import {grade,warnings,identityIssues,classLabel,batchIdentityChanges,reviewPageIndices,inferScanCriteria,pagesForGrading,unidentifiedPages} from './core.mjs';
import {recognize,rotate} from './recognize.mjs';
import {$,esc,toast,popup,subjectOptions} from './ui.mjs';

function issueLines(messages){
 return messages.map(message=>{
  const mismatch=message.startsWith('학급 불일치')||message.startsWith('과목 불일치');
  return '<span class="'+(mismatch?'scan-mismatch':'scan-issue')+'">'+esc(message)+'</span>';
 }).join('');
}

function displayAnswer(value){
 return /^[1-5]+$/.test(value)?[...value].join(','):value;
}

export function scanner(exam,commit,finished){
 const keyedSubjects=subjects.filter(([code])=>exam.keys[code]?.length);
 let expectedClass,expectedSubject;
 let pdf,sourceFile,pages=[],hideOrder=false,onlyIssues=false,sortByNumber=false,busy=false,filename='';
 function releasePDF(){
  const task=pdf?.loadingTask;
  pdf=null;
  task?.destroy().catch(err=>console.warn('PDF 정리 실패',err));
 }
 const issues=(i,page)=>warnings(pages,i,exam,hideOrder,expectedClass,expectedSubject,page,sortByNumber);
 const signature=i=>JSON.stringify(issues(i));
 const pending=i=>!pages[i].skip&&issues(i).length&&pages[i].approval!==signature(i);
 const roomOptions=Array.from({length:10},(_,i)=>{
  const number=i+1;
  return `<option value="${String(number).padStart(2,'0')}">${number}반</option>`;
 }).join('');
 const subjectHintId=keyedSubjects.length<subjects.length?'scan-subject-help':'';
 function reset(){ $('#content').innerHTML='<div class="panel"><h2>PDF 일괄 판독</h2><p class="sub">기준을 비워 두면 PDF에서 가장 많이 읽힌 과목·학년·반을 자동으로 선택합니다. 채점 확정 시 원본 PDF도 이 브라우저에 저장합니다.</p><div class="tools"><label>기준 과목 <select id="scan-subject"'+(subjectHintId?' aria-describedby="scan-subject-help"':'')+'><option value="">자동 선택</option>'+subjectOptions(keyedSubjects,undefined,{showCode:false})+'</select></label><label>기준 학년 <select id="scan-grade"><option value="">자동 선택</option><option value="1">1학년</option><option value="2">2학년</option><option value="3">3학년</option></select></label><label>기준 반 <select id="scan-room"><option value="">자동 선택</option>'+roomOptions+'</select></label></div>'+(subjectHintId?'<p id="scan-subject-help" class="note">찾는 과목이 보이지 않으면 <strong>정답·배점</strong>에서 해당 과목의 정답과 문항별 배점을 등록하세요.</p>':'')+'<label class="drop">스캔한 답안지 PDF<input id="file" type="file" accept="application/pdf,.pdf"></label><p id="progress" role="status" class="note"></p></div>';
 const subjectSelect=$('#scan-subject'),gradeSelect=$('#scan-grade'),room=$('#scan-room');
 if(!keyedSubjects.length){
  subjectSelect.disabled=true;
 }
 function review(){
  expectedSubject=subjectSelect.value;
  expectedClass=gradeSelect.value+room.value;
  draw();
 }
 $('#file').onchange=async e=>{const file=e.target.files[0];if(!file)return;
 const selected={subject:subjectSelect.value,grade:gradeSelect.value,room:room.value};
 subjectSelect.disabled=gradeSelect.disabled=room.disabled=true;
 busy=true;e.target.disabled=true;
 try{
 const {openPDF,renderPage}=await import('./pdf-reader.mjs');pdf=await openPDF(file);filename=file.name;sourceFile=file;
 for(let n=1;n<=pdf.numPages;n++){
 $('#progress').textContent=n+' / '+pdf.numPages+'쪽 판독 중';
 try{const canvas=await renderPage(pdf,n);pages.push({...recognize(canvas),n})}
 catch{pages.push({sid:'',code:'',aligned:false,n,angle:0,answers:Array(40).fill(''),uncertain:[],failed:true})}
 }
 const criteria=inferScanCriteria(pages,selected);
 if(criteria.subject && !exam.keys[criteria.subject]?.length){
  subjectSelect.add(new Option(names[criteria.subject]+' (정답표 미등록)',criteria.subject));
 }
 subjectSelect.value=criteria.subject;gradeSelect.value=criteria.grade;room.value=criteria.room;
 if(criteria.subject&&criteria.grade&&criteria.room){
  review();
 }else{
  const progress=$('#progress');
  progress.textContent='판독 완료. 최다 응답이 같거나 판독값이 없는 항목은 기준을 직접 선택하세요. ';
  if(!criteria.subject&&!keyedSubjects.length){
   subjectSelect.innerHTML='<option value="">과목 선택</option>'+subjectOptions(subjects,undefined,{showCode:false});
  }
  subjectSelect.disabled=gradeSelect.disabled=room.disabled=false;
  const next=document.createElement('button');next.textContent='판독 결과 검토';progress.append(next);
  function update(){next.disabled=!subjectSelect.value||!gradeSelect.value||!room.value}
  subjectSelect.onchange=gradeSelect.onchange=room.onchange=update;
  update();next.onclick=review;
 }
 }catch(err){pages=[];$('#progress').textContent='PDF를 열 수 없습니다. '+err.message;subjectSelect.disabled=gradeSelect.disabled=room.disabled=e.target.disabled=false;e.target.value=''}finally{busy=false}
 };
 }
 function draw(){
 const changes=batchIdentityChanges(pages,expectedClass,expectedSubject);
 const missingIds=unidentifiedPages(pages);
 const finishButton='<button type="button" data-finish class="primary" '+(missingIds.length?'disabled aria-describedby="id-block"':'')+'>채점 확정</button>';
 const remaining=pages.filter((p,i)=>pending(i)).length;
 $('#content').innerHTML='<div class="panel"><div class="head"><div><h2>전체 판독 검토</h2><dl class="scan-summary"><div><dt>파일명</dt><dd>'+esc(filename)+'</dd></div><div><dt>판독 기준</dt><dd>'+classLabel(expectedClass)+' · '+names[expectedSubject]+'</dd></div><div><dt>확인 대기</dt><dd><strong class="'+(remaining?'scan-pending':'')+'">'+remaining+'쪽</strong> / 전체 '+pages.length+'쪽</dd></div></dl></div>'+finishButton+'</div>'+(missingIds.length?'<p id="id-block" class="warn">학번 미확인 · 원본 '+missingIds.join(', ')+'쪽의 학번을 수정하거나 해당 쪽을 채점에서 제외하세요.</p>':'')+'<div class="tools"><label><input type="checkbox" id="hide" '+(hideOrder?'checked':'')+'> 이 PDF의 순서 경고 숨기기</label><label><input type="checkbox" id="only" '+(onlyIssues?'checked':'')+'> 확인할 항목만</label><label><input type="checkbox" id="sort-number" '+(sortByNumber?'checked':'')+'> 학생 입력 번호대로 정렬하기</label><button id="batch-identity" '+(changes.length?'':'disabled')+'>학급·과목 일괄 바꾸기</button></div><div class="scroll"><table><thead><tr><th>쪽</th><th>학번</th><th>과목</th><th>검토 상태</th><th>원본</th></tr></thead><tbody>'+reviewPageIndices(pages,sortByNumber).map(i=>{
 const p=pages[i];
 if(onlyIssues&&!pending(i))return '';
 return '<tr><td>'+p.n+'</td><td>'+esc(p.sid||'미확인')+'</td><td>'+esc(names[p.code]||'미확인')+'</td><td class="'+(pending(i)?'warn':'')+'">'+(p.skip?'제외':pending(i)?issueLines(issues(i)):'확인 완료')+'</td><td><button data-page="'+i+'">검토</button></td></tr>';
 }).join('')+'</tbody></table></div><div class="scan-footer">'+finishButton+'</div></div>';
 $('#sort-number').onchange=e=>{sortByNumber=e.target.checked;draw()};
 $('#batch-identity').onclick=()=>{
  for(const {page,sid,code} of changes){
   Object.assign(page,{sid,code});
   delete page.approval;
  }
  draw();
  toast(changes.length+'쪽의 학급·과목을 기준에 맞게 변경했습니다.');
 };
 $('#hide').onchange=e=>{hideOrder=e.target.checked;draw()};$('#only').onchange=e=>{onlyIssues=e.target.checked;draw()};
 $('#content').querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>edit(+b.dataset.page));
 const finishButtons=$('#content').querySelectorAll('[data-finish]');
 async function finishGrading(){
 if(busy)return;
 let use;
 try{use=pagesForGrading(pages,exam.keys,sortByNumber)}catch(err){toast(err.message);return}
 const next=structuredClone(exam);
 const scanId=crypto.randomUUID();
 next.scans??={};
 next.scans[scanId]=sourceFile;
 for(const p of use){const key=exam.keys[p.code];next.results[p.code+'-'+p.sid]={scanId,page:p.n,angle:p.angle,sid:p.sid,code:p.code,key:structuredClone(key),answers:p.answers.slice(0,key.length),...grade(key,p.answers)}}
 const used=new Set(Object.values(next.results).map(r=>r.scanId));
 for(const id of Object.keys(next.scans))if(!used.has(id))delete next.scans[id];
 busy=true;finishButtons.forEach(button=>button.disabled=true);
 try{await commit(next)}catch(err){toast(err.message);finishButtons.forEach(button=>button.disabled=false);return}finally{busy=false}
 pages=[];releasePDF();finished();
 }
 finishButtons.forEach(button=>button.onclick=finishGrading);
 }
 async function edit(i){
 const p=pages[i],draft=p.answers.slice();let canvas;
 const needsCorrection=!p.sid.startsWith(expectedClass)||p.code!==expectedSubject;
 const autoAction=needsCorrection?'<button id="auto-correct">학급·과목 번호 자동 변경</button>':'';
 const identityInputs=[
  ['review-grade','학년',p.sid.slice(0,1),1],
  ['review-room','반',p.sid.slice(1,3),2],
  ['review-number','번호',p.sid.slice(3),2]
 ].map(([id,label,value,length])=>`<label>${label}<input id="${id}" class="identity-part" inputmode="numeric" maxlength="${length}" size="2" value="${esc(value)}"></label>`).join('');
 const d=popup(`<div class="review">
  <div class="head"><h2>${p.n}쪽 원본 검토</h2><button id="close">닫기</button></div>
  <div class="reviewgrid">
   <div class="review-preview">
    <button id="zoom">원본 확대 / 축소</button>
    <div class="scanview" id="source">원본 불러오는 중…</div>
    <canvas id="crop" class="crop" hidden></canvas>
   </div>
   <div class="review-answers">
    <p id="review-issues" class="note" aria-live="polite"></p>
    <div class="tools">${identityInputs}<label>과목<select id="subject"><option value="">과목 선택</option>${subjectOptions(keyedSubjects,p.code,{showCode:false})}</select></label></div>
    <p class="note">답을 클릭하면 원본 줄이 확대됩니다. 무응답은 빈칸으로 두고, 복수 마킹은 1,2처럼 입력하세요.</p>
    <div class="ansgrid" id="answers"></div>
   </div>
  </div>
  <div class="review-footer">
   <p id="existing" class="warn"></p><p id="editerr" role="alert"></p>
   <div class="tools review-actions"><label><input id="skip" type="checkbox" ${p.skip?'checked':''}> 이 페이지 채점 제외</label>
    ${autoAction}<button id="cancel-review">취소하기</button><button id="accept" class="primary">저장하기</button></div>
  </div>
 </div>`);
 $('#cancel-review').onclick=$('#close').onclick=()=>d.close();$('#zoom').onclick=()=>$('#source').classList.toggle('zoom');
 const key=()=>exam.keys[$('#subject').value];
 function answers(){
 const count=key()?.length||draft.length;
 $('#answers').innerHTML=draft.slice(0,count).map((a,n)=>'<label>'+ (n+1)+'번<input data-ans="'+n+'" value="'+esc(displayAnswer(a))+'" maxlength="9" inputmode="text" class="'+(!a||a.length>1||p.uncertain.includes(n)?'invalid':'')+'"></label>').join('');
 refreshIdentity();
 }
 const gradeInput=$('#review-grade'),roomInput=$('#review-room'),numberInput=$('#review-number');
 const twoDigits=value=>/^\d{1,2}$/.test(value)?value.padStart(2,'0'):value;
 const currentSid=()=>gradeInput.value+twoDigits(roomInput.value)+twoDigits(numberInput.value);
 function refreshIssues(){
  const page={...p,sid:currentSid(),code:$('#subject').value||(!exam.keys[p.code]?p.code:''),answers:draft,skip:$('#skip').checked};
  $('#review-issues').innerHTML=issueLines(issues(i,page))||(page.skip?'채점 제외':'정상 판독');
 }
 function refreshIdentity(){
  refreshIssues();
  const code=$('#subject').value,sid=currentSid();
  const validNumber=/^(?!00)\d{2}$/.test(twoDigits(numberInput.value));
  const duplicate=pages.some((other,index)=>index!==i&&!other.skip&&other.code===code&&other.sid===sid);
  gradeInput.setAttribute('aria-invalid',String(gradeInput.value!==expectedClass[0]));
  roomInput.setAttribute('aria-invalid',String(twoDigits(roomInput.value)!==expectedClass.slice(1)));
  numberInput.setAttribute('aria-invalid',String(!validNumber||duplicate));
  if(needsCorrection)$('#auto-correct').disabled=$('#skip').checked||p.failed||!validNumber||
   (sid.startsWith(expectedClass)&&code===expectedSubject);
  const r=exam.results[code+'-'+sid];
  $('#existing').textContent=r?'기존 결과 '+r.total+' / '+r.max+'점이 있습니다. 이 페이지를 반영하고 채점을 확정하면 기존 결과를 교체합니다.':'';
 }
 $('#skip').onchange=refreshIdentity;
 $('#subject').onchange=answers;
 for(const field of [gradeInput,roomInput,numberInput])field.oninput=refreshIdentity;
 answers();
 $('#answers').oninput=e=>{
  const n=Number(e.target.dataset.ans),value=e.target.value.trim();
  draft[n]=/^[1-5](?:,?[1-5])*$/.test(value)?value.replaceAll(',',''):value;
  e.target.classList.toggle('invalid',draft[n].length!==1||p.uncertain.includes(n)||!/^[1-5]$/.test(draft[n]));
  refreshIssues();
 };
 $('#answers').onfocusout=e=>{e.target.value=displayAnswer(draft[Number(e.target.dataset.ans)])};
 if(needsCorrection)$('#auto-correct').onclick=()=>{
  gradeInput.value=expectedClass[0];roomInput.value=expectedClass.slice(1);
  $('#subject').value=expectedSubject;
  $('#editerr').textContent='';
  answers();
 };
 $('#answers').onfocusin=e=>{const row=p.centers?.[+e.target.dataset.ans];if(!row||!canvas)return;
 const xs=row.map(v=>v[0]),ys=row.map(v=>v[1]),x=Math.min(...xs)-60,y=Math.min(...ys)-14,w=Math.max(...xs)-x+18,h=Math.max(...ys)-y+14;
 const crop=$('#crop');crop.hidden=false;crop.width=w;crop.height=h;crop.getContext('2d').drawImage(canvas,x,y,w,h,0,0,w,h);
 };
 $('#accept').onclick=()=>{
 const sid=currentSid(),code=$('#subject').value,skip=$('#skip').checked;
 const fail=msg=>$('#editerr').textContent=msg;
 if(!skip){
 if(!/^[1-3]\d{4}$/.test(sid)||sid.slice(1,3)==='00'||sid.endsWith('00'))return fail('5자리 학번의 학년·반·번호를 확인하세요.');
 const conflicts=identityIssues(pages,i,{sid,code},expectedClass);
 if(conflicts.length)return fail(conflicts.join(' · ')+' — 학번·과목을 수정하거나 해당 페이지를 제외하세요.');
 if(key()?.length>draft.length)return fail('정답표 문항 수가 답안지 양식을 초과합니다. 과목을 확인하세요.');
 if(!key())return fail((names[code]||'선택한 과목')+' 정답표가 필요합니다. 정답·배점에서 등록하세요.');
 if(p.failed)return fail('원본 페이지를 열 수 없습니다. 이 페이지를 제외하고 다시 스캔하세요.');
 if(draft.slice(0,key().length).some(a=>!/^[1-5]*$/.test(a)||new Set(a).size!==a.length))return fail('답안은 서로 다른 1~5 숫자로 입력하세요.');
 }
 Object.assign(p,{sid,code,answers:draft,skip,subjectReviewed:!skip});p.approval=signature(i);d.close();draw();
 };
 const sourceNode=$('#source');try{const {renderPage}=await import('./pdf-reader.mjs');const rendered=await renderPage(pdf,p.n);if(!d.open||!d.contains(sourceNode))return;canvas=rotate(rendered,p.angle);sourceNode.replaceChildren(canvas)}catch{if(d.open&&d.contains(sourceNode))sourceNode.textContent='원본을 불러올 수 없습니다.'}
 }
 reset();return {leave(){if(busy){toast('현재 작업이 끝날 때까지 기다려 주세요.');return false}if(pages.length&&!confirm('현재 PDF의 미확정 검토를 닫을까요?'))return false;releasePDF();return true}};
}
