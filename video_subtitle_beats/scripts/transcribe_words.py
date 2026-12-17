#!/usr/bin/env python3
"""用本机 whisper-small 逐词转写。用法: fwv/bin/python transcribe_words.py <音频或视频> <输出.json>"""
import sys,json,subprocess,tempfile,wave,os,numpy as np
from faster_whisper import WhisperModel
src,out=sys.argv[1],sys.argv[2]
tmp=tempfile.mktemp(suffix='.wav')
subprocess.run(['ffmpeg','-v','error','-y','-i',src,'-ac','1','-ar','16000',tmp],check=True)
w=wave.open(tmp);a=np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768;os.remove(tmp)
m=WhisperModel('~/workspace/models/whisper-small',device='cpu',compute_type='int8',cpu_threads=2)
segs,_=m.transcribe(a,language='zh',word_timestamps=True,vad_filter=True,initial_prompt='以下是普通话的句子。')
res=[{'start':round(s.start,2),'end':round(s.end,2),'text':s.text.strip(),'words':[[round(x.start,2),round(x.end,2),x.word] for x in s.words]} for s in segs]
json.dump(res,open(out,'w'),ensure_ascii=False,indent=1)
for s in res: print(s['start'],s['end'],s['text'])
