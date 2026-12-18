"""Generate a proposed ballot for each board with a local llama.cpp server."""
import json
import random
import sys
import os
import hashlib
import pathlib
import datetime
import time
import urllib.request

models = {
    'qwen': ('Qwen3', 'unsloth/Qwen3-4B-Instruct-2507-GGUF', 'Qwen3-4B-Instruct-2507-Q4_K_M.gguf'),
    'llama': ('Llama 3.2', 'bartowski/Llama-3.2-3B-Instruct-GGUF', 'Llama-3.2-3B-Instruct-Q4_K_M.gguf'),
    'gemma': ('Gemma 3', 'unsloth/gemma-3-4b-it-GGUF', 'gemma-3-4b-it-Q4_K_M.gguf')
}
key = sys.argv[1]
name, repo, file = models[key]
if '--download' in sys.argv:
    with urllib.request.urlopen(f'https://huggingface.co/api/models/{repo}?blobs=true') as req:
        meta = json.load(req)
    sha = next(i['lfs']['sha256'] for i in meta['siblings'] if i['rfilename'] == file)
    print(repo, meta['sha'], file, sha, flush=True)
    urllib.request.urlretrieve(f'https://huggingface.co/{repo}/resolve/{meta["sha"]}/{file}', 'model.gguf')
    with open('model.gguf', 'rb') as f:
        if hashlib.file_digest(f, 'sha256').hexdigest() != sha:
            raise ValueError('Wrong model SHA-256')
    sys.exit()

url = 'http://127.0.0.1:' + os.getenv('LLAMA_PORT', '8119')
for _ in range(90):
    try:
        with urllib.request.urlopen(url+'/health',timeout=3) as r:
            if r.status == 200:
                break
    except OSError:
        time.sleep(1)
else:
    raise RuntimeError('Start llama-server first')
out = pathlib.Path('output') / key
out.mkdir(exist_ok=True, parents=True)
for path in sorted(pathlib.Path('data/boards').glob('*.json')):
    board = json.loads(path.read_text(encoding='utf8'))
    items = board['items'][:]
    random.Random(42).shuffle(items)
    ids = [i['id'] for i in items]
    prompt = f"""请独立评价「{board['title']}」中每个候选项的重要程度。
标准：{board['criteria']}
名单已经打乱。请比较所有候选项再打分，按影响力差异拉开分差。百分制整数分，100 表示最高。仅返回一个 JSON 对象，键是候选项 id，值是 0 到 100 的整数。
""" + '\n'.join(f"{i['id']}: {i['name']} ({i.get('subtitle','')}) {i.get('description','')}" for i in items)
    schema = {'type':'object','properties':{k:{'type':'integer','minimum':0,'maximum':100} for k in ids},'required':ids,'additionalProperties':False}
    payload = {'messages':[{'role':'user','content':prompt}],'temperature':0,'seed':42,'max_tokens':1200,
               'response_format':{'type':'json_schema','json_schema':{'name':'ballot','schema':schema}}}
    request = urllib.request.Request(url+'/v1/chat/completions',data=json.dumps(payload,ensure_ascii=False).encode(),headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(request,timeout=180) as r:
        response = json.load(r)['choices'][0]['message']['content']
    print(path, response, flush=True)
    # Some chat templates wrap the JSON in Markdown and append commentary.
    result, _ = json.JSONDecoder().raw_decode(response[response.index('{'):])
    if set(result) != set(ids) or not all(type(x) is int and 0 <= x <= 100 for x in result.values()):
        raise ValueError('Invalid scores')
    data = {'version':1,'board':board['id'],'model':{'id':key,'name':name,'variant':file[:-5]},
            'date':str(datetime.datetime.now(datetime.timezone.utc).date()),
            'scores':[{'id':i['id'],'score':result[i['id']]} for i in board['items']]}
    (out / f"{board['id']}.{key}.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
