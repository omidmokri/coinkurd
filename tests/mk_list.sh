# Author: Omid Dabbaghchi Mokri. What this round looks at: name|JSON
cat <<'L'
a_fa1h|{"h":650,"do":["wait:1500","shot","click:[data-mt=en]","shot","eval:JSON.stringify([document.querySelector('.mk-dock').className,document.querySelector('.mk-sc').scrollHeight,document.querySelector('.mk-sc').clientHeight])"]}
b_ckb1d|{"lang":"ckb","tf":"1d","w":1440,"h":900,"do":["wait:1500","shot","eval:document.querySelector('.mk-dock').className"]}
c_ir|{"lang":"fa","coin":"IR_GERAM18","tf":"1d","light":1,"w":1440,"h":900,"do":["wait:1500","shot","eval:document.querySelector('.mk-v').dispatchEvent(new PointerEvent('pointerover',{bubbles:true,pointerType:'mouse'}))","shot"]}
e_kmr|{"lang":"kmr","tf":"4h","w":1366,"h":768,"do":["wait:1500","shot","click:[data-ma=lang]","shot","eval:[...document.querySelectorAll('.pm-mi')].find(b=>/English/.test(b.textContent)).click()","wait:1500","shot"]}
g_3d|{"lang":"ckb","tf":"4h","do":["click:#pm-3d","wait:9000","shot"]}
h_multi|{"tf":"1h","do":["eval:(()=>{const c=PRO.app.cells()[0];return c&&Object.keys(PRO.app).filter(k=>/lay|grid/i.test(k)).join()})()","click:[data-ma=fold]","reload","shot","eval:(()=>{const s=PRO.app.cells()[0],u=Object.keys(s.series).find(u=>s.series[u]&&s.series[u].pine),x=s.series[u].x;x.pn={ov:{in_2:'Off'}};s.indsChanged();return JSON.stringify(s.series[u].pine.sc.in.slice(1,7).map(q=>[q.id,q.o,q.v]))})()","wait:6000","shot"]}
L
