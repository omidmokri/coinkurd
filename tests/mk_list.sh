# Author: Omid Dabbaghchi Mokri. What this round looks at: name|JSON
cat <<'L'
p1_fa_dark|{"w":1440,"h":860,"do":["wait:5000","shot","click:[data-ma=fold]","wait:700","shot"]}
p2_ckb_light|{"lang":"ckb","coin":"IR_GERAM18","tf":"1d","light":1,"w":1440,"h":860,"do":["wait:5000","shot"]}
p3_ph_fa|{"w":390,"h":844,"tf":"1d","do":["wait:5000","shot","click:[data-ma=open]","wait:900","shot","eval:document.querySelector('.mk-sc').scrollTop=420","shot"]}
p4_ph_ckb|{"w":390,"h":844,"lang":"ckb","light":1,"coin":"IR_GERAM18","tf":"1d","do":["wait:5000","click:[data-ma=open]","wait:900","shot"]}
p5_ckb1d|{"lang":"ckb","tf":"1d","w":1440,"h":860,"do":["wait:5000","shot"]}
p6_kmr|{"lang":"kmr","tf":"4h","w":1366,"h":768,"do":["wait:5000","shot"]}
p7_small|{"h":600,"do":["wait:4500","shot","eval:(()=>{const c=PRO.app.cells()[0],r=Object.values(c.series).find(r=>r&&r.pine&&r.x.id==='our_kurdistanimokristrategy');r.x.pn={ov:{in_2:'Off'}};c.indsChanged();return 1})()","wait:7000","shot","eval:JSON.stringify([PRO.MDash.state().open,PRO.MDash.state().bar])"]}
p8_fx|{"lang":"ckb","coin":"FX_EURUSD","tf":"1h","do":["wait:5000","shot","eval:(()=>{const c=PRO.app.cells()[0],r=Object.values(c.series).find(r=>r&&r.pine&&r.x.id==='our_kurdistanimokristrategy');r.x.pn={ov:{in_2:'Compact'}};c.indsChanged();return 1})()","wait:7000","shot"]}
L
