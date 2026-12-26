# Author: Omid Dabbaghchi Mokri. What this round looks at: name|JSON
cat <<'L'
p3_ph_fa|{"w":390,"h":844,"tf":"1d","do":["wait:5000","shot","click:[data-ma=open]","wait:900","shot","eval:document.querySelector('.mk-sc').scrollTop=470","shot"]}
p8_fx|{"lang":"ckb","coin":"FX_EURUSD","tf":"1h","do":["wait:3000","shot"]}
p9_off|{"do":["set","sel:.pm-pset select >> nth=2|Off","click:.pm-pset [data-ok]","wait:16000","shot","eval:JSON.stringify([PRO.MDash.state().open,PRO.MDash.state().bar])"]}
p10_compact|{"lang":"ckb","do":["set","eval:[...document.querySelectorAll('.pm-pset select')].slice(0,4).map(s=>[...s.options].map(o=>o.textContent).join('/'))","eval:(()=>{const s=document.querySelectorAll('.pm-pset select')[2];s.value='Compact';s.selectedIndex=[...s.options].findIndex(o=>o.textContent==='کورت');s.dispatchEvent(new Event('change',{bubbles:true}));return s.value})()","click:.pm-pset [data-ok]","wait:16000","shot"]}
p11_multi|{"w":1440,"h":860,"do":["click:#pm-lay","wait:500","shot","eval:(()=>{const b=[...document.querySelectorAll('.pm-menu button')];b[1]&&b[1].click();return b.length})()","wait:6000","shot"]}
L
