# Author: Omid Dabbaghchi Mokri. What this round looks at: name|JSON
cat <<'L'
a_fa|{"h":650,"do":["eval:JSON.stringify([...document.scripts].map(s=>s.src).filter(s=>/mokri|app\\.js|pine/.test(s)))","shot","click:[data-mt=en]","shot","click:[data-ma=fold]","wait:600","shot","reload","shot","click:[data-ma=open]","wait:600","shot","eval:JSON.stringify([PRO.app.cells()[0].box.getBoundingClientRect().right,document.querySelector('.mk-dock').getBoundingClientRect().left,PRO.M3D_V,document.querySelectorAll('.pm-ptbl:not([hidden]) td').length])"]}
b_ckb|{"lang":"ckb","coin":"IR_GERAM18","tf":"1d","light":1,"w":1440,"h":900,"do":["shot","click:[data-ma=lang]","shot","eval:(()=>{[...document.querySelectorAll('.pm-mi')].find(b=>/فارسی/.test(b.textContent)).click();return 1})()","wait:1500","shot"]}
c_ph|{"w":390,"h":844,"tf":"1d","do":["wait:4000","shot","click:[data-ma=open]","wait:900","shot","click:.mk-net","wait:300","shot"]}
d_phckb|{"w":390,"h":844,"lang":"ckb","light":1,"coin":"IR_GERAM18","tf":"1d","do":["wait:4000","click:[data-ma=open]","wait:900","shot","click:[data-ma=fold]","wait:600","shot"]}
e_3d|{"lang":"ckb","tf":"4h","do":["click:#pm-3d","wait:9000","shot"]}
f_kmr|{"lang":"kmr","tf":"1d","w":1440,"h":900,"do":["shot"]}
L
