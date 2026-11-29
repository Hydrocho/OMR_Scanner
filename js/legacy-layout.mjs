// Portrait form distributed before the landscape revision.
const corners=[[9,9],[201,9],[201,288],[9,288]];
const middle=[[9,191],[201,191]];
const direction=[16,9];
const idFields=Array.from({length:7},(_,i)=>Array.from({length:10},(_,n)=>[i<5?24+8*i:78+8*(i-5),44+n*4.8]));
const bubbles=Array.from({length:60},(_,q)=>Array.from({length:5},(_,a)=>[29+62*Math.floor(q/20)+7.2*a,109+(q%20)*7.6+Math.floor(q%20/5)*5]));
export const legacyLayout={width:210,height:297,corners,middle,direction,idFields,bubbles,rx:1.65,ry:1.15};

// Landscape form with upright marking ovals.
const gradeStart=1;
const landscapeIds=Array.from({length:7},(_,i)=>{
 const digits=i===0?[1,2,3]:[0,1,2,3,4,5,6,7,8,9];
 return digits.map(n=>[i<5?21+7*i:64+7*(i-5),47+n*6.6]);
});
const landscapeAnswers=Array.from({length:60},(_,q)=>Array.from({length:5},(_,a)=>[103+65*Math.floor(q/20)+8.6*a,37+(q%20)*7.15+Math.floor(q%20/5)*5]));
export const landscapeLayout={width:297,height:210,corners:[[9,9],[288,9],[288,201],[9,201]],middle:[[9,105],[288,105]],direction:[16,9],idFields:landscapeIds,gradeStart,bubbles:landscapeAnswers,rx:1.15,ry:2};
