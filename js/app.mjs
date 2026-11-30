import {exams,save,deleteExam,schoolRoster} from './store.mjs';
import {subjects,formSVG} from './form-layout.mjs';
import {roster} from './roster.mjs';
import {keys} from './keys.mjs';
import {scanner} from './scan.mjs';
import {studentAnswers} from './student-answers.mjs';
import {reports,bindReports} from './reports.mjs';
import {$,esc,toast,popup,icon} from './ui.mjs';

const tabs={home:'시험 관리',roster:'학생 관리',key:'정답·배점',scan:'답안지 판독',answers:'학생 답안',report:'성적표'};
const captions={roster:'학급별 학생 명단을 입력하고 확인하세요.',home:'시험을 준비하고 채점 진행 상황을 확인하세요.',key:'과목별 출제 문항과 정답, 배점을 등록하세요.',scan:'스캔한 PDF를 불러오고 전체 판독 결과를 검토하세요.',answers:'학생별 확정 답안과 스캔한 원본을 확인하세요.',report:'확정한 점수로 개인·학급 성적표를 출력하세요.'};
let list=[],exam,school,tab='home',guard=()=>true;
window.addEventListener('unhandledrejection',event=>{toast(event.reason?.message||'작업을 완료하지 못했습니다.')});
async function commit(next){await save(next);list=list.filter(x=>x.id!==next.id);list.push(next);list.sort((a,b)=>b.created-a.created);exam=next}
async function commitRoster(next){await save(next,'school');school=next}
function selectExam(){
 $('#exam').hidden=$('#create').hidden=tab==='roster';
 $('#delete-exam').hidden=tab!=='home'||!exam;
 $('#exam').innerHTML=list.length?list.map(e=>'<option value="'+esc(e.id)+'" '+(exam?.id===e.id?'selected':'')+'>'+esc(e.name)+'</option>').join(''):'<option>등록된 시험 없음</option>';
}
function navigate(next){if(!guard())return;tab=next;draw()}
function create(){
 const d=popup('<form id="newform"><h2>새 시험 만들기</h2><label>시험명<input autofocus required maxlength="80" id="title" placeholder="예: 2학년 2학기 기말고사"></label><div class="tools"><button type="button" id="cancel">취소</button><button class="primary">시험 만들기</button></div></form>');
 $('#cancel').onclick=()=>d.close();$('#newform').onsubmit=async e=>{e.preventDefault();const name=$('#title').value.trim();if(!name)return;
 if(!guard())return;const next={id:crypto.randomUUID(),name,created:Date.now(),keys:{},results:{}};
 try{await commit(next);localStorage.setItem('omr-active',next.id);d.close();tab='key';draw()}catch(err){toast(err.message)}
 };
}
function dashboard(){
 const results=Object.values(exam?.results||{}),keyCount=Object.keys(exam?.keys||{}).length;
 $('#content').innerHTML='<div class="hero"><div class="hero-copy"><h2>공통 OMR 답안지</h2><p class="note">A4 세로 단면 · 40문항 · 5지선다</p><a class="btn primary" href="./omr-a4-card.pdf" download="공통 OMR 답안지.pdf">'+icon('download')+' 답안지 PDF 다운로드</a></div><div class="paper" aria-hidden="true">'+formSVG()+'</div></div><div class="cards">'+[['key','정답·배점 입력',keyCount+'개 과목 등록'],['scan','스캔 PDF 판독','학번·답안 일괄 검토'],['report','성적표 출력',new Set(results.map(r=>r.sid)).size+'명 채점 확정']].map(([k,t,n])=>'<button class="card" data-go="'+k+'">'+icon(k)+'<strong>'+t+'</strong><small>'+n+'</small></button>').join('')+'</div><div class="panel"><div class="head"><h2>과목별 진행 현황</h2><span class="pill">'+keyCount+'개 과목</span></div>'+(keyCount?'<table><thead><tr><th>과목</th><th>문항</th><th>채점 인원</th></tr></thead><tbody>'+subjects.filter(([c])=>exam.keys[c]).map(([c,s])=>'<tr><td>'+s+'</td><td>'+exam.keys[c].length+'</td><td>'+results.filter(r=>r.code===c).length+'명</td></tr>').join('')+'</tbody></table>':'<div class="empty">'+(exam?'첫 과목의 정답표를 등록하세요.':'새 시험을 만들면 과목별 진행 상황이 표시됩니다.')+'</div>')+'</div>';
 $('#content').querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>navigate(b.dataset.go));
}
function draw(){
 guard=()=>true;selectExam();$('#printout').innerHTML='';
 $('#nav').innerHTML=Object.entries(tabs).map(([k,v])=>'<button data-tab="'+k+'" class="'+(k===tab?'active':'')+'" '+(k===tab?'aria-current="page"':'')+'>'+icon(k)+v+'</button>').join('');
 $('#nav').querySelectorAll('button').forEach(b=>b.onclick=()=>{if(b.dataset.tab!==tab)navigate(b.dataset.tab)});
 $('#crumb').textContent='작업 공간 / '+tabs[tab];$('#view').innerHTML='<h1>'+tabs[tab]+'</h1><p class="sub">'+captions[tab]+'</p><div id="content"></div>';
 if(tab==='home'){dashboard();return}
 if(tab==='roster'){guard=roster(school,commitRoster);return}
 if(!exam){$('#content').innerHTML='<div class="panel empty"><p>사용할 시험을 먼저 만들어 주세요.</p><br><button id="first" class="primary">＋ 새 시험</button></div>';$('#first').onclick=create;return}

 if(tab==='key')guard=keys(exam,commit);
 if(tab==='scan'){const scan=scanner(exam,commit,()=>{tab='report';draw();toast('채점 결과를 저장했습니다.')});guard=scan.leave}
 if(tab==='answers')guard=studentAnswers({...exam,roster:school.roster},commit);
 if(tab==='report'){const reportExam={...exam,roster:school.roster};$('#content').innerHTML=reports(reportExam);bindReports(reportExam)}
}
$('#create').onclick=create;
$('#delete-exam').onclick=()=>{
 const target=exam;
 if(!target||tab!=='home')return;
 const phrase='시험을 삭제합니다.';
 const keyCount=Object.keys(target.keys).length;
 const resultCount=Object.keys(target.results).length;
 const dialog=popup(`<section class="delete-confirm" aria-labelledby="delete-heading">
  <h2 id="delete-heading">시험 삭제</h2>
  <div class="delete-summary"><strong>${esc(target.name)}</strong>
   <p>과목 정답표 ${keyCount}개 · 채점 결과 ${resultCount}건</p></div>
  <p>이 시험의 정답표, 채점 결과와 저장된 스캔 원본을 영구 삭제합니다.</p>
  <label>아래 문구를 마침표까지 입력하세요.
   <strong>${phrase}</strong>
   <input id="delete-phrase" aria-label="시험 삭제 확인 문구" autofocus autocomplete="off" spellcheck="false">
  </label>
  <p id="delete-error" role="alert"></p>
  <div class="tools"><button id="delete-cancel">취소</button>
   <button id="delete-final" disabled>영구 삭제</button></div>
 </section>`);
 const input=$('#delete-phrase'),confirmButton=$('#delete-final'),cancel=$('#delete-cancel');
 let deleting=false;
 function sync(){confirmButton.disabled=deleting||input.value!==phrase}
 function preventBusyClose(event){if(deleting)event.preventDefault()}
 dialog.addEventListener('cancel',preventBusyClose);
 dialog.addEventListener('close',()=>dialog.removeEventListener('cancel',preventBusyClose),{once:true});
 input.oninput=sync;
 cancel.onclick=()=>dialog.close();
 confirmButton.onclick=async()=>{
  if(deleting||input.value!==phrase)return;
  deleting=true;sync();input.disabled=true;cancel.disabled=true;
  try{
   await deleteExam(target);
  }catch(err){
   $('#delete-error').textContent=err.message;
   deleting=false;input.disabled=false;cancel.disabled=false;sync();return;
  }
  list=list.filter(item=>item.id!==target.id);
  try{list=await exams()}catch{/* The committed deletion is already reflected locally. */}
  exam=list[0];
  if(exam)localStorage.setItem('omr-active',exam.id);
  else localStorage.removeItem('omr-active');
  dialog.close();draw();toast('시험을 삭제했습니다.');
 };
};
$('#exam').onchange=e=>{if(!guard()){selectExam();return}exam=list.find(x=>x.id===e.target.value);localStorage.setItem('omr-active',exam.id);draw()};
try{list=await exams();school=await schoolRoster(list);exam=list.find(e=>e.id===localStorage.getItem('omr-active'))||list[0];draw()}catch(err){$('#view').textContent='브라우저 저장소를 열 수 없습니다. 사이트 데이터 저장을 허용하고 다시 열어 주세요.'}
