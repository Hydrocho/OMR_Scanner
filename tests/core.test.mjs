import test from 'node:test';
import assert from 'node:assert/strict';
import {grade, paste, warnings} from '../js/core.mjs';
test('과목별 소수 배점과 정오표',()=>{
 const r=grade([['1','0.1'],['2','0.2'],['3','2'],['4','1'],['5','1']],['1','2','4','','12']);
 assert.equal(r.total,0.3); assert.deepEqual(r.symbols,['.','.','4','무','복']);
});
test('붙여넣기 범위와 단일 열 보존',()=>{
 const rows=[['1','2'],['2','3']];
 assert.deepEqual(paste(rows,0,0,'5\r\n3\r\n'),[['5','2'],['3','3']]);
 assert.throws(()=>paste(rows,1,0,'2\n3'));
});
test('미출제 문항 제외, 순서 경고와 중복 구분',()=>{
 const p={sid:'20309',code:'01',answers:['1',''],uncertain:[],aligned:true};
 const exam={keys:{'01':[['1','2']]},results:{}};
 const pages=[{...p,sid:'20307'},p];
 assert.equal(warnings(pages,1,exam,false).length,1);
 assert.equal(warnings(pages,1,exam,true).length,0);
 assert.equal(warnings([p,p],1,exam,true).length,1);
});
