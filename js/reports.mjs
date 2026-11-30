import {names,subjects} from './form-layout.mjs';
import {esc,$} from './ui.mjs';
import {classLabel} from './core.mjs';
function studentIds(exam){
 return [...new Set([...Object.keys(exam.roster||{}),...Object.values(exam.results).map(r=>r.sid)])].sort();
}
function reportSubjects(exam){
 const codes=new Set([...Object.keys(exam.keys||{}),...Object.keys(exam.keyDrafts||{}),...Object.values(exam.results).map(r=>r.code)]);
 return subjects.filter(([code])=>codes.has(code));
}
function sumScores(scores){
 return Number(scores.reduce((sum,score)=>sum+score,0).toPrecision(15));
}
function table(head,body){return '<table><thead><tr>'+head.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+body.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'}
export function individual(exam,sid,rows){
 const identity=[sid,exam.roster?.[sid]].filter(Boolean).map(esc).join(' · ');
 const heading='<article class="report individual"><h2>개인 성적표</h2><p class="meta">'+esc(exam.name)+' · 학번 '+identity+'</p>';
 if(!rows.length)return heading+'<p>아직 확정된 과목이 없습니다.</p></article>';
 const parts=[];
 for(let start=0;start<Math.max(...rows.map(r=>r.symbols.length));start+=20){
 const n=Math.min(20,Math.max(...rows.map(r=>r.symbols.length))-start);
 const nums=Array.from({length:n},(_,i)=>start+i+1);
 parts.push(table(['과목','점수/만점',...nums],rows.map(r=>[names[r.code],r.total+'/'+r.max,...nums.map(i=>r.symbols[i-1]??'')])));
 }
 return heading+'<p><strong>총점 '+sumScores(rows.map(r=>r.total))+'점</strong> · 확정 '+rows.length+'/'+reportSubjects(exam).length+'과목</p>'+parts.join('')+'<p>정답 .　 오답 1~5 (내가 고른 번호)　 무 무응답　 복 복수응답　 빈칸 미출제</p></article>';
}
export function classReport(exam,prefix,sortBy='sid',direction='asc'){
 const ids=studentIds(exam).filter(id=>id.startsWith(prefix));
 const named=ids.some(id=>Object.hasOwn(exam.roster||{},id));
 const columns=reportSubjects(exam).map(([code,name])=>{
  const scores=ids.map(id=>exam.results[code+'-'+id]?.total).filter(score=>score!=null);
  const count=scores.length;
  const status=count===0?'미채점':count===ids.length?'완료':'부분 채점';
  const average=count?Number((scores.reduce((sum,value)=>sum+value,0)/count).toFixed(2)):'—';
  return {code,name,status,average,count};
 });
 const complete=columns.filter(c=>c.status==='완료').length;
 const summary=complete && complete===columns.length?'모든 과목 채점 완료':columns.length+'과목 중 '+complete+'과목 완료';
 const students=ids.map(id=>{
  const scores=columns.map(c=>exam.results[c.code+'-'+id]?.total);
  const graded=scores.filter(value=>value!=null);
  const total=graded.length?sumScores(graded):null;
  const value=sortBy==='total'?total:sortBy==='sid'?Number(id):exam.results[sortBy+'-'+id]?.total;
  return {id,scores,total,value};
 });
 students.sort((a,b)=>{
  if(a.value==null || b.value==null)return Number(a.value==null)-Number(b.value==null)||a.id.localeCompare(b.id);
  return (a.value-b.value)*(direction==='desc'?-1:1)||a.id.localeCompare(b.id);
 });
 const spacer=named?['']:[];
 const rows=[['채점 현황',...spacer,...columns.map(c=>c.status+' ('+c.count+'/'+ids.length+'명)'),'—']];
 for(const {id,scores,total} of students)rows.push([id,...(named?[exam.roster[id]??'명단 외']:[]),...scores.map(v=>v??'미확정'),total??'미확정']);
 const totals=students.map(s=>s.total).filter(v=>v!=null);
 rows.push(['평균',...spacer,...columns.map(c=>c.average),totals.length?Number((sumScores(totals)/totals.length).toFixed(2)):'—']);
 const basis=named?'명단 및 채점 학생':'한 과목 이상 채점된 학생';
 return '<article class="report class-report"><h2>교사용 학급 성적표</h2><p>'+esc(exam.name)+' · '+esc(classLabel(prefix))+'</p><p><strong>'+summary+'</strong> · '+basis+' '+ids.length+'명 기준 · 총점은 확정 과목 합계</p>'+table(['학번',...(named?['이름']:[]),...columns.map(c=>c.name),'총점'],rows)+'</article>';
}
export function reports(exam){
 const ids=studentIds(exam);
 if(!ids.length)return '<div class="panel empty">명단을 등록하거나 채점을 확정하면 성적표를 조회할 수 있습니다.</div>';
 const grades=[...new Set(ids.map(id=>id[0]))];
 return `<div class="panel"><div class="tools">
  <label>성적표 종류 <select id="mode"><option value="group">교사용 학급 성적표</option><option value="personal">개인 성적표</option></select></label>
  <label>학년 <select id="grade">${grades.map(g=>`<option value="${esc(g)}">${esc(g)}학년</option>`).join('')}</select></label>
  <label>학급 <select id="class"></select></label>
  <button class="primary" id="lookup">조회</button>
 </div><div id="report-actions" hidden><div class="tools"><select id="student" aria-label="학생"></select>
 <label id="sort-field-label">정렬 기준 <select id="sort-field"><option value="sid">학번</option><option value="total">총점</option>${reportSubjects(exam).map(([code,name])=>`<option value="${code}">${name} 점수</option>`).join('')}</select></label>
 <label id="sort-direction-label">정렬 순서 <select id="sort-direction"><option value="asc">오름차순</option><option value="desc">내림차순</option></select></label>
 <button id="print">성적표 인쇄</button></div></div>
 <p id="report-hint" class="note">조건을 선택하고 조회를 눌러 주세요.</p>
 <div id="preview" class="scroll" hidden></div></div>`;
}
export function bindReports(exam){
 if(!$('#class'))return;
 const allIds=studentIds(exam);
 function classes(){
  const grade=$('#grade').value;
  const prefixes=[...new Set(allIds.filter(id=>id[0]===grade).map(id=>id.slice(0,3)))];
  $('#class').innerHTML=prefixes.map(c=>`<option value="${esc(c)}">${Number(c.slice(1))}반</option>`).join('');
 }
 function reset(){
  $('#preview').replaceChildren();
  $('#printout').replaceChildren();
  $('#preview').hidden=true;
  $('#report-actions').hidden=true;
  $('#report-hint').hidden=false;
 }
 const batch=()=>Object.values(exam.results).filter(r=>r.sid.startsWith($('#class').value));
 const classIds=()=>allIds.filter(id=>id.startsWith($('#class').value));
 function students(){$('#student').innerHTML='<option value="">학생 전체</option>'+classIds().map(s=>`<option value="${esc(s)}">${esc([s,exam.roster?.[s]].filter(Boolean).join(' · '))}</option>`).join('')}
 function show(){
 const all=batch(),ids=classIds(),codes=subjects.map(s=>s[0]).filter(c=>all.some(r=>r.code===c));
 const group=$('#mode').value==='group';$('#student').hidden=group;
 $('#sort-field-label').hidden=$('#sort-direction-label').hidden=!group;
 let html;
 if(group)html=classReport(exam,$('#class').value,$('#sort-field').value,$('#sort-direction').value);
 else html=ids.filter(s=>!$('#student').value||s===$('#student').value).map(s=>individual(exam,s,codes.map(c=>all.find(r=>r.sid===s&&r.code===c)).filter(Boolean))).join('');
 $('#preview').innerHTML=html;$('#printout').innerHTML=html;
 }
 $('#grade').onchange=()=>{classes();reset()};
 $('#mode').onchange=$('#class').onchange=reset;
 $('#lookup').onclick=()=>{
  students();show();
  $('#report-actions').hidden=false;
  $('#preview').hidden=false;
  $('#report-hint').hidden=true;
 };
 $('#student').onchange=show;
 $('#sort-field').onchange=$('#sort-direction').onchange=show;
 $('#print').onclick=()=>window.print();
 classes();reset();
}
