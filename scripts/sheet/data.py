# Build structured data tables (material weapons, warframe part sources, prime status) from parsed grids.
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

# 2) prime status
# 참고: src/data/tables.json 의 primes 는 2026-12-21에 공식 드랍 테이블(drops.warframestat.us)과 공식 위키로 직접 고쳤다.
# 이 결과로 덮어쓰면 '프라임 레전드' 분류와 checked 날짜가 사라진다.
g,at=load('1086698078')
CATS=[(1,8,'워프레임'),(9,16,'주무기'),(17,23,'보조 무기'),(24,29,'근접 무기'),(30,31,'아크건/아크윙'),(32,40,'센티넬/기타')]
labels=sorted({x['r'] for x in g if x['c']==1 and x['t'] in ('영구 미단종','단종 예정순','리서전스 (복각)','바로 키티어 전용 성유물')})
groups=[]
for i,r0 in enumerate(labels):
    r1=labels[i+1] if i+1<len(labels) else r0+8
    for c0,c1,cat in CATS:
        status=clean(at[(r0,c0)]['t']) if (r0,c0) in at else ''
        items=[]
        for r in range(r0+1,r1):
            for c in range(c0,c1+1):
                x=at.get((r,c))
                if x and x['t'].strip().endswith('프라임') and not x['u']: items.append(clean(x['t']))
        groups.append({'status':status,'category':cat,'items':items})
nxt=next((clean(at[(r,3)]['t']) for (r,c),x in at.items() if c==1 and '다음 프라임 리서전스' in x['t'] and (r,3) in at),None)
json.dump({'materials':materials,'frames':frames,'primes':{'nextResurgence':nxt,'groups':groups}},open(sys.argv[1],'w'),ensure_ascii=False,indent=1)
print(len(materials),len(frames),[ (x['status'],x['category'],len(x['items'])) for x in groups])
print(frames[:3]); print(materials[:3])
