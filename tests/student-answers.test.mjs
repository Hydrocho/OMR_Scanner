import test from 'node:test';
import assert from 'node:assert/strict';
import * as answers from '../js/student-answers.mjs';

test('학생 답 수정은 저장된 정답·배점으로 재채점하고 원본 쪽을 유지한다',()=>{
 const row={key:[['2','2.5'],['1','1'],['3','1']],answers:['1','1','3'],page:4,scanId:'shared'};
 const next=answers.regradeAnswers(row,['2','1,2','']);
 assert.deepEqual(next.answers,['2','12','']);
 assert.deepEqual(next.symbols,['.','복','무']);
 assert.equal(next.total,2.5);
 assert.equal(next.page,4);
 assert.deepEqual(row.answers,['1','1','3']);
 assert.throws(()=>answers.regradeAnswers(row,['2','1,1','']));
});

test('학생·학급 삭제는 대상의 전 과목과 참조가 끝난 원본만 제거한다',()=>{
 const exam={results:{a:{sid:'10101',scanId:'shared'},b:{sid:'10101',scanId:'only'},c:{sid:'10102',scanId:'shared'},d:{sid:'10201'}},scans:{shared:1,only:2}};
 const student=answers.removeResults(exam,['a','b']);
 assert.deepEqual(Object.keys(student.results),['c','d']);
 assert.deepEqual(student.scans,{shared:1});
 const room=answers.removeResults(student,['c']);
 assert.deepEqual(Object.keys(room.results),['d']);
 assert.deepEqual(room.scans,{});
 assert.equal(Object.keys(exam.results).length,4);
});
