import time, threading, uuid, json
from collections import OrderedDict
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
import numpy as np
from .model import load,extract
from importlib.metadata import version

app=FastAPI()
lock=threading.Lock()
runtime=None
state='cold'
cache=OrderedDict()
meta=dict(model='distilbert/distilgpt2',device='cpu',attention='eager',limit=128,torch=version('torch'),transformers=version('transformers'))

def error(code,status=400):
    return JSONResponse({'code':code},status)

def prune():
    for k,(stamp,_,_) in list(cache.items()):
        if time.monotonic()-stamp>=600:
            del cache[k]
    while len(cache)>4 or sum(v[2].nbytes for v in cache.values())>32*1024**2:
        cache.popitem(last=False)

def metrics(a):
    n=a.shape[-1]
    if n==1:
        return dict(scores=None,tags=[])
    p=np.tril(a.astype(float))[1:]
    i=np.arange(1,n)
    h=-(p*np.log(p,where=p>0,out=np.zeros_like(p))).sum(1)/np.log(i+1)
    scores=[p[i-1,i].mean(),p[i-1,i-1].mean(),p[:,0].mean(),float(np.clip(h.mean(),0,1))]
    tags=[name for name,x in zip(['Diagonal','Previous token','First token','Distributed'],scores) if x>=(.75 if name=='Distributed' else .5)]
    return dict(scores=scores,tags=tags or ['Other'])

@app.get('/api/health')
@app.get('/api/model')
async def health():
    return dict(meta,state=state)

def run(text):
    global runtime,state
    if not lock.acquire(False):
        return error('BUSY',429)
    try:
        prune()
        for key,(_,data,_) in cache.items():
            if data['text']==text:
                cache.move_to_end(key)
                return dict(data,cached=True)
        if runtime is None:
            state='loading'
            try:
                runtime=load()
            except Exception:
                state='failed'
                return error('MODEL_LOAD_FAILED',503)
        tok,m=runtime
        meta.update(layers=m.config.n_layer,heads=m.config.n_head,width=m.config.n_embd)
        state='ready'
        ids=tok.encode(text,add_special_tokens=False)
        if len(ids)>128:
            return error('INPUT_TOO_LONG',413)
        start=time.perf_counter()
        try:
            a=extract(m,ids)
        except Exception:
            state='unsupported'
            return error('ATTENTION_UNSUPPORTED',503)
        ms=(time.perf_counter()-start)*1000
        key=uuid.uuid4().hex
        data=dict(meta,id=key,text=text,cached=False,ms=ms,tokens=[dict(id=x,raw=r,pos=i) for i,(x,r) in enumerate(zip(ids,tok.convert_ids_to_tokens(ids)))],summary=[[metrics(x) for x in layer] for layer in a])
        cache[key]=(time.monotonic(),data,a)
        prune()
        return data
    finally:
        lock.release()

@app.post('/api/analyze')
async def analyze(request:Request):
    from starlette.concurrency import run_in_threadpool
    body=b''
    async for chunk in request.stream():
        body+=chunk
        if len(body)>50000:
            return error('INPUT_TOO_LONG',413)
    try:
        data=json.loads(body)
        if not isinstance(data,dict) or set(data)!={'text'} or not isinstance(data['text'],str) or not data['text']:
            return error('INVALID_REQUEST')
        if len(data['text'].encode())>8192:
            return error('INPUT_TOO_LONG',413)
    except (ValueError,RecursionError):
        return error('INVALID_REQUEST')
    return await run_in_threadpool(run,data['text'])

@app.get('/api/analyses/{key}/layers/{index}')
def layer(key:str,index:str):
    import re
    if not re.fullmatch('[a-f0-9]{32}',key) or not re.fullmatch('[0-9]{1,2}',index):
        return error('INVALID_REQUEST')
    if not lock.acquire(False):
        return error('BUSY',429)
    try:
        prune()
        if key not in cache:
            return error('ANALYSIS_EXPIRED',410)
        cache.move_to_end(key)
        a=cache[key][2]
        if int(index)>=len(a):
            return error('INVALID_REQUEST')
        return dict(id=key,layer=int(index),heads=a[int(index)].tolist())
    finally:
        lock.release()
