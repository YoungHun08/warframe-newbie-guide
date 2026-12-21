# Build structured data tables (material weapons, warframe part sources) from parsed grids.
import os
import json, sys
def load(gid): 
    g=json.load(open(os.environ.get('SHEET_DIR','sheet')+f'/g_{gid}.json')); return g,{(x['r'],x['c']):x for x in g}
clean=lambda s:' '.join(s.replace('\n',' ').split())

# 1) material weapons + warframe sources
g,at=load('1568730474')
mats={}; last=None
for r in range(9,max(x['r'] for x in g)+1):
    m=at.get((r,1)); 
    res=[clean(at[(r,c)]['t']) for c in (3,5,7) if (r,c) in at and at[(r,c)]['t'].strip()]
    if m and m['t'].strip(): last=clean(m['t'])
    if not res or not last: continue
    lst=mats.setdefault(last,[])
    for x in res:
        if x not in lst: lst.append(x)
materials=[{'material':k,'usedFor':v} for k,v in mats.items()]
frames=[]
for r in range(9,max(x['r'] for x in g)+1):
    n=at.get((r,10))
    if not n or not n['t'].strip(): continue
    parts=[None]*4
    for c in range(14,18):
        x=at.get((r,c))
        if x and x['t'].strip():
            for k in range(x['cs']):
                if c-14+k<4: parts[c-14+k]=clean(x['t'])
    # fill gaps (merged cells) with previous value
    for i in range(1,4):
        if parts[i] is None: parts[i]=parts[i-1]
    frames.append({'name':clean(n['t']),'blueprint':parts[0],'neuroptics':parts[1],'chassis':parts[2],'systems':parts[3]})

# 2) prime status: 시트가 아니라 공식 드랍 테이블과 공식 위키를 보고 직접 고치는 표라서, 지금 있는 내용을 그대로 둔다.
out=sys.argv[1]
primes=json.load(open(out,encoding='utf-8'))['primes']
if not primes.get('checked'): sys.exit(out+' 의 primes.checked 가 없어요. git checkout 으로 되돌린 뒤 다시 실행해 주세요.')
if not materials or not frames: sys.exit('시트에서 표를 읽지 못했어요. '+out+' 은 바꾸지 않았어요.')
json.dump({'materials':materials,'frames':frames,'primes':primes},open(out,'w',encoding='utf-8'),ensure_ascii=False,indent=1)
print(len(materials),len(frames),'primes 유지:',primes['checked'])
