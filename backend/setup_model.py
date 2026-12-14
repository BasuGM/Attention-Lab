from huggingface_hub import snapshot_download
snapshot_download('distilbert/distilgpt2',revision='2290a62682d06624634c1f46a6ad5be0f47f38aa',allow_patterns=['config.json','tokenizer*.json','vocab.json','merges.txt','model.safetensors'],local_dir='.model')
