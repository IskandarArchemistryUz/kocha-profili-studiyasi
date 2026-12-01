import sys
import osmium,collections,json
from shapely.geometry import shape, Point
from shapely import wkb
F=sys.argv[1] if len(sys.argv)>1 else 'uzbekistan-latest.osm.pbf'
U=json.load(open('mr/public/yershunos/uzb_birliklar.geojson'))
from shapely.strtree import STRtree
G=[shape(f['geometry']) for f in U['features']]; P=[f['properties'] for f in U['features']]; T=STRtree(G)
def unit(pt):
    for i in T.query(pt):
        if G[i].contains(pt): return i
    return None
fab=osmium.geom.WKBFactory()
res=[]
class H(osmium.SimpleHandler):
    def area(self,a):
        t=a.tags
        isadm=t.get('boundary')=='administrative' and t.get('admin_level') in ('8','9','10')
        ispl=t.get('place') in ('neighbourhood','quarter','suburb','village','hamlet')
        if not(isadm or ispl): return
        try: g=wkb.loads(fab.create_multipolygon(a),hex=True)
        except Exception: return
        c=g.representative_point(); i=unit(c)
        if i is None: return
        res.append(dict(u=P[i]['n'],v=P[i]['v'],k='adm'+t.get('admin_level') if isadm else t.get('place'),n=t.get('name:uz') or t.get('name'),km2=g.area*111*111*0.77))
h=H(); h.apply_file(F,locations=True,idx='flex_mem')
json.dump(res,open('mahalla_osm.json','w'),ensure_ascii=False)
print(len(res)); print(collections.Counter(r['k'] for r in res))
for k in set(r['k'] for r in res):
    rs=[r for r in res if r['k']==k]; print(k,len(set(r['u'] for r in rs)),'birlikda; viloyatlar:',collections.Counter(r['v'] for r in rs).most_common(6))
