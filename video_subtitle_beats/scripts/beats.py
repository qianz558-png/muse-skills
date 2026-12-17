#!/usr/bin/env python3
"""配乐/原声节拍与起音点 → 可当剪辑点的帧号。用法: audio-py/bin/python beats.py <音频或视频> <输出.json> [fps=30]"""
import sys,json,subprocess,tempfile,os,librosa,numpy as np
fps=float(sys.argv[3]) if len(sys.argv)>3 else 30
tmp=tempfile.mktemp(suffix='.wav'); subprocess.run(['ffmpeg','-v','error','-y','-i',sys.argv[1],'-ac','1','-ar','16000',tmp],check=True)
y,sr=librosa.load(tmp,sr=16000); os.remove(tmp)
tempo,b=librosa.beat.beat_track(y=y,sr=sr); bt=librosa.frames_to_time(b,sr=sr)
on=librosa.onset.onset_detect(y=y,sr=sr,units='time',backtrack=True)
r={'tempo':round(float(np.atleast_1d(tempo)[0]),1),'beats_s':[round(float(x),2) for x in bt],'beat_frames':[int(round(x*fps)) for x in bt],'onsets_s':[round(float(x),2) for x in on]}
json.dump(r,open(sys.argv[2],'w'),ensure_ascii=False); print('速度',r['tempo'],'拍点',len(bt),'起音点',len(on))
