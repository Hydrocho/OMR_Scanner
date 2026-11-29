import {subjects} from './form-layout.mjs';
import {paste,badCell} from './core.mjs';
import {$,esc,toast,subjectOptions} from './ui.mjs';
export function keys(exam,commit){
 let code='01',rows,dirty=false;
 const load=()=>{rows=structuredClone(exam.keys[code]||Array.from({length:20},()=>['','']));dirty=false};
 load();
 $('#content').innerHTML='<div class="panel"><div class="tools"><label>과목 <select id="code">'+subjectOptions(subjects,code)+'</select></label><label>출제 문항 <input id="count" type="number" min="1" max="40" style="width:72px"></label><button class="primary" id="savekey">정답표 저장</button></div><p class="note">정답 셀을 선택하고 엑셀의 정답·배점 두 열을 붙여넣으세요. 한 열씩 입력해도 됩니다.</p><p id="keymsg" role="status"></p><div class="scroll"><table><thead><tr><th>문항</th><th>정답 (1~5)</th><th>배점</th></tr></thead><tbody id="cells"></tbody></table></div></div>';
 function draw(){ $('#count').value=rows.length;$('#cells').innerHTML=rows.map((r,i)=>'<tr><th>'+(i+1)+'</th>'+r.map((v,j)=>`<td><input aria-label="${i+1}번 ${j?'배점':'정답'}" data-r="${i}" data-c="${j}" value="${esc(v)}" inputmode="${j?'decimal':'numeric'}"></td>`).join('')+'</tr>').join('')}
 function validate(all=false){let first;
 for(const el of $('#cells').querySelectorAll('input')){const col=+el.dataset.c,invalid=badCell(el.value,col);el.classList.toggle('invalid',invalid&&(all||el.value!==''));if(invalid&&!first)first=el}
 return first;
 }
 draw();
 $('#cells').oninput=e=>{const el=e.target;rows[+el.dataset.r][+el.dataset.c]=el.value.trim();dirty=true;validate()};
 $('#cells').onpaste=e=>{if(!e.target.dataset.r)return;e.preventDefault();try{rows=paste(rows,+e.target.dataset.r,+e.target.dataset.c,e.clipboardData.getData('text/plain'));dirty=true;draw();validate()}catch(err){toast(err.message)}};
 $('#count').onchange=e=>{const n=Number(e.target.value);if(!Number.isInteger(n)||n<1||n>40){e.target.value=rows.length;toast('문항 수는 1~40입니다.');return}
 if(n<rows.length&&rows.slice(n).some(r=>r.some(Boolean))&&!confirm('줄어드는 문항의 입력값을 지울까요?')){e.target.value=rows.length;return}
 rows=Array.from({length:n},(_,i)=>rows[i]||['','']);dirty=true;draw()};
 $('#code').onchange=e=>{if(dirty&&!confirm('저장하지 않은 입력을 닫고 과목을 바꿀까요?')){e.target.value=code;return}code=e.target.value;load();draw();$('#keymsg').textContent=''};
 $('#savekey').onclick=async()=>{const first=validate(true);if(first){first.focus();$('#keymsg').textContent=first.getAttribute('aria-label')+' 값을 확인하세요.';return}
 const next=structuredClone(exam);next.keys[code]=rows.map(r=>r.slice());await commit(next);Object.assign(exam,next);dirty=false;$('#keymsg').textContent='정답표를 저장했습니다.'};
 return ()=>!dirty||confirm('저장하지 않은 정답표 입력을 닫을까요?');
}
