import test from 'node:test';
import assert from 'node:assert/strict';
import {classReport,reports,individual} from '../js/reports.mjs';
import {schoolEntries,pasteRoster} from '../js/roster.mjs';

test('전교 명단에서 학년·반·번호 조합을 검증한다',()=>{
 assert.deepEqual(schoolEntries([['1','02','1','가람'],['2','10','21001','나래']]),{'10201':'가람','21001':'나래'});
 assert.throws(()=>schoolEntries([['1','2','1','가람'],['1','02','01','나래']]),/중복/);
 assert.throws(()=>schoolEntries([['2','10','10203','가람']]),/번호/);
});

test('여러 학급의 300명을 머리글과 함께 붙여넣고 셀 단위로 수정한다',()=>{
 const lines=Array.from({length:300},(_,i)=>['1',String(1+Math.floor(i/30)),String(i%30+1),'학생'+i].join('\t'));
 const rows=pasteRoster([['','','','']],0,0,['학년\t반\t번호\t이름',...lines].join('\r\n')+'\r\n');
 assert.equal(Object.keys(schoolEntries(rows)).length,300);
 assert.equal(schoolEntries(pasteRoster(rows,299,3,'마지막'))['11030'],'마지막');
 assert.throws(()=>pasteRoster(rows,0,3,'1\t2'),/범위/);
});

test('명단만 저장된 학생도 학급 성적표에 포함하며 미채점은 0점과 구분한다',()=>{
 const exam={name:'시험',roster:{'10201':'가람','10202':'나래'},keys:{'01':[['1','1']]},results:{}};
 assert.match(reports(exam),/교사용 학급 성적표/);
 exam.results['01-10201']={sid:'10201',code:'01',total:0};
 const html=classReport(exam,'102');
 assert.match(html,/부분 채점 \(1\/2명\)/);
 assert.match(html,/<td>10202<\/td><td>나래<\/td><td>미확정<\/td><td>미확정<\/td>/);
 assert.match(individual(exam,'10202',[]),/나래/);
});
