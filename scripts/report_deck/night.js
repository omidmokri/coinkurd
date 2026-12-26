/* The evening of a big US release: Bitcoin around it, expected against announced, the odds before the Fed. Author: Omid Dabbaghchi Mokri
   Loaded after deck.js and find.js and uses their pens. It draws what scripts/macro_night.py wrote; it makes up no word and no number. */
Object.assign(P,{
 night(p){const cg=RGB[p.up?G:R];bg(`rgba(${cg},.2)`,'rgba(196,112,26,.3)');head(p);const L=p.k,m=L.length,X0=60,X1=1020,Y0=450,Y1=1010,hi=Math.max(...L.map(k=>k[1])),lo=Math.min(...L.map(k=>k[2])),st=(X1-X0)/m,w=Math.min(26,st*.62),y=v=>mix(Y1,Y0+30,(v-lo)/(hi-lo||1)),X=i=>X0+st*(i+.5),ex=X0+st*p.at;
  let g=x.createLinearGradient(ex,0,X1+20,0);g.addColorStop(0,`rgba(${cg},.16)`);g.addColorStop(1,`rgba(${cg},.03)`);x.fillStyle=g;x.fillRect(ex,Y0-10,1060-ex,Y1-Y0+40);
  L.forEach((k,i)=>{const u=k[3]>=k[0],on=i>=p.at,co=on?(u?G:R):'#6d6a78';x.save();x.globalAlpha=on?1:.75;if(on){x.shadowColor=co;x.shadowBlur=14}x.strokeStyle=co;x.lineWidth=3;x.beginPath();x.moveTo(X(i),y(k[1]));x.lineTo(X(i),y(k[2]));x.stroke();x.fillStyle=co;const a=y(Math.max(k[0],k[3])),b=y(Math.min(k[0],k[3]));x.fillRect(X(i)-w/2,a,w,Math.max(3,b-a));x.restore()});
  const p0=y(L[p.at][0]);x.save();x.setLineDash([12,10]);x.strokeStyle='rgba(255,246,226,.55)';x.lineWidth=2;x.beginPath();x.moveTo(ex,p0);x.lineTo(1040,p0);x.stroke();x.restore();
  x.strokeStyle=O;x.lineWidth=4;x.beginPath();x.moveTo(ex,Y0-6);x.lineTo(ex,Y1+30);x.stroke();tag(p.lab,cl(ex,170,910),Y0-22,O);
  foot(p.note,1100);cells(p.cells,1146)},
 versus(p){bg('rgba(196,112,26,.34)','rgba(24,90,120,.36)');head(p);const m=p.rows.length,top=520,h=Math.min(150,(600-(m-1)*14)/m);t('انتظار',560,top-24,30,700,S,'center');t('اعلام شد',220,top-24,30,700,S,'center');
  p.rows.forEach((r,i)=>{const Y=top+i*(h+14),off=r[3]===1||r[3]===-1,co=off?O:B;x.fillStyle=off?'rgba(255,176,58,.13)':'rgba(255,246,226,.055)';rr(40,Y,1000,h,28);x.fill();if(off){x.strokeStyle='rgba(255,176,58,.6)';x.lineWidth=2;x.stroke()}
   const[Q,z]=wrap(r[0],34,700,320,2);Q.forEach((l,k)=>t(l,1005,Y+h/2-(Q.length-1)*z*.7+k*z*1.4+z*.36,z,700,A));const f=(s,X,sz,c)=>(/[\u0621-\u064a]/.test(s)?t:num)(s,X,Y+h/2+sz*.36,sz,900,c,'center',300);f(r[1],560,46,S);f(r[2],220,64,co)});
  foot(p.note,1190);if(p.note2)t(p.note2,1020,1238,28,500,S,'right',960)},
 odds(p){bg('rgba(24,90,120,.34)','rgba(196,112,26,.34)');head(p);p.rows.forEach((r,i)=>{const Y=500+i*200,w=Math.max(26,960*r[1]/100),co=r[3]?O:'#3a3743';t(r[0],1020,Y,40,700,r[3]?A:S);num(r[2],60,Y,52,900,r[3]?O:S,'left');x.fillStyle='rgba(255,246,226,.06)';rr(60,Y+28,960,76,38);x.fill();x.save();if(r[3]){x.shadowColor=O;x.shadowBlur=34}const g=x.createLinearGradient(1020,0,1020-w,0);g.addColorStop(0,r[3]?'#ffe9ae':'#565262');g.addColorStop(1,co);x.fillStyle=g;rr(1020-w,Y+28,w,76,Math.min(38,w/2));x.fill();x.restore()});
  foot(p.note,1190);if(p.note2)t(p.note2,1020,1238,28,500,S,'right',960)}});
