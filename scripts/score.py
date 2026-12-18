"""Generate a proposed ballot for each board with a local llama.cpp server."""
import json
import re
import sys
import os
import hashlib
import pathlib
import datetime
import time
import urllib.request

models = {
    'mistral': ('Mistral 7B', 'bartowski/Mistral-7B-Instruct-v0.3-GGUF', 'Mistral-7B-Instruct-v0.3-Q4_K_M.gguf'),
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
paths = sorted(pathlib.Path('data/boards').glob('*.json')) + sorted(pathlib.Path('submissions').glob('*.json'))
for path in paths:
    board = json.loads(path.read_text(encoding='utf8'))
    if path.parent.name == 'submissions':
        board = board['board']
        if isinstance(board, str):
            continue
    if os.getenv('BOARD','all') not in ('all',board['id']):
        continue
    n = board['limit']
    guard = {
        'scientists':'Only include individual research scientists with a major contribution to the natural or mathematical sciences from 1526 onward. Check that each person was alive after 1526 and personally conducted scientific research. Use their full names, not family names alone.',
        'inventions':'Use short conventional English names for technologies developed by humans. No dates, numbering, or commentary.',
        'space':'Give only mission names and their year, not claims about firsts, nor astronaut names. Use one entry per mission. Every mission must be distinct and have actually flown.'
    }
    prompt = board['prompt'] + '\n' + guard.get(board['id'],board['criteria']) + f"""
Make your own independent top {n} list. Choose exactly {n} distinct entries. Give each a numeric importance score out of 100, in descending order. Do not repeat any entry under a different name. Give only a concise English name for each entry. Output exactly {n} lines in the format Name | score. No title, numbering, units or commentary."""
    grammar = 'root ::= ' + r' "\n" '.join([f'"{i}. " entry' for i in range(1,n+1)]) + r'''
entry ::= [A-Z] [^|\n\r\t]{1,42} " | " ("100" | [1-9] [0-9])
'''
    if board['id']=='scientists':
        grammar=grammar.replace(r'[A-Z] [^|\n\r\t]{1,42}',r'[A-Z] [^|0-9\n\r\t ,()]{1,16} " " [A-Z] [^|0-9\n\r\t,()]{1,25}')
    payload = {'messages':[{'role':'user','content':prompt}], 'temperature':0.65, 'seed':117,
               'max_tokens':1300, 'grammar':grammar}
    for attempt in range(3):
        payload['seed'] = int(os.getenv('SAMPLE_SEED','117')) + attempt
        request = urllib.request.Request(url+'/v1/chat/completions',data=json.dumps(payload,ensure_ascii=False).encode(),headers={'Content-Type':'application/json'})
        with urllib.request.urlopen(request,timeout=220) as r:
            response = json.load(r)['choices'][0]['message']['content']
        print(path, 'seed', payload['seed'], response, flush=True)
        scores = []
        for line in response.strip().splitlines():
            match = re.fullmatch(r'\s*(?:\d+[.)]\s+)?([^|]+)\s*\|\s*(\d{1,3})\s*',line)
            if match:
                scores.append({'name':match[1].strip(),'score':int(match[2])})
        if len(scores)==n and len({i['name'].lower() for i in scores})==n and all(i['score']<=100 for i in scores):
            break
    else:
        raise ValueError('Invalid scores')
    data = {'version':1,'board':board['id'],'model':{'id':key,'name':name,'variant':file[:-5]},
            'date':str(datetime.datetime.now(datetime.timezone.utc).date()),'scores':scores}
    (out / f"{board['id']}.{key}.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
