import {$,esc,toast,popup} from './ui.mjs';
import {paste,classLabel} from './core.mjs';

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
 panel.innerHTML=`<section class="panel"><div class="roster-tabs" role="tablist" aria-label="학생 관리">
 <button role="tab" id="edit-roster" aria-selected="true" aria-controls="roster-editor">명단 입력</button>
 <button role="tab" id="view-roster" aria-selected="false" aria-controls="roster-saved" tabindex="-1">저장된 명단</button></div>
 <div id="roster-editor" role="tabpanel" aria-labelledby="edit-roster"><div class="tools"><h2>전교생 명단</h2><button class="primary" id="save-roster">명단 저장</button></div>
 <p class="note">엑셀에서 학년·반·번호·이름 네 열을 복사해 학년 셀에 붙여넣으세요. 기존 명단에 추가하려면 첫 빈 행에 붙여넣으세요.</p>
 <p id="roster-status" role="status"></p><div class="scroll key-sheet"><table aria-label="전교생 명단"><thead><tr><th>행</th>${fields.map(f=>`<th scope="col">${f}</th>`).join('')}</tr></thead><tbody id="cells"></tbody></table></div></div>
 <div class="saved-roster" id="roster-saved" role="tabpanel" aria-labelledby="view-roster" hidden>
 <p class="note">${esc(exam.name)} · 이 브라우저에 저장된 명단</p><div id="saved-classes"></div><div id="saved-students"></div></div></section>`;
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
 let savedClass='';
 const tabs=[...panel.querySelectorAll('[role="tab"]')];
 function activate(active){
  if(busy)return;
  for(const tab of tabs){
   const selected=tab===active;
   tab.setAttribute('aria-selected',String(selected));
   tab.tabIndex=selected?0:-1;
   document.getElementById(tab.getAttribute('aria-controls')).hidden=!selected;
  }
  if(active===tabs[1])refresh(savedClass);
 }
 for(const tab of tabs){
  tab.onclick=()=>activate(tab);
  tab.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();
   const next=e.key==='Home'?tabs[0]:e.key==='End'?tabs[1]:tabs.find(t=>t!==tab);
   activate(next);next.focus();
  };
 }
  function refresh(prefix){
   const ids=Object.keys(exam.roster||{}).sort();
   const classes=[...new Set(ids.map(id=>id.slice(0,3)))];
   $('#saved-students').replaceChildren();
   if(!ids.length){$('#saved-classes').textContent='저장된 학생이 없습니다.';return}
   $('#saved-classes').innerHTML=`<div class="tools"><label>학급 <select id="saved-class">${classes.map(c=>`<option value="${esc(c)}">${esc(classLabel(c))}</option>`).join('')}</select></label><span>전체 ${ids.length}명</span></div>`;
   const select=$('#saved-class');
   if(classes.includes(prefix))select.value=prefix;
   savedClass=select.value;
   select.onchange=()=>refresh(select.value);
   const group=ids.filter(id=>id.startsWith(select.value));
   $('#saved-students').innerHTML=`<div class="head"><strong>${esc(classLabel(select.value))} · ${group.length}명</strong><button id="drop-roster-class">학급 명단 삭제</button></div>
    <div class="scroll"><table><thead><tr><th>학번</th><th>이름</th><th>관리</th></tr></thead><tbody>${group.map(id=>`<tr><td>${esc(id)}</td><td>${esc(exam.roster[id])}</td><td><button data-drop="${esc(id)}">학생 삭제</button></td></tr>`).join('')}</tbody></table></div>`;
   $('#drop-roster-class').onclick=()=>confirmDelete(group,select.value,true);
   for(const button of $('#saved-students').querySelectorAll('[data-drop]')){
    button.onclick=()=>confirmDelete([button.dataset.drop],select.value,false);
   }
  }
  function confirmDelete(ids,prefix,wholeClass){
   const target=wholeClass?classLabel(prefix):[ids[0],exam.roster[ids[0]]].filter(Boolean).join(' · ');
   const phrase=classLabel(prefix)+' 삭제';
   const dialog=popup(`<section class="delete-confirm"><h2 id="roster-delete-title">${esc(target)} 명단 삭제</h2>
    <div class="delete-summary"><strong>${esc(exam.name)}</strong><p>${esc(classLabel(prefix))} · 삭제 대상 ${ids.length}명</p></div>
    <p>현재 시험의 학생 명단에서 삭제합니다. 채점 결과와 스캔 원본은 보존됩니다.</p>
    ${wholeClass?`<label>확인 문구 입력 · ${esc(phrase)}<input id="roster-phrase" autocomplete="off"></label>`:''}
    <p id="roster-delete-error" role="alert"></p>
    <div class="tools"><button id="cancel-drop">취소</button><button id="confirm-drop" ${wholeClass?'disabled':''}>명단에서 삭제</button></div></section>`);
   dialog.setAttribute('aria-labelledby','roster-delete-title');
   const preventBusyClose=e=>{if(busy)e.preventDefault()};
   dialog.addEventListener('cancel',preventBusyClose);
   dialog.addEventListener('close',()=>{
    dialog.removeAttribute('aria-labelledby');
    dialog.removeEventListener('cancel',preventBusyClose);
   },{once:true});
   const remove=$('#confirm-drop'),input=$('#roster-phrase');
   if(input)input.oninput=()=>{remove.disabled=input.value!==phrase};
   $('#cancel-drop').onclick=()=>dialog.close();
   (input||$('#cancel-drop')).focus();
   remove.onclick=async()=>{
    if(busy||(input&&input.value!==phrase))return;
    const next={...exam,roster:{...exam.roster}};
    for(const id of ids)delete next.roster[id];
    busy=true;dialog.firstElementChild.inert=true;
    try{
     await commit(next);exam=next;
     if(dirty){
      const deleted=new Set(ids);
      rows=rows.filter(([g,c,n])=>{
       const prefix=g.trim()+c.trim().padStart(2,'0'),number=n.trim();
       return !deleted.has(number.length===5&&number.startsWith(prefix)?number:prefix+number.padStart(2,'0'));
      });
      draw();appendBlankRows();
      status.textContent='명단을 삭제했습니다. 입력 중인 다른 변경사항은 저장 전입니다.';
     }else load();
     dialog.close();refresh(prefix);($('#saved-class')||$('#view-roster')).focus();toast(ids.length+'명을 명단에서 삭제했습니다.');
    }catch(err){$('#roster-delete-error').textContent=err.message}
    finally{busy=false;dialog.firstElementChild.inert=false}
   };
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
  if(e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey)return;
  const moves={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1],Enter:[e.shiftKey?-1:1,0]};
  const move=moves[e.key];
  if(!move||(e.shiftKey&&e.key!=='Enter'))return;
  const row=Number(e.target.dataset.r)+move[0],col=Number(e.target.dataset.c)+move[1];
  e.preventDefault();
  if(row<0||col<0||col>=fields.length)return;
  if(row===rows.length)appendBlankRows();
  const input=cells.rows[row].cells[col+1].firstChild;
  input.focus();input.select();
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
