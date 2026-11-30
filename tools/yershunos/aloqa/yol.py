import sys
"""OSM yoʻl tarmogʻi → 197 birlik (Toshkent shahri — 1 tugun) orasidagi qatnov vaqti (daqiqa).
Tezliklar (taxmin, avtomobil, tirbandliksiz): motorway 90, trunk 80, primary 70, secondary 60, tertiary 50, unclassified 40, residential 30,
*_link sinf tezligining 70 %; maxspeed tegi boʻlsa — undan past boʻlsa olinadi. Faqat Oʻzbekiston hududidagi yoʻllar (qoʻshni davlat orqali tranzit yoʻq).
Birlik nuqtasi: birlik ichidagi eng katta aholi punkti (place=city>town>village, population tegi boʻyicha); topilmasa — geometrik markaz."""
import osmium,json,math,numpy as np,collections,time
from shapely.geometry import shape,Point
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra, connected_components
F=sys.argv[1] if len(sys.argv)>1 else 'uzbekistan-latest.osm.pbf'
U=json.load(open('mr/public/yershunos/uzb_birliklar.geojson'))
G=[shape(f['geometry']).buffer(0) for f in U['features']]; P=[f['properties'] for f in U['features']]
UZ=prep(unary_union(G).buffer(0.02)); TR=STRtree(G)
SP={'motorway':90,'trunk':80,'primary':70,'secondary':60,'tertiary':50,'unclassified':40,'residential':30,'road':40}
for k in list(SP): SP[k+'_link']=SP[k]*0.7
t0=time.time()
places=[]
class H(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.ed=[]; s.nid={}; s.xy=[]
    def node(s,n):
        p=n.tags.get('place')
        if p in('city','town','village'):
            try: pop=float(n.tags.get('population','0').replace(' ','').replace(',',''))
            except: pop=0
            places.append((n.location.lon,n.location.lat,{'city':3,'town':2,'village':1}[p],pop,n.tags.get('name:uz') or n.tags.get('name')))
    def way(s,w):
        hw=w.tags.get('highway')
        if hw not in SP: return
        v=SP[hw]; ms=w.tags.get('maxspeed','')
        if ms.isdigit() and 5<int(ms)<v: v=int(ms)
        ow=w.tags.get('oneway') in('yes','1') or hw in('motorway',)
        prev=None
        for nd in w.nodes:
            if not nd.location.valid(): prev=None; continue
            i=s.nid.get(nd.ref)
            if i is None: i=s.nid[nd.ref]=len(s.xy); s.xy.append((nd.location.lon,nd.location.lat))
            if prev is not None:
                a,b=s.xy[prev],s.xy[i]; la=math.radians((a[1]+b[1])/2)
                d=math.hypot((a[0]-b[0])*111.32*math.cos(la),(a[1]-b[1])*110.57)
                s.ed.append((prev,i,d/v*60,ow))
            prev=i
h=H(); h.apply_file(F,locations=True,idx='flex_mem')
xy=np.array(h.xy); print('tugun',len(xy),'qirra',len(h.ed),round(time.time()-t0),'s')
import shapely
inside=shapely.contains_xy(unary_union(G).buffer(0.02),xy[:,0],xy[:,1]); print('UZ ichida',inside.sum())
a=[];b=[];w=[]
for i,j,t,ow in h.ed:
    if not(inside[i] and inside[j]): continue
    a.append(i);b.append(j);w.append(t)
    if not ow: a.append(j);b.append(i);w.append(t)
n=len(xy); M=csr_matrix((np.maximum(w,1e-4),(a,b)),shape=(n,n))
nc,lab=connected_components(M,directed=False); big=np.bincount(lab).argmax(); ok=(lab==big)&inside
print('eng katta tarmoq',ok.sum())
# birlik nuqtalari
from scipy.spatial import cKDTree
idx=np.where(ok)[0]; kd=cKDTree(xy[idx]*[0.77,1])
TK='Toshkent shahri'; nodes=[]
tkg=unary_union([G[i] for i,p in enumerate(P) if p['v']==TK])
groups=[([i],P[i]['n']) for i,p in enumerate(P) if p['v']!=TK]+[([i for i,p in enumerate(P) if p['v']==TK],TK)]
for ids,nm in groups:
    g=unary_union([G[i] for i in ids]); pg=prep(g)
    cand=[p for p in places if pg.contains(Point(p[0],p[1]))]
    if nm==TK: pt=(69.2797,41.3111); src='Toshkent markazi'
    elif cand: c=max(cand,key=lambda p:(p[2],p[3])); pt=(c[0],c[1]); src=c[4]
    else: c=g.representative_point(); pt=(c.x,c.y); src='markaz'
    dd,k=kd.query([pt[0]*0.77,pt[1]]); nodes.append(dict(n=nm,u=[P[i]['n'] for i in ids],pt=pt,src=src,node=int(idx[k]),snap_km=round(dd*111,1)))
S=[x['node'] for x in nodes]
D=np.vstack([dijkstra(M,directed=True,indices=[q])[0][S] for q in S])
# yoʻlga ulanish: snap masofasi 30 km/soat bilan
sn=np.array([x['snap_km'] for x in nodes])/30*60
D=D+sn[:,None]+sn[None,:]; np.fill_diagonal(D,0)
D=(D+D.T)/2
print('cheksiz',np.isinf(D).sum(),'snap>5km',[(x['n'],x['snap_km']) for x in nodes if x['snap_km']>5])
json.dump({'birliklar':nodes,'daqiqa':np.round(D,1).tolist(),'usul':__doc__,'manba':'OpenStreetMap (Geofabrik uzbekistan-261129.osm.pbf), ODbL'},open('vaqt.json','w'),ensure_ascii=False)
i=[x['n'] for x in nodes]
for p,q in [('Toshkent shahri',"Farg'ona shahri"),('Toshkent shahri','Samarqand shahri'),('Samarqand shahri','Buxoro shahri'),('Toshkent shahri','Nukus shahri'),('Baxmal tumani','Jizzax shahri'),('Toshkent shahri','Andijon shahri')]:
    print(p,'→',q, D[i.index(p),i.index(q)].round(), 'daq')
print(round(time.time()-t0),'s')
