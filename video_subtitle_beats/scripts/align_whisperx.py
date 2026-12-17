#!/usr/bin/env python3
"""whisperX 字级对齐（可选，更准）。
用法: ~/workspace/.tools/whisperx-venv/bin/python align_whisperx.py <片子> <转写.json> <输出.json> [改字表.json]
转写.json 由 transcribe_words.py（本机 whisper-small）生成；先按改字表改正文字再对齐，
输出格式与转写.json 相同（start/end/text/words），可直接喂给 make_ass.py。
只用 CPU、单线程小批量，避免内存吃紧。
"""
import sys, json, subprocess, tempfile, wave, os
import numpy as np, torch
torch.set_num_threads(2)
import re, whisperx, whisperx.alignment as _al

class _ZhSplit:  # 中文按句号问号叹号断句，免下载 nltk 数据
    def span_tokenize(self, t):
        st = 0
        for m in re.finditer(r'[。！？!?]', t):
            yield (st, m.end()); st = m.end()
        if st < len(t): yield (st, len(t))
_al.nltk_load = lambda *a, **k: _ZhSplit()

MODEL = os.path.expanduser('~/workspace/models/wav2vec2-zh-cn')
src, trj, out = sys.argv[1:4]
fix = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else {}

tmp = tempfile.mktemp(suffix='.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', '16000', tmp], check=True)
w = wave.open(tmp); a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768; os.remove(tmp)

segs = json.load(open(trj))
for s in segs:
    for k, v in fix.items():
        s['text'] = s['text'].replace(k, v)
inp = [{'start': s['start'], 'end': s['end'], 'text': s['text']} for s in segs]

model, meta = whisperx.load_align_model(language_code='zh', device='cpu', model_name=MODEL)
r = whisperx.align(inp, model, meta, a, 'cpu', return_char_alignments=False)
res = []
for s in r['segments']:
    ws = [[round(x['start'], 2), round(x['end'], 2), x['word']] for x in s.get('words', []) if 'start' in x]
    res.append({'start': round(s['start'], 2), 'end': round(s['end'], 2), 'text': s['text'].strip(), 'words': ws})
json.dump(res, open(out, 'w'), ensure_ascii=False, indent=1)
for s in res: print(s['start'], s['end'], s['text'])
