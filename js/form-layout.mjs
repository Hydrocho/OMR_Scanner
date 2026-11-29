export const subjects=[['01','국어'],['12','영어'],['05','수학'],['06','과학'],['02','사회'],['08','정보'],['03','역사'],['07','기술·가정']];
export const names=Object.fromEntries(subjects);
export const corners=[[9,9],[201,9],[201,288],[9,288]];
export const middle=[[9,202],[201,202]];
export const direction=[34,9];
const topBars={xs:[43,48,53,58,83,88,93,123,128,133,138,164,169,174],y:9,width:1.5,height:3.6};
const gradeStart=1;
export const idFields=Array.from({length:7},(_,i)=>{
 const digits=i===0?[1,2,3]:[0,1,2,3,4,5,6,7,8,9];
 return digits.map(n=>[23+8*i,117+n*6.9]);
});
export const bubbles=Array.from({length:40},(_,q)=>Array.from({length:5},(_,a)=>[104+55*Math.floor(q/20)+7.4*a,53+(q%20)*10.9+Math.floor(q%20/5)*4]));
export const layout={width:210,height:297,corners,middle,direction,topBars,idFields,gradeStart,bubbles,rx:1.15,ry:2};
export function formSVG(){
 const parts=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="210mm" height="297mm" font-family="Malgun Gothic, sans-serif"><rect width="210" height="297" fill="white"/>'];
 function box(x,y,w,h){parts.push(`<rect x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}"/>`)}
 function label(x,y,t,size=3,anchor='start',bold=false){parts.push(`<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" font-weight="${bold?700:400}">${t}</text>`)}
 function oval([x,y]){parts.push(`<ellipse cx="${x}" cy="${y}" rx="${layout.rx}" ry="${layout.ry}" fill="none" stroke="black" stroke-width=".22"/>`)}
 function line(x1,y1,x2,y2){
  parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ababab" stroke-width=".10"/>`);
 }
 function outline(left,top,right,bottom){
  line(left,top,right,top);
  line(right,top,right,bottom);
  line(right,bottom,left,bottom);
  line(left,bottom,left,top);
 }
 corners.forEach(([x,y])=>box(x,y,4,4));middle.forEach(([x,y])=>box(x,y,4,2));
 for(const x of topBars.xs)box(x,topBars.y,topBars.width,topBars.height);
 box(...direction,2,2);
 label(14,25,'OMR 답안지',6,'start',true);
 // Ruled spaces for handwriting, as on a classroom exam cover sheet.
 line(14,40,32,40);label(33,39,'년',3);
 line(39,40,51,40);label(52,39,'월',3);line(59,40,70,40);label(71,39,'일',3);
 label(14,51,'학기',3);line(22,52,32,52);label(36,51,'고사명',3);line(48,52,75,52);
 label(14,66,'과목명',3.4,'start',true);line(28,67,75,67);
 label(14,81,'성명',3.4,'start',true);line(28,82,75,82);

 // The seven digit boxes share their centre lines with the seven OMR columns.
 label(14,90,'학번 · 과목코드',3.5,'start',true);
 outline(19,93,75,185);
 line(19,101,75,101);line(13,112,75,112);
 line(13,112,13,185);line(13,185,19,185);
 for(const x of [27,43,59])line(x,93,x,185);
 for(const x of [35,51,67])line(x,101,x,112);
 for(const [x,t] of [[23,'학년'],[35,'반'],[51,'번호'],[67,'과목코드']])label(x,98.6,t,2.8,'middle',true);
 for(let n=0;n<10;n++)label(16,118+n*6.9,n,2.8,'middle');
 idFields.forEach(col=>col.forEach(oval));

 outline(13,191,75,232);
 label(16,197,'과목코드표',3.3,'start',true);line(13,200,75,200);
 subjects.forEach(([code,name],i)=>{
  const x=17+(i%2)*30,y=206+Math.floor(i/2)*7;
  label(x,y,code,3);label(x+7,y,name,3);
 });
 label(14,241,'학번과 과목코드는 위 칸에 적고',2.8);
 label(14,246,'바로 아래 같은 숫자를 칠하세요.',2.8);
 outline(13,252,75,277);
 label(16,258,'감독교사 확인',3.3,'start',true);
 label(72,270,'서명 또는 날인',2.8,'end');

 outline(82,19,195,277);
 label(138.5,26,'선택형 답안',4.2,'middle',true);
 label(138.5,33,'각 문항에서 한 칸을 진하게 칠하세요.',2.9,'middle');
 line(82,36,195,36);line(138.5,36,138.5,277);
 for(const x of [96,151])line(x,36,x,277);
 for(const x of [89,144])label(x,45,'문번',2.8,'middle');
 bubbles.forEach((row,q)=>{
  label(row[0][0]-15,row[0][1]+1.2,q+1,3.4,'middle',true);
  row.forEach((pt,i)=>{oval(pt);if(q%5===0)label(pt[0],pt[1]-5,i+1,3,'middle')});
 });
 label(105,288,'A4 세로  ·  실제 크기 100%  ·  단면 인쇄',2.8,'middle');
 return parts.join('')+'</svg>';
}
