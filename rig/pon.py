import json,glob,shutil,os,re
A='/tmp/luna/src/assets/libre/anim/'; m=json.load(open(A+'hojas.json')); viejas=[]
for j in sorted(glob.glob('/tmp/rig/sal/lr_*.json')):
    q=os.path.basename(j)[:-5]; d=json.load(open(j))
    if q in m and 'fps' not in next(iter(m[q].values())):
        for a in m[q]:
            if a not in d:
                for f in glob.glob(f'{A}{q}_{a}.webp*'): os.remove(f)
        m[q]={}
    m.setdefault(q,{})
    for a,x in d.items():
        m[q][a]={k:(int(v) if k in('n','c','w','h','golpe','fps') else v) for k,v in x.items()}; shutil.copy(f'/tmp/rig/sal/{q}_{a}.webp',A)
json.dump(m,open(A+'hojas.json','w'),indent=0); t=0
for q in m.values():
    for x in q.values(): t+=x['w']*x['c']*x['h']*-(-x['n']//x['c'])*4
print('memoria hojas MB',round(t/1e6))
