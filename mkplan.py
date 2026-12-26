import json,hashlib,os
sha=lambda f:hashlib.sha256(open(f,'rb').read()).hexdigest()
d={x['k']:x for x in json.load(open('fa-desc.json'))}
y={x['files'][0][:-4]:x for x in json.load(open('yt.json')) if x['files'] and x['files'][0].endswith('.mp4')}
D=dict(halving='2026-12-27',scam='2026-12-28',recovery='2026-12-29',odm='2026-12-31',life='2027-01-01',weave='2027-01-02',atlas='2027-01-03',genesis='2027-01-05',size='2027-01-06',d3='2027-01-08',chain='2027-01-09',torch='2027-01-10',words='2027-01-12',winter='2027-01-14',pump='2027-01-17',node='2027-01-19',share='2027-01-21',candle='2027-01-23')
P=[]
for k,dt in D.items():
    f=f'nk/{k}.mp4'
    t,x=(d[k]['title'],d[k]['new']) if k in d else (y[k]['title'],y[k]['text'])
    if '#Shorts' not in x:print(k,'no Shorts tag',repr(x[-60:]))
    P.append({'files':[f],'title':t,'text':x,'date':dt,'time':'18:00','sha':{f:sha(f)} if os.path.exists(f) else {}})
    if k in('halving','winter'):print(t,'|',x)
json.dump(P,open('nk/plan.json','w'),ensure_ascii=False,indent=1)
