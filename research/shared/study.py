"""Campagne exploratoire hors navigateur. Entraînement strictement antérieur."""
from pathlib import Path
import os,json,hashlib
for key in ('OPENBLAS_NUM_THREADS','MKL_NUM_THREADS','OMP_NUM_THREADS'): os.environ[key]='1'
import numpy as np
from scipy.stats import hypergeom,binom,norm
from scipy.spatial.distance import jensenshannon
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier,IsolationForest
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import mutual_info_score
from sklearn.decomposition import PCA
from sklearn.cluster import KMeans
from sklearn.gaussian_process import GaussianProcessRegressor
from sklearn.gaussian_process.kernels import RBF
from sklearn.preprocessing import StandardScaler

ROOT=Path(__file__).resolve().parents[2]

def write(file,data):
    file.parent.mkdir(parents=True,exist_ok=True)
    file.write_text(json.dumps(data,ensure_ascii=False,indent=2,allow_nan=False)+'\n',encoding='utf8')

def diagnostic(X,k,rng,reps=499):
    # Chaque réplique tire k boules sans remise et respecte les dépendances intra-tirage.
    n,m=X.shape
    expected=k/m
    counts=X.sum(0)
    stat=lambda c:((c-n*expected)**2/(n*expected)).sum(-1)
    observed=stat(counts)
    null=[];mx=[]
    for _ in range(reps):
        draw=np.argpartition(rng.random((n,m)),k-1,axis=1)[:,:k]
        hist=np.bincount(draw.ravel(),minlength=m)
        null.append(stat(hist));mx.append(hist.max())
    # Recherche de rupture avec maximum sur toutes les dates candidates, recalibré par permutation.
    cuts=np.arange(n//4,3*n//4,max(1,n//40))
    def rupture(Z):
        c=Z.cumsum(0)[cuts-1];d=counts-c
        return jensenshannon(c,d,axis=1,base=2)
    js=rupture(X)
    pchange=(1+sum(rupture(rng.permutation(X)).max()>=js.max() for _ in range(reps)))/(reps+1)
    pairs=X.T@X
    i,j=np.triu_indices(m,1)
    phi=np.corrcoef(X.T)[i,j]
    idx=np.nanargmax(abs(phi));a,b=int(i[idx]),int(j[idx])
    p=counts/counts.sum()
    return dict(count=n,monteCarlo=reps,pearson=float(observed),uniformP=float((1+sum(null>=observed))/(reps+1)),
        peakCount=int(max(counts)),maxTP=float((1+sum(mx>=max(counts)))/(reps+1)),entropyBits=float(-(p*np.log2(p)).sum()),
        strongestAbsPhi=dict(x=a+1,y=b+1,phi=float(phi[idx]),mutualInformationNats=float(mutual_info_score(X[:,a],X[:,b])),
            conditionBwhenA=float(pairs[a,b]/counts[a]),nullBwhenA=(k-1)/(m-1)),
        changeIndex=int(cuts[js.argmax()]),permutedChangeP=float(pchange),
        posteriorMeans=((counts+10*expected)/(n+10)).tolist(),
        marginalPBonferroni=float(min(1,m*binom.sf(max(counts)-1,n,expected))),
        theoreticalMatches=hypergeom.pmf(np.arange(k+1),m,k,k).tolist())

def lagged(X):
    n,m=X.shape
    cs=np.vstack([np.zeros(m),X.cumsum(0)])
    elapsed=np.zeros(m);rows=[]
    for i,x in enumerate(X):
        cols=[(cs[i]-cs[max(0,i-h)])/max(1,min(i,h)) for h in (8,32,104)]
        rows.append(np.column_stack(cols+[np.log1p(elapsed)]))
        elapsed=np.where(x,0,elapsed+1)
    return np.stack(rows)

def optimize(Z,X,seed):
    # Validation interne des poids sur la seule période d’apprentissage.
    rng=np.random.default_rng(seed)
    score=lambda w:float(np.mean(np.take_along_axis(X,np.argsort(Z@w,axis=1)[:,-5:],axis=1).sum(1)))
    pop=rng.normal(size=(12,Z.shape[2]))
    values=[]
    for _ in range(4):
        scores=np.array([score(w) for w in pop]); elite=pop[scores.argsort()[-4:]]
        values.append(float(scores.max()))
        pop=np.vstack([elite,elite[rng.integers(0,4,8)]*.5+elite[rng.integers(0,4,8)]*.5+rng.normal(0,.15,(8,Z.shape[2]))])
    candidates=rng.normal(size=(180,Z.shape[2]));selected=list(range(6))
    for _ in range(6):
        y=[score(w) for w in candidates[selected]]
        gp=GaussianProcessRegressor(kernel=RBF(1.0),alpha=.001,optimizer=None,normalize_y=True).fit(candidates[selected],y)
        mu,sd=gp.predict(candidates,return_std=True)
        s=mu+1.6*sd;s[selected]=-np.inf;selected.append(int(s.argmax()))
    trials=np.vstack([candidates[selected],elite])
    return trials[np.argmax([score(w) for w in trials])],values

def run(game,n,seed):
    rows=json.loads((ROOT/'data'/game/'principal.json').read_text(encoding='utf8'))
    rows=[d for d in rows if d['rules']==rows[-1]['rules']]
    assert len(rows)>600 and all(a['date']<b['date'] for a,b in zip(rows,rows[1:]))
    rng=np.random.default_rng(seed)
    def matrix(field,size):
        A=np.zeros((len(rows),size),int)
        for i,d in enumerate(rows): A[i,np.array(d[field])-1]=1
        return A
    X=matrix('nums',n)
    extras=matrix('extra',10 if game=='loto' else 12)
    Z=lagged(X)
    # Trois blocs de validation externes, jamais qualifiés de test final indépendant.
    log=[];hits={name:[] for name in ['uniforme','logistique','foret','gradient','ensemble','optimisation']}
    for start in range(len(rows)-120,len(rows),40):
        inside=start-80
        scaler=StandardScaler().fit(Z[104:inside].reshape(-1,4))
        feature=lambda a,b:scaler.transform(Z[a:b].reshape(-1,4))
        params=[(.05,3,5),(1,5,9)]
        def fit(a,conf):
            C,depth,leaves=conf
            models=[LogisticRegression(alpha=1/C,max_iter=150),RandomForestClassifier(max_depth=depth,n_estimators=28,min_samples_leaf=30,random_state=seed,n_jobs=1),HistGradientBoostingClassifier(max_leaf_nodes=leaves,max_iter=24,early_stopping=False,random_state=seed)]
            return [m.fit(feature(104,a),X[104:a].ravel()) for m in models]
        def predictions(mod,a,b):return np.stack([m.predict_proba(feature(a,b))[:,1].reshape(b-a,n) for m in mod])
        losses=np.stack([((predictions(fit(inside,p),inside,start)-X[inside:start])**2).mean((1,2)) for p in params])
        opt=losses.argmin(axis=0)
        chosen=(params[opt[0]][0],params[opt[1]][1],params[opt[2]][2])
        weights,trace=optimize(feature(inside,start).reshape(-1,n,4),X[inside:start],seed+start)
        end=start+40; pred=predictions(fit(start,chosen),start,end)
        scores=[rng.random((40,n)),*pred,pred.mean(0),feature(start,end).reshape(-1,n,4)@weights]
        for name,P in zip(hits,scores):
            winners=np.argsort(P,axis=1)[:,-5:]
            hits[name].extend(np.take_along_axis(X[start:end],winners,axis=1).sum(1).tolist())
        log.append(dict(trainEnd=rows[inside-1]['date'],innerStart=rows[inside]['date'],validationFrom=rows[start]['date'],validationTo=rows[end-1]['date'],config=[float(x) for x in chosen],weights=weights.tolist(),geneticTrace=trace))
    # Les intervalles bootstrap sont descriptifs, par blocs de dix tirages consécutifs.
    metrics={}
    for key,v in hits.items():
        a=np.array(v)
        draws=a.reshape(12,10).mean(1)
        ci=np.quantile(rng.choice(draws,(2000,12)).mean(1),[.025,.975])
        metrics[key]=dict(mean=float(a.mean()),ci95=ci.tolist(),atLeastTwo=int((a>=2).sum()),spread=float(a.std()))
    frontier=[k for k,v in metrics.items() if not any(w['mean']>=v['mean'] and w['spread']<=v['spread'] and (w['mean']>v['mean'] or w['spread']<v['spread']) for w in metrics.values())]
    train=X[:-120];pca=PCA(n_components=6,random_state=seed).fit(train)
    embedding=pca.transform(train)
    labels=KMeans(n_clusters=4,n_init=10,random_state=seed).fit_predict(embedding)
    detector=IsolationForest(n_estimators=60,random_state=seed).fit(train)
    flagged=detector.score_samples(X[-120:]).argsort()[:3]
    diagnostics=diagnostic(X,5,rng)
    diagnostics['changeDate']=rows[diagnostics['changeIndex']]['date']
    result=dict(game=game,seed=seed,fromDate=rows[0]['date'],toDate=rows[-1]['date'],main=diagnostics,extra=diagnostic(extras,extras[0].sum().item(),rng),
        blocks=log,metrics=metrics,paretoMeanSpread=frontier,clusterSizes=np.bincount(labels).tolist(),
        pcaVariance=float(pca.explained_variance_ratio_.sum()),unusualDates=[rows[-120+int(i)]['date'] for i in flagged],
        interpretation='Exploration des cinq numéros uniquement. Aucun signal confirmé. Les étiquettes de cluster ou d’anomalie ne constituent pas une preuve de biais physique.')
    write(ROOT/'research'/game/'diagnostics.json',result)
    print(game,diagnostics['uniformP'],diagnostics['permutedChangeP'],{k:round(v['mean'],3) for k,v in metrics.items()},flush=True)
if __name__=='__main__':
    run('euromillions',50,5012)
    run('loto',49,4910)
