# Author: Omid Dabbaghchi Mokri. What this round looks at: name|JSON
cat <<'L'
fa|{"do":["eval:JSON.stringify([...document.scripts].map(s=>s.src).filter(s=>/mokri|ours|app\\.js|pine/.test(s)))","set","sel:.pm-pset select >> nth=0|کوردی (سۆرانی)","shot","click:.pm-pset [data-ok]","wait:800","shot","reload","shot","eval:PRO.Mokri.missed()","set","sel:.pm-pset select >> nth=0|Kurdî (Kurmancî)","click:.pm-pset [data-ok]","wait:800","shot"]}
ckb|{"lang":"ckb","tf":"4h","w":1440,"h":900,"do":["shot"]}
kmr|{"lang":"kmr","tf":"1d","w":1440,"h":900,"do":["set","shot"]}
ph|{"w":390,"h":844,"lang":"ckb","do":["set","shot"]}
d3|{"lang":"ckb","tf":"4h","do":["click:#pm-3d","wait:9000","shot"]}
L
