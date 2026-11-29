const database=new Promise((resolve,reject)=>{
 const req=indexedDB.open('omr-classroom',1);
 req.onupgradeneeded=()=>req.result.createObjectStore('exams',{keyPath:'id'});
 req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
});
export async function exams(){
 const db=await database;return new Promise((ok,no)=>{const r=db.transaction('exams').objectStore('exams').getAll();r.onsuccess=()=>ok(r.result.sort((a,b)=>b.created-a.created));r.onerror=()=>no(r.error)});
}
export async function save(exam){
 const db=await database;return new Promise((ok,no)=>{
 const t=db.transaction('exams','readwrite'),s=t.objectStore('exams'),r=s.get(exam.id);
 let stale=false;
 r.onsuccess=()=>{if((r.result?.rev||0)!==(exam.rev||0)){stale=true;t.abort();return} s.put({...exam,rev:(exam.rev||0)+1})};
 t.oncomplete=()=>{exam.rev=(exam.rev||0)+1;ok()};t.onabort=()=>no(Error(stale?'다른 창에서 수정했습니다. 새로고침 후 다시 시도하세요.':'저장하지 못했습니다. 브라우저 저장 공간을 확인하세요.'));
 });
}
