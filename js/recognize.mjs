import {layout} from './form-layout.mjs';
import {legacyLayout,landscapeLayout} from './legacy-layout.mjs';
// Search connected ink components only inside a registration window.
function marker(img,cx,cy,radius,w,h){
 const left=Math.max(0,Math.floor(cx-radius)),top=Math.max(0,Math.floor(cy-radius));
 const width=Math.min(img.width-left,Math.ceil(radius*2)),height=Math.min(img.height-top,Math.ceil(radius*2));
 if(width<1||height<1)return null;
 const mask=new Uint8Array(width*height),queue=new Int32Array(mask.length);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const k=((top+y)*img.width+left+x)*4;mask[y*width+x]=img.data[k]<140?1:0}
 let best=null,bestScore=Infinity;
 for(let i=0;i<mask.length;i++){if(!mask[i])continue;
 let count=1,pos=0,minX=width,maxX=0,minY=height,maxY=0,sx=0,sy=0;queue[0]=i;mask[i]=0;
 while(pos<count){const n=queue[pos++],x=n%width,y=Math.floor(n/width);
 minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);sx+=x;sy+=y;
 for(const delta of [-width,width,-1,1]){if((delta===-1&&x===0)||(delta===1&&x===width-1))continue;const j=n+delta;if(mask[j]){mask[j]=0;queue[count++]=j}}
 }
 const cw=maxX-minX+1,ch=maxY-minY+1;
 if(cw<w*.65||cw>w*1.45||ch<h*.65||ch>h*1.5||count/(cw*ch)<.7)continue;
 const x=left+sx/count,y=top+sy/count;
 const score=Math.abs(cw/w-1)+Math.abs(ch/h-1)+Math.hypot(x-cx,y-cy)/radius*.35;
 if(score<bestScore){best=[x,y];bestScore=score}
 }
 return best;
}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
// Earlier portrait cards put the identity grid above the answer block.
const topEntryLayout={
 ...layout, direction:[31,9],
 idFields:Array.from({length:7},(_,i)=>(i===0?[1,2,3]:[0,1,2,3,4,5,6,7,8,9])
   .map(n=>[i<5?21+7*i:64+7*(i-5),47+n*6.6])),
 bubbles:Array.from({length:40},(_,q)=>Array.from({length:5},(_,a)=>
   [42+88*Math.floor(q/20)+10*a,128+(q%20)*7+Math.floor(q%20/5)*5]))
};
const previousStudentLayout={...topEntryLayout,direction:[24,9],topBars:null};
function registration(img,form){
 const {corners,middle,direction}=form;
 const [left,top]=corners[0],[right,bottom]=corners[2],midY=middle[0][1];
 const scale=img.width/form.width,sy=img.height/form.height;
 const found=corners.map(([x,y])=>marker(img,x*scale,y*sy,15*scale,4*scale,4*sy));
 if(found.some(p=>!p))return null;
 const [tl,tr,br,bl]=found;
 function base(x,y){const u=(x-left)/(right-left),v=(y-top)/(bottom-top);return mix(mix(tl,tr,u),mix(bl,br,u),v)}
 const dir=base(...direction);
 if(!marker(img,...dir,2.4*scale,2*scale,2*sy))return null;
 const expected=middle.map(p=>base(...p));
 const mid=expected.map(p=>marker(img,...p,5*scale,4*scale,2*sy));
 const middleAligned=mid.every((p,i)=>p&&Math.hypot(p[0]-expected[i][0],p[1]-expected[i][1])<3.8*scale);
 const bars=form.topBars;
 const topAligned=!bars||bars.xs.every(x=>{
  const pos=base(x,bars.y);
  const hit=marker(img,...pos,3.2*scale,bars.width*scale,bars.height*sy);
  return hit&&Math.hypot(hit[0]-pos[0],hit[1]-pos[1])<=1.5*scale;
 });
 const reliable=middleAligned&&topAligned;
 function project(x,y){
 if(!middleAligned)return base(x,y);
 const u=(x-left)/(right-left),center=mix(mid[0],mid[1],u);
 return y<=midY?mix(mix(tl,tr,u),center,(y-top)/(midY-top)):mix(center,mix(bl,br,u),(y-midY)/(bottom-midY));
 }
 return {project,reliable,scale};
}
function sample(img,project,pt,form){
 let sum=0,count=0;
 for(let dy=-.6;dy<=.61;dy+=.2)for(let dx=-1;dx<=1.01;dx+=.2){
 const [x,y]=project(pt[0]+dx*form.rx/1.65,pt[1]+dy*form.ry/1.15),k=(Math.round(y)*img.width+Math.round(x))*4;
 sum+=1-img.data[k]/255;count++;
 }
 return sum/count;
}
export function recognize(canvas){
 for(const form of [layout,topEntryLayout,previousStudentLayout,legacyLayout,landscapeLayout]){
 const {idFields,bubbles}=form;
 const sameOrientation=(canvas.width>canvas.height)===(form.width>form.height);
 for(const angle of sameOrientation?[0,180]:[90,270]){
 const upright=rotate(canvas,angle),ctx=upright.getContext('2d',{willReadFrequently:true});
 const img=ctx.getImageData(0,0,upright.width,upright.height),frame=registration(img,form);
 if(!frame)continue;
 function read(group,offset){
 const levels=group.map(pt=>sample(img,frame.project,pt,form));
 const value=levels.flatMap((v,i)=>v>.40?[String(i+offset)]:[]).join('');
 return {value,uncertain:levels.some(v=>v>.13&&v<.60),levels};
 }
 const ids=idFields.map((group,i)=>read(group,i===0?(form.gradeStart??0):0)),ans=bubbles.map(g=>read(g,1));
 const digits=ids.map(r=>r.value.length===1&&!r.uncertain?r.value:'?').join('');
 return {angle,aligned:frame.reliable,sid:digits.slice(0,5),code:digits.slice(5),answers:ans.map(r=>r.value),uncertain:ans.flatMap((r,i)=>r.uncertain?[i]:[]),levels:ans.map(r=>r.levels),centers:bubbles.map(row=>row.map(p=>frame.project(...p)))};
 }
 }
 return {angle:0,aligned:false,sid:'',code:'',answers:Array(layout.bubbles.length).fill(''),uncertain:[]};
}
export function rotate(canvas,angle){
 if(!angle)return canvas;
 const c=document.createElement('canvas'),swap=angle%180!==0;
 c.width=swap?canvas.height:canvas.width;c.height=swap?canvas.width:canvas.height;
 const ctx=c.getContext('2d');ctx.translate(c.width/2,c.height/2);ctx.rotate(angle*Math.PI/180);ctx.drawImage(canvas,-canvas.width/2,-canvas.height/2);return c;
}
