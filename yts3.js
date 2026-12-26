// Author: Omid Dabbaghchi Mokri
// Third part: each video has its own hour (p.time, UTC); YTS.auto uploads and schedules a list one after the other and stops at the first doubt.
Object.assign(YTS,{
when:p=>{const d=new Date(p.date+'T'+(p.time||'18:00')+':00Z');return{d,D:d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}),T:d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}).replace(/\s/g,' ')}},
auto:async L=>{YTS.halt='';YTS.runs=[];for(const p of L){const k=p.files[0];if(/^done/.test(YTS.L()[k]||''))continue;try{const a=await YTS.one(p);if(a!=='ok'){YTS.halt=k+' '+a;break}YTS.log(k,'busy schedule');const r=await YTS.finish(p);YTS.runs.push(k+' '+r);if(!/^Your video will be set/.test(r)){YTS.halt=k+' '+r;break}await YTS.sl(4000)}catch(e){YTS.halt=k+' ERR '+e.message;break}}YTS.halt=YTS.halt||'all done'}});'YTS3 ready'
