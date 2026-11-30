import {$,esc,toast} from './ui.mjs';
import {paste} from './core.mjs';

const fields=['학년','반','번호','이름'];
const blank=()=>['','','',''];
const batchSize=50;

export function pasteRoster(rows,start,col,text){
 const lines=text.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n');
 if(col===0&&/^학년\t(?:학급|반)\t번호\t(?:성명|이름)$/.test(lines[0].trim()))lines.shift();
 if(!lines.length)return rows;
 const expanded=Array.from({length:Math.max(rows.length,start+lines.length)},(_,i)=>rows[i]||blank());
 return paste(expanded,start,col,lines.join('\n'));
}

export function schoolEntries(rows){
 const entries={};
 rows.forEach((row,i)=>{
  let [grade,room,number,name]=row.map(v=>v.trim());
  if(!grade&&!room&&!number&&!name)return;
  if(!/^[1-3]$/.test(grade))throw Error((i+1)+'행 학년을 확인하세요 (1~3).');
  if(!/^\d{1,2}$/.test(room)||Number(room)===0)throw Error((i+1)+'행 반을 확인하세요 (1~99).');
  const prefix=grade+room.padStart(2,'0');
  if(number.length===5&&number.startsWith(prefix))number=number.slice(3);
  if(!/^\d{1,2}$/.test(number)||Number(number)===0)throw Error((i+1)+'행 번호를 확인하세요. 선택한 학급의 1~99번을 입력하세요.');
  const sid=prefix+number.padStart(2,'0');
  if(Object.hasOwn(entries,sid))throw Error((i+1)+'행의 학번 '+sid+'이 중복됩니다.');
  entries[sid]=name;
 });
 return entries;
}

export function roster(exam,commit){
 const panel=$('#content');
 panel.innerHTML=`<section class="panel"><div class="tools"><h2>전교생 명단</h2><button class="primary" id="save-roster">명단 저장</button></div>
 <p class="note">엑셀에서 학년·반·번호·이름 네 열을 복사해 학년 셀에 붙여넣으세요. 기존 명단에 추가하려면 첫 빈 행에 붙여넣으세요.</p>
 <p id="roster-status" role="status"></p><div class="scroll key-sheet"><table aria-label="전교생 명단"><thead><tr><th>행</th>${fields.map(f=>`<th scope="col">${f}</th>`).join('')}</tr></thead><tbody id="cells"></tbody></table></div></section>`;
 const cells=$('#cells'),status=$('#roster-status');
 let rows,dirty=false,busy=false;
 const leave=()=>!busy&&(!dirty||confirm('저장하지 않은 명단 변경을 닫을까요?'));
 function rowHTML(r,i){
  return '<tr><th scope="row">'+(i+1)+'</th>'+r.map((v,j)=>`<td><input data-r="${i}" data-c="${j}" aria-label="${i+1}행 ${fields[j]}" value="${esc(v)}"></td>`).join('')+'</tr>';
 }
 function draw(){
  cells.innerHTML=rows.map(rowHTML).join('');
 }
 function appendBlankRows(){
  const start=rows.length,extra=Array.from({length:batchSize},blank);
  rows.push(...extra);
  cells.insertAdjacentHTML('beforeend',extra.map((row,i)=>rowHTML(row,start+i)).join(''));
 }
 const sheet=cells.closest('.key-sheet');
 sheet.onscroll=()=>{
  if(sheet.scrollHeight-sheet.clientHeight-sheet.scrollTop<100)appendBlankRows();
 };
 function load(){
  const entries=Object.entries(exam.roster||{}).sort(([a],[b])=>a.localeCompare(b));
  rows=entries.map(([id,name])=>[id[0],String(Number(id.slice(1,3))),String(Number(id.slice(3))),name]);
  status.textContent='저장된 명단 '+entries.length+'명';dirty=false;draw();appendBlankRows();
 }
 cells.oninput=({target})=>{
  const i=Number(target.dataset.r);
  rows[i][+target.dataset.c]=target.value;dirty=true;status.textContent='저장 전 변경사항이 있습니다.';
  if(i===rows.length-1)appendBlankRows();
 };
 cells.onpaste=e=>{
  e.preventDefault();const {r,c}=e.target.dataset;
  try{rows=pasteRoster(rows,+r,+c,e.clipboardData.getData('text/plain'));if(rows.at(-1).some(Boolean))rows.push(blank());dirty=true;draw();
   cells.rows[r].cells[+c+1].firstChild.focus();status.textContent='붙여넣은 명단을 확인한 뒤 저장하세요.';
  }catch(err){status.textContent=err.message}
 };
 cells.onkeydown=e=>{
  if(e.key!=='Enter'||e.isComposing)return;
  e.preventDefault();cells.rows[+e.target.dataset.r+(e.shiftKey?-1:1)]?.cells[+e.target.dataset.c+1].firstChild.focus();
 };
 $('#save-roster').onclick=async()=>{
  if(busy)return;
  try{
   const next={...exam,roster:schoolEntries(rows)};
   busy=true;panel.inert=true;await commit(next);exam=next;load();toast('전교생 명단을 저장했습니다.');
  }catch(err){status.textContent=err.message}finally{busy=false;panel.inert=false}
 };
 load();return leave;
}
