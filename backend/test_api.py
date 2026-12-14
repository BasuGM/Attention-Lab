from . import api
import numpy as np
from fastapi.testclient import TestClient

def test_metrics():
    assert api.metrics(np.eye(1))['scores'] is None
    assert api.metrics(np.array([[1,0],[.5,.5]]))['scores']==[.5,.5,.5,1]
    assert len(api.metrics(np.array([[1,0],[.5,.5]]))['tags'])==4

def test_lru():
    for i in range(5):
        api.cache[i]=(api.time.monotonic(),{},np.zeros(1))
    api.prune()
    assert len(api.cache)==4 and 0 not in api.cache
    api.cache[5]=(api.time.monotonic(),{},np.zeros(4194304))
    api.prune()
    assert len(api.cache)==1
    api.cache.clear()

def test_validation():
    c=TestClient(api.app)
    assert c.post('/api/analyze',json={'text':'a'*8193}).status_code==413
    assert c.get('/api/analyses/bad/layers/0').status_code==400
    assert c.get('/api/analyses/'+'0'*32+'/layers/0').status_code==410

def test_real():
    c=TestClient(api.app)
    text='The cat sat on the mat.'
    def analyze(s):
        return c.post('/api/analyze',json={'text':s})
    d=analyze(text).json()
    assert [x['id'] for x in d['tokens']]==[464,3797,3332,319,262,2603,13]
    assert d['layers']==6 and d['heads']==12
    assert analyze(text).json()['cached']
    assert analyze(' '+text).json()['id']!=d['id']
    assert analyze(' cat'*129).status_code==413
    assert c.get('/api/analyses/'+d['id']+'/layers/6').status_code==400
    a=np.array(c.get('/api/analyses/'+d['id']+'/layers/1').json()['heads'])
    assert a.shape==(12,7,7) and np.triu(a,1).max()==0
    stamp,data,arr=api.cache[d['id']]
    assert arr.dtype==np.float32 and arr.flags.c_contiguous
    api.cache[d['id']]=(stamp-601,data,arr)
    assert c.get('/api/analyses/'+d['id']+'/layers/1').status_code==410
