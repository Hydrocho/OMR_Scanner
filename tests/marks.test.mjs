import test from 'node:test';
import assert from 'node:assert/strict';
import * as reader from '../js/recognize.mjs';
import {warnings} from '../js/core.mjs';

test('한 칸만 뚜렷한 부분 마킹, 약한 흔적, 복수 응답을 구분한다',()=>{
 assert.deepEqual(reader.classifyMarks([.02,.04,.38,.03,.02],1),{value:'3',uncertain:false});
 assert.deepEqual(reader.classifyMarks([.02,.04,.19,.03,.02],1),{value:'',uncertain:true});
 assert.deepEqual(reader.classifyMarks([.55,.02,.48,.03,.02],1),{value:'13',uncertain:false});
 assert.deepEqual(reader.classifyMarks([.55,.19,.01],1),{value:'1',uncertain:true});
 assert.deepEqual(reader.classifyMarks([.02,.03,.04],1),{value:'',uncertain:false});
});

test('미판독 학번끼리는 중복이나 순서 경고를 만들지 않는다',()=>{
 const page={sid:'?????',code:'??',aligned:true,answers:[],uncertain:[]};
 const notes=warnings([page,{...page}],1,{keys:{},results:{}},false,'101','05');
 assert.ok(notes.includes('학번 확인'));
 assert.ok(!notes.some(n=>n.startsWith('번호 중복')||n.startsWith('순서')));
});
