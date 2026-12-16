# Turn parsed grids of the guide-index tabs into a flat list of guide links.
import os
import json, re, sys
DATE = re.compile(r'^\d{4}[.\-]\d{1,2}[.\-]\d{1,2}')
TABS = {'1064585601':'뉴비·퀘스트·팁·스토리','1483385200':'콘텐츠','212730884':'모딩·파밍·연구','668839498':'워프레임 모딩','2070403418':'동반자 모딩'}
HEADS = {'작성글 제목','작성일자','제목'}
out=[]
for gid,tab in TABS.items():
    g=json.load(open(os.environ.get('SHEET_DIR','sheet')+f'/g_{gid}.json'))
    at={(x['r'],x['c']):x for x in g}
    for x in g:
        if not x['u'] or not x['u'][0].startswith('http'): continue
        r,c=x['r'],x['c']
        d=at.get((r,c+1)); date=d['t'][:10].replace('-','.') if d and DATE.match(d['t']) else ''
        sub=cat=None; header_row=None
        for rr in range(r-1,-1,-1):
            y=at.get((rr,c))
            if not y or y['u'] or DATE.match(y['t']): continue
            if y['t'] in HEADS:
                header_row=rr
                if y['t']=='제목':
                    z=at.get((rr,c-1)); cat=z['t'] if z else None
                break
            if sub is None: sub=y['t']
        if header_row is not None and cat is None:
            for rr in range(header_row-1,-1,-1):
                y=at.get((rr,c))
                if y and not y['u'] and y['t'] not in HEADS: cat=y['t']; break
        if not cat and tab=='워프레임 모딩':
            for rr in range(r-1,-1,-1):
                y=at.get((rr,c))
                if y and not y['u'] and y['t'].strip() and y['t'].strip() not in ('주요 패치','공식 위키'):
                    cat=y['t']; sub=('공식 위키' if '공식 위키' in x['t'] else '주요 패치' if '패치' in x['t'] else sub); break
        if not cat:
            hdr=[y for y in g if y['r']<=3 and not y['u'] and y['c']<=c<y['c']+max(y['cs'],3) and y['c']>0]
            if hdr: cat=max(hdr,key=lambda y:(y['r'],y['c']))['t']
        if tab=='워프레임 모딩' and cat=='워프레임': cat='기타 모딩'
        if tab=='뉴비·퀘스트·팁·스토리' and r>=58: cat='📖 세계관 및 스토리 (스포일러 주의)'
        out.append({'tab':tab,'cat':(cat or '').strip(),'sub':(sub or '').strip(),'title':re.sub(r'\s+',' ',x['t']).strip(),'date':date,'url':x['u'][0]})
json.dump(out,open(sys.argv[1],'w'),ensure_ascii=False,indent=0)
import collections
print(len(out)); 
for k,v in collections.Counter((o['tab'],o['cat']) for o in out).most_common(200): print(k,v)
