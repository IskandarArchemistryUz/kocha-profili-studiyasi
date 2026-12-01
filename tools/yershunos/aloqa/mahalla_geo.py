"""OSM mahalla chegaralari (admin_level=10) → GeoJSON, birlik (tuman/shahar) bilan; soddalashtirilgan (~15 m)."""
import sys,osmium,json
from shapely.geometry import shape,mapping
from shapely import wkb
from shapely.strtree import STRtree
F=sys.argv[1]; U=json.load(open(sys.argv[2])); OUT=sys.argv[3]
G=[shape(f['geometry']).buffer(0) for f in U['features']]; P=[f['properties'] for f in U['features']]; T=STRtree(G)
fab=osmium.geom.WKBFactory(); out=[]
class H(osmium.SimpleHandler):
    def area(self,a):
        t=a.tags
        if t.get('boundary')!='administrative' or t.get('admin_level')!='10': return
        try: g=wkb.loads(fab.create_multipolygon(a),hex=True)
        except Exception: return
        c=g.representative_point(); u=None
        for i in T.query(c):
            if G[i].contains(c): u=i; break
        if u is None: return
        g=g.simplify(0.00015,preserve_topology=True)
        if g.is_empty: return
        def rnd(o):
            if isinstance(o,(list,tuple)):
                return [rnd(x) for x in o] if not isinstance(o[0],(int,float)) else [round(o[0],5),round(o[1],5)]
            return o
        m=mapping(g); m={'type':m['type'],'coordinates':rnd(m['coordinates'])}
        out.append({'type':'Feature','properties':{'m':t.get('name:uz') or t.get('name') or '','u':P[u]['n'],'v':P[u]['v'],'id':a.orig_id(),'ga':round(g.area*111.32*110.57*0.766*100,1)},'geometry':m})
H().apply_file(F,locations=True,idx='flex_mem')
out.sort(key=lambda f:(f['properties']['u'],f['properties']['m']))
json.dump({'type':'FeatureCollection','manba':'OpenStreetMap © mualliflari, ODbL — Geofabrik uzbekistan-261129.osm.pbf (admin_level=10)','features':out},open(OUT,'w'),ensure_ascii=False,separators=(',',':'))
import collections; print(len(out), collections.Counter(f['properties']['u'] for f in out).most_common())
