# Author: Omid Dabbaghchi Mokri. What this round looks at: name|JSON
cat <<'L'
a_fa1h|{"h":650,"do":["wait:2500","shot","eval:JSON.stringify([document.querySelector('.mk-sc').scrollHeight,document.querySelector('.mk-sc').clientHeight])","click:[data-mt=en]","shot"]}
b_ckb1d|{"lang":"ckb","tf":"1d","w":1440,"h":900,"do":["wait:2500","eval:JSON.stringify([document.querySelector('.mk-sc').scrollHeight,document.querySelector('.mk-sc').clientHeight,document.querySelector('.pm-body').clientHeight])","shot","click:[data-mt=al]","shot","click:[data-ma=lang]","shot"]}
c_ir|{"lang":"ckb","coin":"IR_GERAM18","tf":"1d","light":1,"w":1440,"h":820,"do":["wait:2500","shot","eval:document.querySelector('.mk-v').dispatchEvent(new PointerEvent('pointerover',{bubbles:true}))","shot"]}
d_ph|{"w":390,"h":844,"lang":"ckb","tf":"1d","light":1,"do":["wait:2500","shot","click:[data-ma=open]","wait:600","shot","eval:document.querySelector('.mk-sc').scrollTop=600","shot"]}
e_kmr|{"lang":"kmr","tf":"4h","w":1920,"h":1080,"dpr":1,"do":["wait:2500","shot"]}
L
