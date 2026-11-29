import {names} from './form-layout.mjs';
export function paste(rows,start,col,text){
 const lines=text.replace(/\r/g,'').replace(/\n$/,'').split('\n').map(line=>line.split('\t'));
 if(start+lines.length>rows.length||lines.some(r=>col+r.length>2))throw Error('붙여넣기 범위가 표를 벗어납니다.');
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
export function warnings(pages,index,exam,hideOrder){
 const p=pages[index], issues=[];
 if(p.skip)return issues;
 const key=exam.keys[p.code];
 if(!p.aligned)issues.push('위치 확인 필요');
 if(!/^[1-3]\d{4}$/.test(p.sid)||p.sid.slice(1,3)==='00'||p.sid.slice(3)==='00')issues.push('학번 확인');
 if(!names[p.code]||!key)issues.push('과목 또는 정답표 확인');
 if(pages.some((v,i)=>i!==index&&!v.skip&&v.code===p.code&&v.sid===p.sid))issues.push('PDF 내 중복');
 if(exam.results[p.code+'-'+p.sid])issues.push('기존 결과 있음');
 const prev=pages.slice(0,index).reverse().find(v=>!v.skip&&v.code===p.code&&v.sid.slice(0,3)===p.sid.slice(0,3));
 if(!hideOrder&&prev&&Number(prev.sid)+1!==Number(p.sid))issues.push('순서 '+prev.sid+' → '+p.sid);
 if(key?.length>p.answers.length)issues.push('정답표 문항 수가 답안지 양식을 초과함');
 if(key){const nums=key.flatMap((_,i)=>p.answers[i]?.length===1&&!p.uncertain.includes(i)?[]:[i+1]);if(nums.length)issues.push('답안 확인 '+nums.join(', ')+'번')}
 return issues;
}
