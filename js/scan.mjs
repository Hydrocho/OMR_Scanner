import {names,subjects} from './form-layout.mjs';
import {grade,warnings} from './core.mjs';
import {recognize,rotate} from './recognize.mjs';
import {$,esc,toast,popup,subjectOptions} from './ui.mjs';

export function scanner(exam,commit,finished){
 let pdf,pages=[],hideOrder=false,onlyIssues=false,busy=false,filename='';
 const issues=i=>warnings(pages,i,exam,hideOrder);
 const signature=i=>JSON.stringify(issues(i));
 const pending=i=>!pages[i].skip&&issues(i).length&&pages[i].approval!==signature(i);
 function reset(){ $('#content').innerHTML='<div class="panel"><h2>PDF 일괄 판독</h2><p class="sub">공통 OMR 양식을 스캔한 PDF를 선택하세요. 과목코드에 따라 정답표를 연결합니다.</p><label class="drop">스캔한 답안지 PDF<input id="file" type="file" accept="application/pdf,.pdf"></label><p id="progress" role="status" class="note"></p></div>';
 $('#file').onchange=async e=>{const file=e.target.files[0];if(!file)return;
 if(!Object.keys(exam.keys).length){toast('먼저 과목 정답표를 저장하세요.');e.target.value='';return}
 busy=true;e.target.disabled=true;
 try{
 const {openPDF,renderPage}=await import('./pdf-reader.mjs');pdf=await openPDF(file);filename=file.name;
 for(let n=1;n<=pdf.numPages;n++){
 $('#progress').textContent=n+' / '+pdf.numPages+'쪽 판독 중';
 try{const canvas=await renderPage(pdf,n);pages.push({...recognize(canvas),n})}
 catch{pages.push({sid:'',code:'',aligned:false,n,angle:0,answers:Array(40).fill(''),uncertain:[],failed:true})}
 }
 draw();
 }catch(err){pages=[];$('#progress').textContent='PDF를 열 수 없습니다. '+err.message;e.target.disabled=false;e.target.value=''}finally{busy=false}
 };
 }
 function draw(){
 const remaining=pages.filter((p,i)=>pending(i)).length;
 $('#content').innerHTML='<div class="panel"><div class="head"><div><h2>전체 판독 검토</h2><p class="note">'+esc(filename)+' · '+pages.length+'쪽 · 확인 대기 '+remaining+'쪽</p></div><button id="finish" class="primary">채점 확정</button></div><div class="tools"><label><input type="checkbox" id="hide" '+(hideOrder?'checked':'')+'> 이 PDF의 순서 경고 숨기기</label><label><input type="checkbox" id="only" '+(onlyIssues?'checked':'')+'> 확인할 항목만</label></div><div class="scroll"><table><thead><tr><th>쪽</th><th>학번</th><th>과목</th><th>검토 상태</th><th>원본</th></tr></thead><tbody>'+pages.map((p,i)=>{
 if(onlyIssues&&!pending(i))return '';
 return '<tr><td>'+p.n+'</td><td>'+esc(p.sid||'미확인')+'</td><td>'+esc(names[p.code]||'미확인')+'</td><td class="'+(pending(i)?'warn':'')+'">'+esc(p.skip?'제외':pending(i)?issues(i).join(' · '):'확인 완료')+'</td><td><button data-page="'+i+'">검토</button></td></tr>';
 }).join('')+'</tbody></table></div></div>';
 $('#hide').onchange=e=>{hideOrder=e.target.checked;draw()};$('#only').onchange=e=>{onlyIssues=e.target.checked;draw()};
 $('#content').querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>edit(+b.dataset.page));
 $('#finish').onclick=async e=>{
 if(remaining){toast('확인 대기 중인 페이지를 먼저 검토하세요.');return}
 const use=pages.filter(p=>!p.skip);if(!use.length){toast('채점할 페이지가 없습니다.');return}
 if(new Set(use.map(p=>p.code+'-'+p.sid)).size!==use.length){toast('중복된 페이지 중 사용할 한 장만 남기세요.');return}
 const next=structuredClone(exam);
 for(const p of use){const key=exam.keys[p.code];next.results[p.code+'-'+p.sid]={sid:p.sid,code:p.code,key:structuredClone(key),answers:p.answers.slice(0,key.length),...grade(key,p.answers)}}
 busy=true;e.target.disabled=true;
 try{await commit(next);pages=[];await pdf.destroy();pdf=null;finished()}catch(err){toast(err.message);e.target.disabled=false}finally{busy=false}
 };
 }
 async function edit(i){
 const p=pages[i],draft=p.answers.slice();let canvas;
 const d=popup('<div class="review"><div class="head"><h2>'+p.n+'쪽 원본 검토</h2><button id="close">닫기</button></div><p class="note">'+esc(issues(i).join(' · ')||'정상 판독')+'</p><div class="reviewgrid"><div><button id="zoom">원본 확대 / 축소</button><div class="scanview" id="source">원본 불러오는 중…</div><canvas id="crop" class="crop" hidden></canvas></div><div><div class="tools"><label>학번<input id="sid" maxlength="5" size="6" value="'+esc(p.sid)+'"></label><label>과목<select id="subject"><option value="">과목 선택</option>'+subjectOptions(subjects,p.code)+'</select></label></div><p class="note">답을 클릭하면 원본 줄이 확대됩니다. 무응답은 빈칸, 복수 마킹은 13처럼 입력하세요.</p><div class="ansgrid" id="answers"></div><label><input id="skip" type="checkbox" '+(p.skip?'checked':'')+'> 이 페이지 채점 제외</label><p id="existing" class="warn"></p><p id="editerr" role="alert"></p><div class="tools"><button id="accept" class="primary">검토 반영</button></div></div></div></div>');
 $('#close').onclick=()=>d.close();$('#zoom').onclick=()=>$('#source').classList.toggle('zoom');
 const key=()=>exam.keys[$('#subject').value];
 function answers(){
 const count=key()?.length||draft.length;
 $('#answers').innerHTML=draft.slice(0,count).map((a,n)=>'<label>'+ (n+1)+'번<input data-ans="'+n+'" value="'+esc(a)+'" maxlength="5" inputmode="numeric" class="'+(!a||a.length>1||p.uncertain.includes(n)?'invalid':'')+'"></label>').join('');
 existing();
 }
 function existing(){const r=exam.results[$('#subject').value+'-'+$('#sid').value];$('#existing').textContent=r?'기존 결과 '+r.total+' / '+r.max+'점이 있습니다. 이 페이지를 반영하고 채점을 확정하면 기존 결과를 교체합니다.':''}
 $('#subject').onchange=answers;$('#sid').oninput=existing;answers();
 $('#answers').oninput=e=>{draft[+e.target.dataset.ans]=e.target.value.trim()};
 $('#answers').onfocusin=e=>{const row=p.centers?.[+e.target.dataset.ans];if(!row||!canvas)return;
 const xs=row.map(v=>v[0]),ys=row.map(v=>v[1]),x=Math.min(...xs)-60,y=Math.min(...ys)-14,w=Math.max(...xs)-x+18,h=Math.max(...ys)-y+14;
 const crop=$('#crop');crop.hidden=false;crop.width=w;crop.height=h;crop.getContext('2d').drawImage(canvas,x,y,w,h,0,0,w,h);
 };
 $('#accept').onclick=()=>{
 const sid=$('#sid').value.trim(),code=$('#subject').value,skip=$('#skip').checked;
 const fail=msg=>$('#editerr').textContent=msg;
 if(!skip){
 if(!/^[1-3]\d{4}$/.test(sid)||sid.slice(1,3)==='00'||sid.endsWith('00'))return fail('5자리 학번의 학년·반·번호를 확인하세요.');
 if(key()?.length>draft.length)return fail('정답표 문항 수가 답안지 양식을 초과합니다. 과목을 확인하세요.');
 if(!key())return fail('정답표가 등록된 과목을 선택하세요.');
 if(p.failed)return fail('원본 페이지를 열 수 없습니다. 이 페이지를 제외하고 다시 스캔하세요.');
 if(draft.slice(0,key().length).some(a=>!/^[1-5]*$/.test(a)||new Set(a).size!==a.length))return fail('답안은 서로 다른 1~5 숫자로 입력하세요.');
 }
 Object.assign(p,{sid,code,answers:draft,skip});p.approval=signature(i);d.close();draw();
 };
 const sourceNode=$('#source');try{const {renderPage}=await import('./pdf-reader.mjs');const rendered=await renderPage(pdf,p.n);if(!d.open||!d.contains(sourceNode))return;canvas=rotate(rendered,p.angle);sourceNode.replaceChildren(canvas)}catch{if(d.open&&d.contains(sourceNode))sourceNode.textContent='원본을 불러올 수 없습니다.'}
 }
 reset();return {leave(){if(busy){toast('현재 작업이 끝날 때까지 기다려 주세요.');return false}if(pages.length&&!confirm('현재 PDF의 미확정 검토를 닫을까요?'))return false;pdf?.destroy();return true}};
}
