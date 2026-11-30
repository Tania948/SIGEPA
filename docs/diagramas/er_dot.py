import re,subprocess
src=open('er.mmd').read()
ents={}
for m in re.finditer(r'(\w+) \{\n(.*?)\n    \}',src,re.S):
    rows=[]
    for line in m.group(2).splitlines():
        m2=re.match(r'\s*(\S+)\s+(\S+)(?:\s+((?:PK|FK|UK)(?:\s*,\s*(?:PK|FK|UK))*))?(?:\s+"([^"]*)")?',line)
        if not m2: continue
        typ,name,key,note=m2.group(1),m2.group(2),(m2.group(3) or '').replace(' ',''),m2.group(4) or ''
        rows.append((typ,name,key,note))
    ents[m.group(1)]=rows
rels=re.findall(r'^\s+(\w+) (\S\S)--(\S\S) (\w+) : "([^"]+)"',src,re.M)
NEW={'RECOLECTOR','INVESTIGADOR','REGISTRO_TEMPORADA','ALERTA_INGREDIENTE','REGISTRO_ASISTIDO','UBICACION_RESTRINGIDA'}
def esc(s): return s.replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')
out=['digraph ER {','graph [rankdir=TB, splines=spline, nodesep=0.35, ranksep=0.7, fontname="Arial", bgcolor="white", pad=0.2];',
 'node [shape=plain, fontname="Arial", fontsize=11];','edge [color="#7a3b1d", fontname="Arial", fontsize=9, fontcolor="#5a3a28", arrowsize=0.8, penwidth=1.1];']
for e,rows in ents.items():
    head='#e9d3b8' if e in NEW else '#f3e6d4'
    border='#7a3b1d'
    t=f'<<table border="1" cellborder="1" cellspacing="0" cellpadding="3" color="{border}">'
    t+=f'<tr><td colspan="4" bgcolor="{head}"><b>{esc(e)}</b></td></tr>'
    for i,(typ,name,key,note) in enumerate(rows):
        bg='#ffffff' if i%2==0 else '#faf6ef'
        t+=f'<tr><td align="left" bgcolor="{bg}">{esc(typ)}</td><td align="left" bgcolor="{bg}">{esc(name)}</td><td bgcolor="{bg}">{esc(key)}</td><td align="left" bgcolor="{bg}">{esc(note)}</td></tr>'
    t+='</table>>'
    out.append(f'{e} [label={t}];')
mk={'||':'teetee','|o':'teeodot','o|':'teeodot','o{':'crowodot','}o':'crowodot','|{':'crowtee','}|':'crowtee'}
for a,l,r,b,lab in rels:
    out.append(f'{a} -> {b} [dir=both, arrowtail={mk[l]}, arrowhead={mk[r]}, label=" {esc(lab)} "];')
out.append('}')
open('er.dot','w').write('\n'.join(out))
