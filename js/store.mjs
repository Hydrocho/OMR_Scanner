const database=new Promise((resolve,reject)=>{
 const req=indexedDB.open('omr-classroom',2);
 req.onupgradeneeded=()=>{
  const db=req.result;
  if(!db.objectStoreNames.contains('exams'))db.createObjectStore('exams',{keyPath:'id'});
  db.createObjectStore('school',{keyPath:'id'});
 };
 req.onblocked=()=>{const view=document.querySelector('#view');if(view)view.textContent='명단 저장소를 준비하려면 다른 창에서 열어 둔 OMR 스튜디오를 닫아 주세요.'};
 req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result)};req.onerror=()=>reject(req.error);
});
export async function schoolRoster(existingExams){
 const db=await database;
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('school','readwrite'),store=tx.objectStore('school'),read=store.get('roster');
  let record;
  read.onsuccess=()=>{
   record=read.result;
   if(record)return;
   record={id:'roster',rev:1,roster:{}};
   for(const exam of [...existingExams].sort((a,b)=>a.created-b.created)){
    for(const [id,name] of Object.entries(exam.roster||{})){
     if(name||!Object.hasOwn(record.roster,id))record.roster[id]=name;
    }
   }
   store.add(record);
  };
  tx.oncomplete=()=>resolve(record);tx.onabort=()=>reject(tx.error);
 });
}
export async function exams(){
 const db=await database;return new Promise((ok,no)=>{const r=db.transaction('exams').objectStore('exams').getAll();r.onsuccess=()=>ok(r.result.sort((a,b)=>b.created-a.created));r.onerror=()=>no(r.error)});
}
export async function deleteExam(exam){
 const db=await database;
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('exams','readwrite');
  const store=tx.objectStore('exams');
  const request=store.get(exam.id);
  let changed=false;
  request.onsuccess=()=>{
   if(!request.result)return;
   if(request.result.rev!==exam.rev){
    changed=true;
    tx.abort();
    return;
   }
   store.delete(exam.id);
  };
  tx.oncomplete=()=>resolve();
  tx.onabort=()=>reject(changed
   ? Error('다른 창에서 시험을 수정했습니다. 새로고침 후 다시 확인하세요.')
   : Error('시험을 삭제하지 못했습니다. 다시 시도하세요.'));
 });
}
export async function save(record,storeName='exams'){
 const db=await database;return new Promise((ok,no)=>{
 const t=db.transaction(storeName,'readwrite'),s=t.objectStore(storeName),r=s.get(record.id);
 let stale=false;
 r.onsuccess=()=>{if((r.result?.rev||0)!==(record.rev||0)){stale=true;t.abort();return} const next={...record,rev:(record.rev||0)+1};if(storeName==='exams')delete next.roster;s.put(next)};
 t.oncomplete=()=>{record.rev=(record.rev||0)+1;ok()};t.onabort=()=>no(Error(stale?'다른 창에서 수정했습니다. 새로고침 후 다시 시도하세요.':'저장하지 못했습니다. 브라우저 저장 공간을 확인하세요.'));
 });
}
