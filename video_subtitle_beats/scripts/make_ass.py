#!/usr/bin/env python3
"""逐词转写 → 竖屏逐句字幕 ASS。用法: make_ass.py <转写.json> <输出.ass> [整体偏移秒] [改字表.json]
改字表: {"错字":"正字"}，用分镜原文纠正识别错字。字幕默认在底部上方约560px（避开抖音底部遮挡）。"""
import sys,json,re
segs=json.load(open(sys.argv[1])); off=float(sys.argv[3]) if len(sys.argv)>3 else 0
fix=json.load(open(sys.argv[4])) if len(sys.argv)>4 else {}
def ts(t):
    t=max(0,t+off); return f"{int(t//3600)}:{int(t%3600//60):02d}:{t%60:05.2f}"
lines=[]
for s in segs:
    cur=[]
    for a,b,w in s['words']:
        w=w.strip()
        if cur and (a-cur[-1][1]>0.6 or len(''.join(x[2] for x in cur))>=14): lines.append(cur);cur=[]
        cur.append([a,b,w])
        if re.search(r'[。！？!?，,]$',w): lines.append(cur);cur=[]
    if cur: lines.append(cur)
out=["""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Noto Serif CJK SC,66,&H00FFFFFF,&H00FFFFFF,&H00101010,&H80000000,1,0,0,0,100,100,2,0,1,4,1,2,80,80,560,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""]
n=0
for l in lines:
    txt=re.sub(r'[，。,.!?！？]+$','',''.join(x[2] for x in l))
    for k,v in fix.items(): txt=txt.replace(k,v)
    if txt: out.append(f"Dialogue: 0,{ts(l[0][0])},{ts(l[-1][1]+0.15)},Sub,,0,0,0,,{{\\fad(80,80)}}{txt}\n"); n+=1
open(sys.argv[2],'w').write(''.join(out)); print(n,'行字幕')
