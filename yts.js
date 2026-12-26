// Author: Omid Dabbaghchi Mokri
// Runs inside YouTube Studio: uploads the approved Shorts of yt.json one by one and schedules each for its day, 18:00 UTC.
window.YTS=(()=>{const R='https://raw.githubusercontent.com/omidmokri/coinkurd/yt-outbox/';const sl=m=>new Promise(r=>setTimeout(r,m));
const all=(root=document)=>{const o=[];const w=n=>{for(const c of n.children||[]){o.push(c);if(c.shadowRoot)w(c.shadowRoot);w(c)}};w(root);return o};
const vis=e=>e&&e.getClientRects().length>0;const q=s=>all().filter(e=>e.matches(s)&&vis(e)).pop();
const L=()=>JSON.parse(localStorage.yts||'{}');const log=(k,v)=>{const l=L();l[k]=v+' '+new Date().toISOString().slice(11,19);localStorage.yts=JSON.stringify(l)};
const wait=async(f,ms,n)=>{const t=Date.now();for(;;){const v=f();if(v)return v;if(Date.now()-t>ms)throw Error('no '+n);await sl(400)}};
const put=async(e,t)=>{e.focus();document.execCommand('selectAll');document.execCommand('delete');const d=new DataTransfer();d.setData('text/plain',t);document.execCommand('insertText',false,t);await sl(400)};
const nrm=s=>s.replace(/\s+/g,' ').trim();
async function one(p,upTo){const k=p.files[0];if(/^(done|busy)/.test(L()[k]||''))return k+' already '+L()[k];log(k,'busy fetching');
 const b=await (await fetch(R+k)).arrayBuffer();const h=[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');if(h!==p.sha[k])throw Error('sha');
 log(k,'busy opening');q('#create-icon,ytcp-button[aria-label="Create"],button[aria-label="Create"]')?.click();await sl(1200);(await wait(()=>all().filter(e=>vis(e)&&/^(tp-yt-paper-item|ytcp-text-menu)$/i.test(e.tagName)===false&&nrm(e.textContent||'')==='Upload videos').pop(),8000,'menu')).click();
 const fi=await wait(()=>all().filter(e=>e.matches('input[type=file]')&&e.id!='ck-in'&&e.closest('ytcp-uploads-file-picker,ytcp-uploads-dialog')).pop()||all().find(e=>e.matches('input[type=file][name=Filedata]')),20000,'file input');
 const dt=new DataTransfer();dt.items.add(new File([b],k,{type:'video/mp4'}));fi.files=dt.files;fi.dispatchEvent(new Event('change',{bubbles:true}));log(k,'busy uploading');
 const ti=await wait(()=>q('#title-textarea #textbox'),90000,'title');await sl(2500);await put(ti,p.title);await put(q('#description-textarea #textbox'),p.text);
 const radio=q('tp-yt-paper-radio-button[name=VIDEO_MADE_FOR_KIDS_NOT_MFK]');radio?.click();await sl(500);
 const T=nrm(ti.textContent),D=nrm(q('#description-textarea #textbox').innerText);if(T!==nrm(p.title)||D!==nrm(p.text))throw Error('text differs');
 log(k,'busy details filled');if(upTo==='details')return 'details filled';return 'ok'}
return{sl,all,vis,q,wait,put,nrm,log,L,one,R}})();'YTS ready'
