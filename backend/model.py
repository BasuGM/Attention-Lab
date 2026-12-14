import numpy as np
import torch
from transformers import AutoTokenizer, AutoModelForCausalLM

def load():
    tok=AutoTokenizer.from_pretrained('.model',local_files_only=True)
    model=AutoModelForCausalLM.from_pretrained('.model',local_files_only=True,attn_implementation='eager').cpu().eval()
    return tok,model

@torch.inference_mode()
def extract(model,ids):
    layers=model(input_ids=torch.tensor([ids]),output_attentions=True,use_cache=False).attentions
    n=len(ids)
    c=model.config
    if not layers or len(layers)!=c.n_layer or any(x is None or x.shape!=(1,c.n_head,n,n) for x in layers):
        raise ValueError('Invalid attention dimensions')
    a=np.ascontiguousarray(torch.stack(layers)[:,0].float().numpy())
    if not (np.isfinite(a).all() and a.min()>=0 and abs(a.sum(-1)-1).max()<1e-4 and np.triu(a,1).max()<1e-4):
        raise ValueError('Invalid causal weights')
    return a

if __name__=='__main__':
    t,m=load()
    ids=t.encode('The cat sat on the mat.')
    a=extract(m,ids)
    print(ids,t.convert_ids_to_tokens(ids),a.shape,m.config.n_embd,a.dtype,abs(a.sum(-1)-1).max(),np.triu(a,1).max())
