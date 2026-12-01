import sys
import json,collections,numpy as np,sys
V=json.load(open('tools/yershunos/aloqa/vaqt.json')); B=V['birliklar']; D=np.array(V['daqiqa'])
U=json.load(open('mr/public/yershunos/uzb_birliklar.geojson'))
pop={f['properties']['n']:f['properties']['r26'] for f in U['features']}
N=[dict(n=b['n'],P=sum(pop[u] for u in b['u']),sh='shahri' in b['n'] or b['n']=='Toshkent shahri',i=k) for k,b in enumerate(B)]
T1,T2,T3,TT=[float(x) for x in ((35,90,120,100))]
C=[a for a in N if a['sh']]
F=lambda a,b:a['P']*b['P']/max(D[a['i'],b['i']],10)**2
d=lambda a,b:D[a['i'],b['i']]
for a in N:
    if a['sh']: cand=[b for b in C if b is not a and b['P']>a['P'] and (d(a,b)<=T1 or (d(a,b)<=T2 and b['P']>=2*a['P']) or (d(a,b)<=T3 and b['P']>=10*a['P']))]
    else:
        cand=[b for b in C if d(a,b)<=TT] or [min(C,key=lambda b:d(a,b))]
    a['t']=max(cand,key=lambda b:F(a,b)) if cand else None
def head(a):
    while a['t']: a=a['t']
    return a
S=collections.defaultdict(list)
for a in N: S[head(a)['n']].append(a)
for h,m in sorted(S.items(),key=lambda x:-sum(a['P'] for a in x[1])):
    print(f"{h:30s} {len(m):3d} {sum(a['P'] for a in m)/1e6:5.2f}M ", ', '.join(a['n'].replace(' tumani','').replace(' shahri',' sh.') for a in m if a['n']!=h)[:200])
