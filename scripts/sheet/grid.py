# Parse a Google Sheets htmlview/sheet page into a grid of cells {text, url}.
import sys, json, re, html, urllib.parse
from html.parser import HTMLParser

class P(HTMLParser):
    def __init__(self):
        super().__init__(); self.rows=[]; self.in_tbody=False; self.cell=None; self.row=None; self.skip=0
    def handle_starttag(self, tag, a):
        a=dict(a)
        if tag=='tbody': self.in_tbody=True
        if not self.in_tbody: return
        if tag=='tr': self.row=[]
        elif tag=='th' and self.row is not None: self.skip+=1
        elif tag=='td' and self.row is not None:
            self.cell={'text':'','urls':[],'colspan':int(a.get('colspan',1)),'rowspan':int(a.get('rowspan',1))}
        elif tag=='a' and self.cell is not None:
            h=a.get('href','')
            if 'google.com/url?' in h:
                h=urllib.parse.parse_qs(urllib.parse.urlparse(h).query).get('q',[h])[0]
            self.cell['urls'].append(h)
        elif tag=='br' and self.cell is not None: self.cell['text']+='\n'
    def handle_endtag(self, tag):
        if tag=='th' and self.skip: self.skip-=1
        elif tag=='td' and self.cell is not None: self.row.append(self.cell); self.cell=None
        elif tag=='tr' and self.row is not None: self.rows.append(self.row); self.row=None
    def handle_data(self, d):
        if self.cell is not None and not self.skip: self.cell['text']+=d

p=P(); p.feed(open(sys.argv[1],encoding='utf-8').read())
# expand spans into grid
grid={}; 
for r,row in enumerate(p.rows):
    c=0
    for cell in row:
        while (r,c) in grid: c+=1
        for dr in range(cell['rowspan']):
            for dc in range(cell['colspan']):
                grid[(r+dr,c+dc)] = cell if (dr==0 and dc==0) else {'ref':[r,c]}
        c+=cell['colspan']
out=[]
for (r,c),cell in sorted(grid.items()):
    if 'ref' in cell: continue
    t=cell['text'].strip()
    if t or cell['urls']: out.append({'r':r,'c':c,'t':t,'u':cell['urls'],'cs':cell['colspan']})
json.dump(out, open(sys.argv[2],'w'), ensure_ascii=False)
print(sys.argv[1], len(out), sum(1 for x in out if x['u']))
