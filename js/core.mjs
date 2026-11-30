import {names} from './form-layout.mjs';
export function paste(rows,start,col,text){
 const lines=text.replace(/\r/g,'').replace(/\n$/,'').split('\n').map(line=>line.split('\t'));
 if(start+lines.length>rows.length||lines.some((r,i)=>col+r.length>rows[start+i].length))throw Error('붙여넣기 범위가 표를 벗어납니다.');
 const next=rows.map(r=>r.slice());
 lines.forEach((r,i)=>r.forEach((v,j)=>next[start+i][col+j]=v.trim()));
 return next;
}
export function badCell(value,col){
 return col===0?!/^[1-5]$/.test(value):!/^\d+(\.\d+)?$/.test(value)||!Number.isFinite(Number(value))||Number(value)>1e8;
}
export function grade(key,answers){
 const digits=Math.max(...key.map(([,v])=>(String(v).split('.')[1]||'').length));
 const unit=10n**BigInt(digits);
 function scaled(v){const [a,b='']=String(v).split('.');return BigInt(a)*unit+BigInt(b.padEnd(digits,'0')||0)}
 let score=0n,max=0n;
 const symbols=key.map(([correct,points],i)=>{
   const value=answers[i];max+=scaled(points);
   if(value===correct){score+=scaled(points);return '.'}
   return !value?'무':value.length>1?'복':value;
 });
 function decimal(n){return Number(n/unit+'.'+String(n%unit).padStart(digits,'0'))}
 return {symbols,total:decimal(score),max:decimal(max)};
}
export function classLabel(prefix){
 return prefix[0]+'학년 '+Number(prefix.slice(1,3))+'반';
}
export function inferScanCriteria(pages,selected={}){
 const counts={subject:new Map(),grade:new Map(),room:new Map()};
 function vote(field,value){
  const tally=counts[field];
  tally.set(value,(tally.get(value)||0)+1);
 }
 for(const page of pages){
  if(page.failed)continue;
  if(Object.hasOwn(names,page.code))vote('subject',page.code);
  const grade=page.sid.slice(0,1),room=page.sid.slice(1,3);
  if(/^[1-3]$/.test(grade))vote('grade',grade);
  if(/^(0[1-9]|10)$/.test(room))vote('room',room);
 }
 const result={};
 for(const [field,tally] of Object.entries(counts)){
  const [first,second]=[...tally].sort((a,b)=>b[1]-a[1]);
  result[field]=selected[field]||(first&&first[1]!==second?.[1]?first[0]:'');
 }
 return result;
}
export function identityIssues(pages,index,page,expectedClass){
 const issues=[];
 if(expectedClass&&/^[1-3]\d{4}$/.test(page.sid)&&!page.sid.startsWith(expectedClass)){
  issues.push('학급 불일치 · 교사가 선택한 학급: '+classLabel(expectedClass)+' / 답안지에 표시된 학급: '+classLabel(page.sid));
 }
 const duplicates=pages.flatMap((other,i)=>
  i!==index&&!other.skip&&other.code===page.code&&other.sid===page.sid?[i+1]:[]);
 if(/^[1-3]\d{4}$/.test(page.sid)&&names[page.code]&&duplicates.length)issues.push('번호 중복 · '+duplicates.join(', ')+'쪽과 같은 학번');
 return issues;
}
export function warnings(pages,index,exam,hideOrder,expectedClass,expectedSubject,p=pages[index],sortByNumber=false){
 const issues=[];
 if(p.skip)return issues;
 const key=exam.keys[p.code];
 if(expectedSubject&&p.code!==expectedSubject){
  const read=names[p.code]||'미확인';
  issues.push('과목 불일치 · 교사가 선택한 과목: '+names[expectedSubject]+' ('+expectedSubject+') / 답안지에 표시된 과목: '+read+' ('+(p.code||'—')+')');
 }
 if(!p.aligned)issues.push('위치 확인 필요');
 if(!/^[1-3]\d{4}$/.test(p.sid)||p.sid.slice(1,3)==='00'||p.sid.slice(3)==='00')issues.push('학번 확인');
 if(!names[p.code]||!key)issues.push('과목 또는 정답표 확인');
 issues.push(...identityIssues(pages,index,p,expectedClass));
 if(exam.results[p.code+'-'+p.sid])issues.push('기존 결과 있음');
 if(!hideOrder&&/^[1-3]\d{4}$/.test(p.sid)&&names[p.code]){
  const sequence=pages[index]===p?pages:pages.map((page,i)=>i===index?p:page);
  const order=reviewPageIndices(sequence,sortByNumber);
  for(let pos=order.indexOf(index)-1;pos>=0;pos--){
   const prev=sequence[order[pos]];
   if(prev.skip||prev.code!==p.code||!/^[1-3]\d{4}$/.test(prev.sid)||prev.sid.slice(0,3)!==p.sid.slice(0,3))continue;
   if(Number(prev.sid)+1!==Number(p.sid))issues.push('순서 '+prev.sid+' → '+p.sid);
   break;
  }
 }
 if(key?.length>p.answers.length)issues.push('정답표 문항 수가 답안지 양식을 초과함');
 if(key){const nums=key.flatMap((_,i)=>p.answers[i]?.length===1&&!p.uncertain.includes(i)?[]:[i+1]);if(nums.length)issues.push('답안 확인 '+nums.join(', ')+'번')}
 return issues;
}
export function batchIdentityChanges(pages,expectedClass,expectedSubject){
 const changes=[];
 for(const page of pages){
  if(page.skip||page.failed)continue;
  const sid=page.sid.length===5?expectedClass+page.sid.slice(3):page.sid;
  if(sid!==page.sid||page.code!==expectedSubject)changes.push({page,sid,code:expectedSubject});
 }
 return changes;
}
export function reviewPageIndices(pages,sortByNumber){
 const indices=pages.map((_,i)=>i);
 if(sortByNumber){
  const numbers=pages.map(p=>{
   const number=p.sid.slice(3);
   return /^\d{2}$/.test(number)&&number!=='00'?Number(number):100;
  });
  indices.sort((a,b)=>numbers[a]-numbers[b]||a-b);
 }
 return indices;
}

export function unidentifiedPages(pages){
 return pages.filter(p=>!p.skip&&(p.failed||!/^[1-3]\d{4}$/.test(p.sid)||p.sid.slice(1,3)==='00'||p.sid.endsWith('00'))).map(p=>p.n);
}
export function pagesForGrading(pages,keys,sortByNumber){
 const unidentified=unidentifiedPages(pages);
 if(unidentified.length)throw Error(unidentified.join(', ')+'쪽의 학번을 확인하거나 해당 쪽을 제외하세요.');
 const ordered=reviewPageIndices(pages,sortByNumber).map(i=>pages[i]).filter(p=>!p.skip);
 if(!ordered.length)throw Error('채점할 페이지가 없습니다.');
 const seen=new Map();
 for(const p of ordered){
  if(!keys[p.code]?.length)throw Error(p.n+'쪽에 채점할 정답표가 없습니다. 과목 또는 정답표를 확인하세요.');
  if(keys[p.code].length>p.answers.length)throw Error(p.n+'쪽의 답안지보다 정답표의 문항 수가 많습니다. 과목을 확인하세요.');
  const id=p.code+'-'+p.sid;
  if(seen.has(id))throw Error(seen.get(id)+'쪽과 '+p.n+'쪽의 학번·과목이 중복됩니다. 번호를 확인하거나 한 쪽을 제외하세요.');
  seen.set(id,p.n);
 }
 return ordered;
}
