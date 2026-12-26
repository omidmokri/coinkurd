# Author: Omid Dabbaghchi Mokri. What this round looks at: name|JSON
cat <<'L'
p1_fa_dark|{"w":1440,"h":860,"dpr":2.4,"do":["wait:5000","el:.mk-dock","shot","click:[data-ma=fold]","wait:700","shot"]}
p2_ckb_light|{"lang":"ckb","coin":"IR_GERAM18","tf":"1d","light":1,"w":1440,"h":860,"dpr":2.4,"do":["wait:5000","el:.mk-dock","shot"]}
p5_ckb1d|{"lang":"ckb","tf":"1d","w":1440,"h":860,"dpr":2.4,"do":["wait:5000","el:.mk-dock","shot"]}
p3_ph_fa|{"w":390,"h":844,"tf":"1d","do":["wait:5000","shot","click:[data-ma=open]","wait:1200","shot","eval:document.querySelector('.mk-sc').scrollTop=470","wait:300","shot"]}
p4_ph_ckb|{"w":390,"h":844,"lang":"ckb","light":1,"coin":"IR_GERAM18","tf":"1d","do":["wait:5000","click:[data-ma=open]","wait:1200","shot"]}
p12_3d|{"tf":"4h","w":1440,"h":860,"do":["click:#pm-3d","wait:10000","shot"]}
L
