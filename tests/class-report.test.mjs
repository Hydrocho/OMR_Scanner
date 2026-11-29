import test from 'node:test';
import assert from 'node:assert/strict';
import * as reports from '../js/reports.mjs';

test('교사용 기본 선택, 양식별 합계, 총점·과목 정렬과 미확정 처리',()=>{
 const exam={name:'시험',results:{}};
 for(const [sid,code,total] of [['10201','05',0],['10201','01',90],['10202','05',80],['10203','01',10]]){
  exam.results[code+'-'+sid]={sid,code,total,max:100,symbols:['.']};
 }
 assert.match(reports.reports(exam),/id="mode"><option value="group"/);
 const order=(by,dir)=>Array.from(reports.classReport(exam,'102',by,dir).matchAll(/<tr><td>(102\d\d)<\/td>/g),m=>m[1]);
 assert.deepEqual(order('total','asc'),['10203','10202','10201']);
 assert.deepEqual(order('05','desc'),['10202','10201','10203']);
 assert.deepEqual(order('05','asc'),['10201','10202','10203']);
 assert.match(reports.individual(exam,'10201',Object.values(exam.results).filter(r=>r.sid==='10201')),/총점 90점/);
});

test('학급별 완료·부분·미채점을 구분하며 0점도 채점 인원에 포함한다',()=>{
 const exam={name:'시험',keys:{'01':[[]],'05':[[]]},keyDrafts:{'12':[[]]},results:{}};
 for(const [sid,code,total] of [['10201','01',0],['10202','01',80],['10201','05',70],['10101','12',90]]){
  exam.results[code+'-'+sid]={sid,code,total};
 }
 const html=reports.classReport(exam,'102');
 for(const text of ['3과목 중 1과목 완료','완료 (2/2명)','부분 채점 (1/2명)','미채점 (0/2명)','<td>0</td>','미확정']){
  assert.ok(html.includes(text),text);
 }
 assert.ok(!html.includes('10101'));
 exam.results['05-10202']={sid:'10202',code:'05',total:70};
 for(const sid of ['10201','10202'])exam.results['12-'+sid]={sid,code:'12',total:0};
 assert.match(reports.classReport(exam,'102'),/모든 과목 채점 완료/);
});
