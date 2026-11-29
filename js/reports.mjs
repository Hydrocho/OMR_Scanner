import {names,subjects} from './form-layout.mjs';
import {esc,$} from './ui.mjs';
function table(head,body){return '<table><thead><tr>'+head.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+body.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'}
export function individual(exam,sid,rows){
 const parts=[];
 for(let start=0;start<Math.max(...rows.map(r=>r.symbols.length));start+=20){
 const n=Math.min(20,Math.max(...rows.map(r=>r.symbols.length))-start);
 const nums=Array.from({length:n},(_,i)=>start+i+1);
 parts.push(table(['과목','점수/만점',...nums],rows.map(r=>[names[r.code],r.total+'/'+r.max,...nums.map(i=>r.symbols[i-1]??'')])));
 }
 return '<article class="report individual"><h2>개인 성적표</h2><p class="meta">'+esc(exam.name)+' · 학번 '+esc(sid)+'</p>'+parts.join('')+'<p>정답 .　 오답 1~5 (내가 고른 번호)　 무 무응답　 복 복수응답　 빈칸 미출제</p></article>';
}
export function reports(exam){
 const all=Object.values(exam.results),classes=[...new Set(all.map(r=>r.sid.slice(0,3)))].sort();
 if(!all.length)return '<div class="panel empty">채점을 확정하면 이곳에서 성적표를 출력할 수 있습니다.</div>';
 return '<div class="panel"><div class="tools"><label>학급 <select id="class">'+classes.map(c=>'<option value="'+c+'">'+c[0]+'학년 '+Number(c.slice(1))+'반</option>').join('')+'</select></label><select id="mode" aria-label="성적표 종류"><option value="personal">개인 성적표</option><option value="group">교사용 학급 성적표</option></select><select id="student" aria-label="학생"></select><button class="primary" id="print">성적표 인쇄</button></div><div id="preview" class="scroll"></div></div>';
}
export function bindReports(exam){
 if(!$('#class'))return;
 const batch=()=>Object.values(exam.results).filter(r=>r.sid.startsWith($('#class').value));
 function students(){const ids=[...new Set(batch().map(r=>r.sid))].sort();$('#student').innerHTML='<option value="">학생 전체</option>'+ids.map(s=>'<option>'+esc(s)+'</option>').join('')}
 function show(){
 const all=batch(),ids=[...new Set(all.map(r=>r.sid))].sort(),codes=subjects.map(s=>s[0]).filter(c=>all.some(r=>r.code===c));
 const group=$('#mode').value==='group';$('#student').hidden=group;
 let html;
 if(group){const rows=ids.map(s=>[s,...codes.map(c=>all.find(r=>r.sid===s&&r.code===c)?.total??'')]);
 rows.push(['평균',...codes.map(c=>{const rs=all.filter(r=>r.code===c);return Number((rs.reduce((n,r)=>n+r.total,0)/rs.length).toFixed(2))})]);
 html='<article class="report"><h2>교사용 학급 성적표</h2><p>'+esc(exam.name)+' · '+esc($('#class').selectedOptions[0].text)+'</p>'+table(['학번',...codes.map(c=>names[c])],rows)+'</article>';
 }else html=ids.filter(s=>!$('#student').value||s===$('#student').value).map(s=>individual(exam,s,codes.map(c=>all.find(r=>r.sid===s&&r.code===c)).filter(Boolean))).join('');
 $('#preview').innerHTML=html;$('#printout').innerHTML=html;
 }
 $('#class').onchange=()=>{students();show()};$('#student').onchange=$('#mode').onchange=show;$('#print').onclick=()=>window.print();students();show();
}
