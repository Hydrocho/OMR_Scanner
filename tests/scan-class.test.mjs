import test from 'node:test';
import assert from 'node:assert/strict';
import {warnings,identityIssues} from '../js/core.mjs';
import * as core from '../js/core.mjs';

test('미확인 학번은 확정을 막고, 원본 쪽을 수정하거나 제외하면 확정된다',()=>{
 const keys={'05':[['1','1']]};
 const pages=['10101','101?4','','10100'].map((sid,i)=>({sid,n:i+1,code:'05',answers:['']}));
 assert.deepEqual(core.unidentifiedPages(pages),[2,3,4]);
 assert.throws(()=>core.pagesForGrading(pages,keys,true),/학번/);
 pages[1].sid='10104';pages[2].skip=pages[3].skip=true;
 assert.deepEqual(core.unidentifiedPages(pages),[]);
 assert.deepEqual(core.pagesForGrading(pages,keys,true),pages.slice(0,2));
});

test('일괄 수정과 정렬을 선택한 상태 그대로 미검토 답안을 확정한다',()=>{
 const keys={'05':[['1','1'],['2','1']],'12':[['3','1']]};
 const pages=[
  {n:1,sid:'10905',code:'12',answers:['12','']},
  {n:2,sid:'10202',code:'05',answers:['1','2']},
  {n:3,skip:true}
 ];
 pages[2].sid='';
 assert.deepEqual(core.pagesForGrading(pages,keys,false),pages.slice(0,2));
 for(const {page,sid,code} of core.batchIdentityChanges(pages,'102','05'))Object.assign(page,{sid,code});
 const ordered=core.pagesForGrading(pages,keys,true);
 assert.deepEqual(ordered.map(p=>[p.n,p.sid,p.code]),[[2,'10202','05'],[1,'10205','05']]);
 assert.deepEqual(core.grade(keys['05'],ordered[1].answers).symbols,['복','무']);
 pages[0].sid=pages[1].sid;
 assert.throws(()=>core.pagesForGrading(pages,keys,true),/중복/);
});

test('빈 기준은 유효한 판독값의 최빈값으로 채우고 동률은 선택을 기다린다',()=>{
 const pages=[['10201','05'],['10905','05'],['10202','12'],['10204','05'],['10206','05'],['10907','12']]
  .map(([sid,code])=>({sid,code}));
 assert.deepEqual(core.inferScanCriteria(pages),{subject:'05',grade:'1',room:'02'});
 assert.deepEqual(core.inferScanCriteria(pages,{subject:'12',room:'09'}),{subject:'12',grade:'1',room:'09'});
 assert.deepEqual(core.inferScanCriteria([{sid:'102??',code:'05'},{sid:'20901',code:'12'},{sid:'?????',code:'??'}]),{subject:'',grade:'',room:''});
});

test('번호 정렬 후에는 실제 번호 공백과 답안 오류만 남는다',()=>{
 const exam={keys:{'05':Array(20).fill(['1','1'])},results:{}};
 const pages=['10201','10205','10202','10204','10206','10207'].map(sid=>({
  sid,code:'05',aligned:true,answers:Array(20).fill('1'),uncertain:[]
 }));
 pages[3].answers[7]='12';
 pages[4].answers[12]='';
 const review=sorted=>pages.map((p,i)=>warnings(pages,i,exam,false,'102','05',p,sorted));
 assert.equal(review(false).filter(row=>row.length).length,4);
 assert.deepEqual(review(true),[[],[],[],['순서 10202 → 10204','답안 확인 8번'],['답안 확인 13번'],[]]);
});

test('번호 정렬은 원본 쪽을 유지하고 미판독 번호를 마지막에 표시한다',()=>{
 const pages=['10201','10205','10902','10204','10206','10207','102??','10302'].map(sid=>({sid}));
 assert.equal(typeof core.reviewPageIndices,'function');
 assert.deepEqual(core.reviewPageIndices(pages,true),[0,2,7,3,1,4,5,6]);
 assert.deepEqual(core.reviewPageIndices(pages,false),[0,1,2,3,4,5,6,7]);
});

test('학급 불일치와 양쪽 번호 중복은 순서 경고 숨김과 무관하게 검출',()=>{
 const exam={keys:{'01':[['1','1']],'12':[['1','1']]},results:{}};
 const pages=['10101','10202','10101'].map(sid=>({sid,code:'01',aligned:true,answers:['1'],uncertain:[]}));
 assert.match(warnings(pages,1,exam,true,'101').join(),/교사가 선택한 학급: 1학년 1반 \/ 답안지에 표시된 학급: 1학년 2반/);
 assert.match(warnings(pages,0,exam,true,'101').join(),/3쪽/);
 assert.match(warnings(pages,2,exam,true,'101').join(),/1쪽/);
 pages[1].sid='10102';
 assert.deepEqual(identityIssues(pages,1,pages[1],'101'),[]);
 pages[2].skip=true;
 assert.deepEqual(warnings(pages,0,exam,true,'101'),[]);
 pages[2].skip=false;pages[2].code='12';
 assert.deepEqual(warnings(pages,2,exam,true,'101'),[]);
});

test('묶음 과목과 다르면 지정 과목을 추천하고 반영 후 중복을 재검사',()=>{
 const exam={keys:{'01':[['1','1']],'12':[['2','2']]},results:{}};
 const base={sid:'10101',aligned:true,answers:['1'],uncertain:[]};
 const pages=[{...base,code:'01'},{...base,code:'12'}];
 assert.deepEqual(warnings(pages,0,exam,true,'101','01'),[]);
 assert.match(warnings(pages,1,exam,true,'101','01').join(),/교사가 선택한 과목: 국어 \(01\).*답안지에 표시된 과목: 영어 \(12\)/);
 pages[1].code='??';
 assert.match(warnings(pages,1,exam,true,'101','01').join(),/교사가 선택한 과목: 국어.*미확인/);
 pages[1].code='01';
 assert.match(warnings(pages,1,exam,true,'101','01').join(),/번호 중복/);
 pages[1].sid='10102';
 assert.deepEqual(warnings(pages,1,exam,true,'101','01'),[]);
});
