# Author: Omid Dabbaghchi Mokri. A pretend Facebook on this machine, to try every path of posts.py without the real one.
import http.server,json,threading,os,shutil,subprocess,time,re,sys,urllib.parse
SRC=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); plan=json.load(open(SRC+'/plan.json'))
F={}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(s,*a):pass
    def out(s,o,c=200):
        b=json.dumps(o).encode();s.send_response(c);s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
    def do_GET(s):
        F['auth'].add(s.headers.get('Authorization')); assert 'SECRET' not in s.path
        u=urllib.parse.urlparse(s.path); q=dict(urllib.parse.parse_qsl(u.query))
        if u.path=='/me': return s.out({'id':'1','name':F.get('name','Entekhab.net')})
        L=F['ahead'] if 'scheduled' in u.path else F['past']
        i=int(q.get('after',0)); page=L[i:i+25]; o={'data':page}
        o['paging']={'cursors':{'after':str(i+25)}}
        if i+25<len(L): o['paging']['next']='x'
        s.out(o)
    def do_POST(s):
        b=s.rfile.read(int(s.headers['Content-Length'])); F['posts']+=1
        g=lambda k: re.search(rb'name="'+k.encode()+rb'"\r\n\r\n(.*?)\r\n--',b,re.S).group(1).decode()
        mode=F.get('mode')
        if mode=='refuse': return s.out({'error':{'code':368,'message':'abusive'}},400)
        if mode=='slow': return s.out({'error':{'code':32,'message':'limit'}},403)
        pic=re.search(rb'image/jpeg\r\n\r\n(.*)\r\n--',b,re.S).group(1)
        assert g('published')=='false' and s.path=='/me/photos'
        F['ahead'].append({'message':g('caption'),'scheduled_publish_time':int(g('scheduled_publish_time'))}); F['bytes'].append((g('caption'),len(pic)))
        if mode=='lost': s.connection.close(); return
        s.out({'id':'5','post_id':'1_5'})
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),H); threading.Thread(target=srv.serve_forever,daemon=True).start()
T='/tmp/fbt'
def fresh(now,**k):
    shutil.rmtree(T,ignore_errors=True); os.makedirs(T+'/cfg'); shutil.copytree(SRC,T+'/dir')
    json.dump({'token':'SECRET'},open(T+'/key','w')); open(T+'/cfg/on','w')
    F.clear(); F.update(ahead=[{'message':p['text']+'\nhttps://entekhab.net/x'} for p in plan if p['n']<=44 and p['at']>now],past=[{'message':p['text']} for p in plan if p['at']<=now],posts=0,auth=set(),bytes=[],**k)
def go(now,cmd='run'):
    # the clock is moved with a tiny wrapper, posts.py itself is unchanged
    code=f"import time,sys,runpy;r=time.time;d={now}-r();time.time=lambda:r()+d;sys.argv=['posts.py','{cmd}'];runpy.run_path('{T}/dir/posts.py',run_name='__main__')"
    e=dict(os.environ,FB_GRAPH=f'http://127.0.0.1:{srv.server_port}',FB_KEY=T+'/key',FB_CFG=T+'/cfg',FB_DIR=T+'/dir',FB_GAP='0')
    r=subprocess.run([sys.executable,'-c',code],env=e,capture_output=True,text=True); return (r.stdout+r.stderr).strip()
st=lambda: json.load(open(T+'/cfg/state.json')) if os.path.exists(T+'/cfg/state.json') else {}
on=lambda: os.path.exists(T+'/cfg/on')
N0=1798106400 # Dec 24 10:00 UTC
def ck(n,c,x=''): print('PASS' if c else 'FAIL',n,x if not c else ''); 
fresh(N0); print(go(N0,'check')); ck('check sends nothing',F['posts']==0)
o=go(N0); ck('two in a run, the nearest first',list(st()['sent'])==['45','46'],o+str(st())); 
import hashlib; ck('text and picture whole',F['bytes'][0][0]==plan[44]['text'] and F['bytes'][0][1]==os.path.getsize(SRC+'/pictures/'+plan[44]['img']))
t=N0
for i in range(24*31): t+=3600; F['past']+= [x for x in F['ahead'] if x.get('scheduled_publish_time',9e9)<=t]; F['ahead']=[x for x in F['ahead'] if x.get('scheduled_publish_time',9e9)>t]; (i<30 or i%6==0) and go(t)
n=[k for k in st()['sent']]; ck('all 56 once, none twice',len(n)==56 and F['posts']==56 and on(),f"{len(n)} {F['posts']} {st().get('note')}")
fresh(N0); os.remove(T+'/cfg/on'); go(N0); ck('off: no call at all',F['posts']==0 and not F['auth'])
fresh(N0,mode='refuse'); go(N0); ck('refusal: one try, off',F['posts']==1 and not on() and '45' not in st()['sent'],str(st())); print('  ',go(N0,'status').splitlines()[1])
fresh(N0,mode='slow'); go(N0); ck('limit: waits, stays on',F['posts']==1 and on() and not st()['sent'])
fresh(N0,mode='lost'); go(N0); a=F['posts']; F['mode']=None; go(N0+3600); ck('lost answer: not twice',a==1 and sum(x[0]==plan[44]['text'] for x in F['bytes'])==1 and on(),str(st()))
fresh(N0); go(N0); F['ahead']=[x for x in F['ahead'] if 'scheduled_publish_time' not in x]; b=F['posts']; go(N0+3600); ck('sent but gone: stops',F['posts']==b and not on(),str(st().get('note')))
fresh(N0); F['ahead']=[]; go(N0); ck('cannot see the hand made ones: stops',F['posts']==0 and not on())
fresh(N0,name='Other'); go(N0); ck('other Page: stops',F['posts']==0 and not on())
fresh(N0); F['ahead']+=[{'message':plan[44]['text']},{'message':plan[46]['text']}]; go(N0); ck('skips what the suite got meanwhile',list(st()['sent'])==['46','48'],str(st()))
fresh(N0); open(T+'/dir/pictures/'+plan[50]['img'],'ab').write(b'x'); go(N0); ck('broken picture: stops',F['posts']==0 and not on())
fresh(N0); os.remove(T+'/key'); print('  ',go(N0,'check')); go(N0); ck('no key: stops',not on() and 'key' in st()['note'])
fresh(N0); go(N0); go(N0+60); go(N0+120);[go(N0+180+i*60) for i in range(8)]; ck('not more than 12 a day',len(st()['sent'])==12,len(st()['sent']))
ck('key only in the header',F['auth']=={'Bearer SECRET'}); ck('key in no file or output','SECRET' not in open(T+'/cfg/state.json').read())
ck('rights',oct(os.stat(T+'/cfg/state.json').st_mode)[-3:]=='600')
