import {exams,save} from './store.mjs';
import {subjects,formSVG} from './form-layout.mjs';
import {keys} from './keys.mjs';
import {scanner} from './scan.mjs';
import {reports,bindReports} from './reports.mjs';
import {$,esc,toast,popup,icon} from './ui.mjs';

const tabs={home:'시험 관리',key:'정답·배점',scan:'답안지 판독',report:'성적표'};
const captions={home:'시험을 준비하고 채점 진행 상황을 확인하세요.',key:'과목별 출제 문항과 정답, 배점을 등록하세요.',scan:'스캔한 PDF를 불러오고 전체 판독 결과를 검토하세요.',report:'확정한 점수로 개인·학급 성적표를 출력하세요.'};
let list=[],exam,tab='home',guard=()=>true;
window.addEventListener('unhandledrejection',event=>{toast(event.reason?.message||'작업을 완료하지 못했습니다.')});
async function commit(next){await save(next);list=list.filter(x=>x.id!==next.id);list.push(next);list.sort((a,b)=>b.created-a.created);exam=next}
function selectExam(){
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
 if(!exam){$('#content').innerHTML='<div class="panel empty"><p>사용할 시험을 먼저 만들어 주세요.</p><br><button id="first" class="primary">＋ 새 시험</button></div>';$('#first').onclick=create;return}
 if(tab==='key')guard=keys(exam,commit);
 if(tab==='scan'){const scan=scanner(exam,commit,()=>{tab='report';draw();toast('채점 결과를 저장했습니다.')});guard=scan.leave}
 if(tab==='report'){$('#content').innerHTML=reports(exam);bindReports(exam)}
}
$('#create').onclick=create;
$('#exam').onchange=e=>{if(!guard()){selectExam();return}exam=list.find(x=>x.id===e.target.value);localStorage.setItem('omr-active',exam.id);draw()};
try{list=await exams();exam=list.find(e=>e.id===localStorage.getItem('omr-active'))||list[0];draw()}catch(err){$('#view').textContent='브라우저 저장소를 열 수 없습니다. 사이트 데이터 저장을 허용하고 다시 열어 주세요.'}
