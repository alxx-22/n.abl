"""The coast of Britain, and the line: python -I prep_map.py <natural earth subunits.geojson> <map.js>
Coast: Natural Earth 1:10m, public domain. The railway is our own simplified trace of the published route."""
import sys, json, math
d = json.load(open(sys.argv[1])); K = 100; px = lambda lon, lat: (round((lon + 2) * K * math.cos(math.radians(52.3)), 2), round(-(lat - 52.3) * K, 2)); out = {}
def thin(P, e):
    if len(P) < 3: return P
    (x0, y0), (x1, y1) = P[0], P[-1]; L = math.hypot(x1 - x0, y1 - y0) or 1e-9; D = [abs((x1 - x0) * (y0 - y) - (x0 - x) * (y1 - y0)) / L if L > 1e-6 else math.hypot(x - x0, y - y0) for x, y in P]; i = max(range(len(D)), key=D.__getitem__)
    return thin(P[:i + 1], e)[:-1] + thin(P[i:], e) if D[i] > e else [P[0], P[-1]]
for f in d['features']:
    p = f['properties']; n = p.get('SUBUNIT')
    if n in ('England', 'Wales', 'Scotland', 'Northern Ireland', 'Ireland', 'France', 'Isle of Man') or p.get('ADMIN') in ('Ireland', 'France', 'Belgium', 'Netherlands'):
        g = f['geometry']; polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]; R = []
        for q in polys:
            r = q[0]
            if max(a[1] for a in r) < 48 or max(a[0] for a in r) < -11: continue
            if max(a[1] for a in r) - min(a[1] for a in r) < .05: continue
            P = [px(*a[:2]) for a in r]; h = len(P) // 2; R.append(thin(P[:h + 1], .25)[:-1] + thin(P[h:], .25))
        if R: out.setdefault(n or p['ADMIN'], []).extend(R)
LINE = [(-.133, 51.528), (-.243, 51.523), (-.42, 51.575), (-.60, 51.67), (-.74, 51.76), (-.84, 51.83), (-1.0, 51.92), (-1.16, 52.03), (-1.39, 52.24), (-1.56, 52.36), (-1.73, 52.45), (-1.885, 52.481)]
open(sys.argv[2], 'w').write('/* Written by prep_map.py. Coast: Natural Earth, public domain. */\nexport const LAND = %s\nexport const LINE = %s\n' % (json.dumps(out, separators=(',', ':')), json.dumps([px(*a) for a in LINE]))); print({k: sum(map(len, v)) for k, v in out.items()})
