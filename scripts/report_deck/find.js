/* The daily finding for Instagram: ask on the first picture, answer on the second, what it means on the third. Author: Omid Dabbaghchi Mokri
   Loaded after deck.js and uses its pens. It draws what scripts/daily_find.py wrote; it makes up no word and no number. */
const tag=(s,X,Y,col)=>{x.font='700 30px V';const w=x.measureText(s).width+56;x.fillStyle='rgba(8,7,11,.72)';rr(X-w/2,Y-42,w,62,31);x.fill();x.strokeStyle=col;x.lineWidth=2;x.stroke();t(s,X,Y,30,700,col,'center')};
/* a lit or an unlit glass ball */
function ball(X,Y,r,on,co){x.save();if(on){const g=x.createRadialGradient(X,Y,r*.5,X,Y,r*2.1);g.addColorStop(0,`rgba(${co},.5)`);g.addColorStop(1,`rgba(${co},0)`);x.fillStyle=g;x.beginPath();x.arc(X,Y,r*2.1,0,7);x.fill()}
 const g=x.createRadialGradient(X-r*.35,Y-r*.45,r*.05,X,Y,r);if(on){g.addColorStop(0,'#fff8e6');g.addColorStop(.28,`rgb(${co})`);g.addColorStop(1,`rgba(${co},.55)`)}else{g.addColorStop(0,'#3a3743');g.addColorStop(.5,'#1d1b25');g.addColorStop(1,'#121018')}
 x.fillStyle=g;x.beginPath();x.arc(X,Y,r,0,7);x.fill();x.strokeStyle=on?`rgba(${co},.9)`:'rgba(255,246,226,.13)';x.lineWidth=2;x.stroke();x.restore()}
const RGB={[G]:'53,214,148',[R]:'255,98,89',[O]:'255,176,58',[B]:'154,244,246'};
/* a column with depth, standing on the ground line; v is its height */
function column(X,base,w,h,co,dark){const d=30,c0=dark?['#2b2834','#17151d','#3b3746']:co;let g=x.createLinearGradient(0,base-h,0,base);g.addColorStop(0,c0[0]);g.addColorStop(1,c0[1]);x.save();if(!dark){x.shadowColor=c0[0];x.shadowBlur=46}x.fillStyle=g;x.fillRect(X,base-h,w,h);x.restore();
 x.fillStyle=c0[2];x.beginPath();x.moveTo(X,base-h);x.lineTo(X+d,base-h-d*.7);x.lineTo(X+w+d,base-h-d*.7);x.lineTo(X+w,base-h);x.fill();g=x.createLinearGradient(0,base-h,0,base);g.addColorStop(0,c0[1]);g.addColorStop(1,'rgba(0,0,0,.75)');x.fillStyle=g;x.beginPath();x.moveTo(X+w,base-h);x.lineTo(X+w+d,base-h-d*.7);x.lineTo(X+w+d,base-d*.7);x.lineTo(X+w,base);x.fill();
 x.fillStyle='rgba(255,255,255,.09)';x.fillRect(X+w*.08,base-h,w*.1,h)}
const COL={gold:['#ffcb5e','#8a5208','#ffe9ae'],green:['#4be3a8','#14684a','#a4f7d2'],ice:['#8feef0','#1c6a74','#d3ffff'],red:['#ff7a70','#7d2622','#ffb8b2']};
function foot(s,Y=1206){if(s)t(s,1020,Y,33,700,A,'right',960)}
Object.assign(P,{
 race(p){bg('rgba(196,112,26,.34)','rgba(20,60,60,.42)');head(p);const Q=p.rows,m=Q.length,st=(p.hide?960:880)/m,base=p.hide?1040:1010,top=p.hide?470:500,mx=Math.max(...Q.map(q=>q[1]),p.line||0),k=(base-top)/mx,w=Math.min(170,st*.62);
  x.strokeStyle='rgba(255,246,226,.35)';x.lineWidth=2;x.beginPath();x.moveTo(40,base);x.lineTo(1040,base);x.stroke();
  Q.forEach((q,i)=>{const X=1020-(i+1)*st+(st-w)/2-10,h=p.hide?(base-top)*.8:q[1]*k;column(X,base,w,h,COL[q[2]],p.hide);if(p.hide)t('؟',X+w/2,base-h/2+44,128,900,O,'center');else num(q[3],X+w/2+8,base-h-44,52,900,q[2]=='red'?R:A,'center',st-6);t(q[0],X+w/2,base+52,32,900,A,'center',st-10);if(q[4]&&!p.hide)num(q[4],X+w/2,base+92,27,700,q[5],'center',st-10)});
  if(p.line&&!p.hide){const y=base-p.line*k;x.save();x.setLineDash([14,12]);x.strokeStyle=O;x.lineWidth=3;x.beginPath();x.moveTo(40,y);x.lineTo(1040,y);x.stroke();x.restore();x.fillStyle='#08070b';x.fillRect(36,y-30,78,60);num(p.lab,108,y+12,32,900,O)}
  foot(p.note,1190);if(p.note2)t(p.note2,1020,1238,29,500,S,'right',960)},
 dots(p){const c=RGB[p.col];bg(p.hide?'rgba(196,112,26,.3)':`rgba(${c},.2)`,'rgba(30,24,70,.42)');head(p);const X0=110,X1=970,Y0=440,Y1=p.hide?1100:1000,sx=(X1-X0)/9,sy=(Y1-Y0)/9,r=Math.min(sx,sy)*.36;
  for(let i=0;i<100;i++){const X=X1-(i%10)*sx,Y=Y0+Math.floor(i/10)*sy;ball(X,Y,r,!p.hide&&i<p.on,c)}
  if(p.hide){const g=x.createRadialGradient(540,770,40,540,770,360);g.addColorStop(0,'rgba(8,7,11,.96)');g.addColorStop(.55,'rgba(8,7,11,.8)');g.addColorStop(1,'rgba(8,7,11,0)');x.fillStyle=g;x.fillRect(100,400,880,760);t('؟',540,900,400,900,O,'center');foot(p.note,1196);if(p.note2)t(p.note2,1020,1242,29,500,S,'right',960)}
  else{foot(p.note,1090);cells(p.cells,1138)}},
 fan(p){bg('rgba(24,90,120,.34)','rgba(120,60,20,.36)');head(p);const M=p.past,F=p.hide?[]:p.paths,all=[...M,...F.flatMap(f=>f[0])],hi=Math.max(...all),lo=Math.min(...all),Y0=440,Y1=p.hide?1040:1010,y=v=>mix(Y1,Y0,(v-lo)/(hi-lo)),xm=p.hide?690:430,X=i=>mix(60,xm,i/(M.length-1)),Z=j=>mix(xm,p.hide?1040:1010,j/30);
  x.save();x.setLineDash([10,12]);x.strokeStyle='rgba(255,246,226,.3)';x.lineWidth=2;x.beginPath();x.moveTo(xm,Y0-20);x.lineTo(xm,Y1+20);x.stroke();x.restore();
  if(p.hide){const cy=y(M[M.length-1]),a=Math.max(400,cy-330),b=Math.min(1130,cy+230);for(const k of[1,.72,.44]){const g=x.createLinearGradient(xm,0,1080,0);g.addColorStop(0,'rgba(154,244,246,0)');g.addColorStop(1,'rgba(154,244,246,.075)');x.fillStyle=g;x.beginPath();x.moveTo(xm,cy);x.lineTo(1080,mix(cy,a,k));x.lineTo(1080,mix(cy,b,k));x.fill()}t('؟',920,(a+b)/2+110,300,900,O,'center')}
  for(const[f,up]of F){const co=up?G:R;x.save();x.lineJoin='round';x.strokeStyle=co;x.globalAlpha=.85;x.shadowColor=co;x.shadowBlur=16;x.lineWidth=4;x.beginPath();f.forEach((v,j)=>x.lineTo(Z(j),y(v)));x.stroke();x.beginPath();x.arc(Z(30),y(f[30]),8,0,7);x.fillStyle=co;x.fill();x.restore()}
  x.save();x.lineJoin='round';x.strokeStyle='#ffc566';x.shadowColor='#ffb03a';x.shadowBlur=26;x.lineWidth=7;x.beginPath();M.forEach((v,i)=>x.lineTo(X(i),y(v)));x.stroke();x.restore();coin(xm,y(M[M.length-1]),p.hide?74:42,.55);
  {const low=y(M[M.length-1])>(Y0+Y1)/2;tag('امروز',xm,p.hide&&low?Y0+10:Y1+66,O)}if(!p.hide)tag('۳۰ روز بعد',900,Y1+66,A);if(p.hide){foot(p.note,1192);if(p.note2)t(p.note2,1020,1238,29,500,S,'right',960)}else{foot(p.note,1136);cells(p.cells,1176)}},
 coins(p){bg(p.hide?'rgba(196,112,26,.3)':'rgba(24,120,86,.3)','rgba(30,24,70,.42)');head(p);const Q=p.coins,m=Q.length,cols=m>42?8:7,rows=Math.ceil(m/cols),Y0=p.hide?450:474,Y1=p.hide?1090:1000,sx=960/cols,sy=(Y1-Y0)/(rows-1||1),r=Math.min(sx,sy)*.43;
  Q.forEach((q,i)=>{const row=Math.floor(i/cols),inrow=row==rows-1?m-row*cols:cols,X=1020-(i%cols)*sx-sx/2-(cols-inrow)*sx/2,Y=Y0+row*sy,on=!p.hide&&q[1];ball(X,Y,r,on,RGB[q[2]?G:O]);if(q[0]){x.font='900 24px V';const z=Math.min(24,24*(r*1.55)/x.measureText(q[0]).width);num(q[0],X,Y+z*.36,z,900,on?'#0b0a10':'rgba(255,246,226,.55)','center')}});
  if(p.hide)foot(p.note,1206);else{foot(p.note,1092);cells(p.cells,1146)}},
 end(p){bg('rgba(196,112,26,.36)','rgba(20,60,60,.42)');head(p);let y=470;
  let S0;for(let z=38;z>=29;z--){S0=p.rows.map(s=>{const[L,q]=wrap(s,z,700,830,3);return[L,q,Math.max(112,L.length*q*1.45+44)]});if(S0.reduce((a,r)=>a+r[2]+20,0)<=1012-430)break}
  const free=1012-430-S0.reduce((a,r)=>a+r[2]+20,0),add=Math.max(0,Math.min(40,free/S0.length));y=430+Math.max(0,free-add*S0.length)/2;
  S0.forEach(([L,z,h0],i)=>{const h=h0+add;x.fillStyle='rgba(255,246,226,.055)';rr(40,y,1000,h,28);x.fill();x.fillStyle=O;x.beginPath();x.arc(980,y+h/2,30,0,7);x.fill();num('۱۲۳۴'[i],980,y+h/2+13,36,900,'#1a1206','center');L.forEach((l,k)=>t(l,920,y+h/2-(L.length-1)*z*.725+k*z*1.45+z*.36,z,700,A));y+=h+20});
  if(y>1036)ERR=ERR||'the text of the last picture is too long';const Y=1040;x.fillStyle='rgba(255,176,58,.14)';rr(40,Y,1000,176,28);x.fill();x.strokeStyle='rgba(255,176,58,.6)';x.lineWidth=2;x.stroke();t(p.ask[0],990,Y+66,38,900,A,'right',930);t(p.ask[1],990,Y+126,31,700,O,'right',930)}});
