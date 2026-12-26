# Author: Omid Dabbaghchi Mokri. What this round looks at: name|JSON
cat <<'L'
a|{"do":["shot","eval:(()=>{const a=[],t=Date.now();window.__w=a;const i=setInterval(()=>{const s=PRO.MDash.state(),b=document.querySelector('.mk-v strong');a.push([Date.now()-t,s&&s.open,PRO.app.cells()[0].box.clientWidth,!!document.querySelector('.mk-wait'),b&&getComputedStyle(b).visibility])},120);setTimeout(()=>clearInterval(i),7000);PRO.app.cells()[0].setTF('4h');return 1})()","wait:7000","eval:(()=>{let l='';return __w.filter(q=>{const k=q.slice(1).join();if(k===l)return false;l=k;return true})})()","shot"]}
b|{"tf":"4h","do":["eval:(()=>{PRO.app.cells()[0].setSym('ETH');return 1})()","wait:6000","shot","eval:(()=>{const c=PRO.app.cells()[0];c.cfg.inds=c.cfg.inds.filter(x=>x.id!=='our_kurdistanimokristrategy');c.indsChanged();return 1})()","wait:900","shot","eval:JSON.stringify([PRO.MDash.state().open,PRO.MDash.state().bar])"]}
c|{"w":390,"h":844,"lang":"ckb","light":1,"do":["shot","click:[data-ma=open]","wait:900","shot"]}
d|{"lang":"ckb","tf":"4h","do":["click:#pm-3d","wait:8000","shot"]}
L
