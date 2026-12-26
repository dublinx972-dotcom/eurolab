"""Import FDJ reproductible. Les ZIP ne sont jamais extraits ni exécutés."""
import argparse, csv, hashlib, io, json, os, re, subprocess, zipfile
from pathlib import Path
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from collections import Counter

ROOT=Path(__file__).resolve().parents[1]
PAGES={'euromillions':'euromillions-my-million','loto':'loto'}
RAW=ROOT/'data/raw'
WEB=ROOT/'apps/mobile/public/db'

def save(path,obj):
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_suffix('.tmp')
    tmp.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
    os.replace(tmp,path)

def fetch(url):
    return subprocess.check_output(['curl','-fsS','--proto','=https','--max-time','55','--max-filesize','12000000','--retry','3',url])

def parse_date(s):
    for fmt in ('%d/%m/%Y','%d/%m/%y','%Y%m%d'):
        try: return datetime.strptime(s.strip(),fmt).date()
        except ValueError: pass
    raise ValueError(f'Date invalide {s}')

def balls(seq,n,size):
    a=sorted(map(int,seq))
    if len(set(a))!=size or len(a)!=size or min(a)<1 or max(a)>n: raise ValueError(a)
    return a

def prize(row,key):
    s=row.get(key,'').strip().replace(',','.').replace(' ','').replace('\xa0','')
    if not s: return None
    d=Decimal(s)
    if not d.is_finite() or d<0: raise ValueError(s)
    return float(d)

def parse(row,game,filename):
    eu=game=='euromillions'
    old='boule_6' in row
    dt=parse_date(row['date_de_tirage'])
    date=dt.isoformat()
    if dt>datetime.now(timezone.utc).date() or date<('2004-02-13' if eu else '1976-05-19'): raise ValueError(date)
    if not eu and old!=(date<'2008-10-06'): raise ValueError('Règles incompatibles '+date)
    variant='principal'
    if 'super' in filename or filename=='sloto.csv': variant='super'
    if 'grand' in filename or 'noel' in filename: variant='grand'
    if old: variant+='-ancien'
    nums=balls([row[f'boule_{i+1}'] for i in range(6 if old else 5)],50 if eu else 49,6 if old else 5)
    limit=(9 if date<'2011-05-10' else 11 if date<'2016-09-27' else 12) if eu else (49 if old else 10)
    extra=balls([row['etoile_1'],row['etoile_2']] if eu else [row['boule_complementaire' if old else 'numero_chance']],limit,2 if eu else 1)
    if old and extra[0] in nums: raise ValueError('Complémentaire dupliqué')
    gains=[]; winners=[]; france=[]
    for j in range(1,14):
        key='rapport_du_rang'+str(j)
        suffix='_euro_millions' if key+'_euro_millions' in row else ''
        if key+suffix not in row: break
        gains.append(prize(row,key+suffix))
        name='nombre_de_gagnant_au_rang'+str(j)+suffix
        winners.append(prize(row,name+('_en_europe' if eu else '')))
        if eu: france.append(prize(row,name+'_en_france'))
    record=dict(date=date,nums=nums,extra=extra,gains=gains,winners=winners,variant=variant,source=filename,
                ref=row['annee_numero_de_tirage'].strip(),rules=('EM'+str(limit)) if eu else ('L6' if old else 'L5-6' if len(gains)==6 else 'L5-9'))
    if eu: record['france']=france
    if old: record.update(order=row.get('1er_ou_2eme_tirage','1'),currency=row.get('devise',''))
    if row.get('boule_1_second_tirage','').strip():
        record['second']=dict(nums=balls([row[f'boule_{i+1}_second_tirage'] for i in range(5)],49,5),
                              gains=[prize(row,f'rapport_du_rang{i}_second_tirage') for i in range(1,5)],
                              winners=[prize(row,f'nombre_de_gagnant_au_rang_{i}_second_tirage') for i in range(1,5)])
    return record

def load_zip(data,game):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        files=[x for x in z.infolist() if x.filename.endswith('.csv') and not x.filename.startswith('__')]
        if len(files)!=1 or files[0].file_size>15_000_000: raise ValueError('Format ZIP inattendu')
        name=files[0].filename.lower()
        if not re.fullmatch(r'[a-z0-9_]+\.csv',name) or ('euromillions' in name)!=(game=='euromillions') or (game=='loto' and 'loto' not in name): raise ValueError(name)
        raw=z.read(files[0])
        try: content=raw.decode('utf-8-sig')
        except UnicodeDecodeError: content=raw.decode('latin1')
        reader=csv.DictReader(io.StringIO(content),delimiter=';')
        results=[]
        for i,row in enumerate(reader,2):
            if not any(row.values()): continue
            try: results.append(parse({k.lower().strip():v or '' for k,v in row.items() if k},game,name))
            except Exception as exc: raise ValueError(f'{name} ligne {i} {exc}') from exc
        if not results: raise ValueError('Archive vide')
        return results

def key(r):
    return r['variant'],r['date'],r.get('order','')

def import_game(game,fixture=None,offline=False):
    base=ROOT/'data'/game
    meta=base/'sources.json'
    page='https://www.fdj.fr/jeux-de-tirage/'+PAGES[game]+'/historique'
    last=json.loads(meta.read_text('utf8')) if meta.exists() else []
    prev={s['url']:s for s in last}
    if offline: urls=list(prev)
    else:
        html=(fixture/('euro.html' if game=='euromillions' else 'loto.html')).read_bytes() if fixture else fetch(page)
        urls=list(dict.fromkeys(re.findall(r'href="(https://www\.sto\.api\.fdj\.fr/anonymous/service-draw-info/v3/documentations/[a-z0-9-]+)"',html.decode('utf8'))))
    if len(urls)<(6 if game=='euromillions' else 11): raise ValueError(f'{game} catalogue incomplet')
    rows={}; sources=[]; anomalies=[]
    for url in urls:
        stamp=datetime.now(timezone.utc).isoformat()
        if offline:
            data=(RAW/(prev[url]['sha256']+'.zip')).read_bytes()
        elif fixture:
            f=fixture/(url[-3:]+'.zip'); data=f.read_bytes(); stamp=datetime.fromtimestamp(f.stat().st_mtime,timezone.utc).isoformat()
        else: data=fetch(url)
        digest=hashlib.sha256(data).hexdigest()
        if offline and prev[url]['sha256']!=digest: raise ValueError('Empreinte invalide')
        RAW.mkdir(exist_ok=True,parents=True)
        dest=RAW/(digest+'.zip')
        if not dest.exists(): dest.write_bytes(data)
        parsed=load_zip(data,game)
        src=dict(url=url,sha256=digest,retrieved=stamp,file=parsed[0]['source'],count=len(parsed))
        if prev.get(url,{}).get('sha256')==digest: src=prev[url]
        sources.append(src)
        for rec in parsed:
            k=key(rec)
            if k in rows: raise ValueError(f'Doublon {k}')
            rows[k]=rec
    for target in ['principal','autres']:
        out=base/(target+'.json')
        if out.exists():
            for old in json.loads(out.read_text('utf8')):
                if rows.get(key(old))!=old: anomalies.append(key(old))
    if anomalies:
        save(base/'conflits.json',anomalies)
        raise ValueError('Données modifiées ou supprimées, vérifier '+str(anomalies[:4]))
    allrows=sorted(rows.values(),key=lambda x:x['date'])
    main=[r for r in allrows if r['variant']=='principal']
    others=[r for r in allrows if r['variant']!='principal']
    actual={r['date'] for r in main}
    cursor=parse_date(main[0]['date'].replace('-',''))
    missing=[]; unusual=[]
    while cursor.isoformat()<=main[-1]['date']:
        iso=cursor.isoformat()
        days=(0,2,5) if game=='loto' else (4,) if iso<'2011-05-10' else (1,4)
        if cursor.weekday() in days and iso not in actual: missing.append(iso)
        if cursor.weekday() not in days and iso in actual: unusual.append(iso)
        cursor+=timedelta(days=1)
    audit=dict(game=game,source=page,first=main[0]['date'],last=main[-1]['date'],count=len(main),variants=Counter(r['variant'] for r in allrows),seconds=sum('second' in r for r in main),missing=missing,unusual=unusual,sources=sources)
    for name,obj in [('principal',main),('autres',others),('sources',sources),('audit',audit)]: save(base/(name+'.json'),obj)
    save(WEB/(game+'.json'),dict(rows=main,audit=audit))
    print(game,main[0]['date'],main[-1]['date'],audit['variants'],'seconds',audit['seconds'],'gaps',len(missing),'hors calendrier',len(unusual),Counter(len(r['gains']) for r in main))

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--game',choices=list(PAGES))
    ap.add_argument('--fixture',type=Path)
    ap.add_argument('--offline',action='store_true')
    args=ap.parse_args()
    for g in ([args.game] if args.game else PAGES): import_game(g,args.fixture,args.offline)
