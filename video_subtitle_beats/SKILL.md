# 逐句字幕、台词核对、节拍剪辑点

2026-12-11 装配（用户：「先装」）。全部本机离线，不生成视频段、不花额度，不改原片——先复制到工作目录再处理。

## 环境
- 转写：`~/workspace/.tools/fwv/bin/python`（faster_whisper 1.2.1 + 本机 `~/workspace/models/whisper-small`），不下载任何模型。
- 节拍：`~/workspace/.tools/audio-py/bin/python`（librosa 1.0.1，ISC 许可可商用，约 500MB 环境）。
- 剪辑：long_video_continuity 的 edit_video.py；字卡：remotion_title_cards；合成：系统 ffmpeg（带 libass，能烧中文字幕）。

## 流程
1. 逐词转写：`fwv/bin/python scripts/transcribe_words.py <片子> 转写.json`（60 秒片约 15 秒）。
2. 对照分镜原文，把识别错字写进改字表 JSON（如 {"嫁的":"假的","戏部":"细胞"}）。转写只当定位，台词以分镜为准。
2b. （可选，更准）whisperX 字级对齐：`~/workspace/.tools/whisperx-venv/bin/python scripts/align_whisperx.py <片子> 转写.json 对齐.json 改字表.json`。先按改字表改正文字再对齐，每个汉字单独给时间，输出格式同转写.json，下一步把「对齐.json」当转写.json 用。60 秒片约 30 秒，峰值内存约 1.5GB，一次只跑一个、别和 ffmpeg 同时跑。模型 `~/workspace/models/wav2vec2-zh-cn`（中文对齐，已转 safetensors），不联网、不下 nltk 数据（脚本内置中文断句）。2026-12-11 第22集实测：5 句句首都落在人声起点约 0.05 秒内，whisper-small 原时间早 0.1–0.4 秒；「轮回眼」三字 whisper 晚了约 1.2 秒，对齐后与人声能量峰一致。句尾时间两者基本一样。
3. 出字幕：`python3 scripts/make_ass.py 转写.json 字幕.ass [偏移秒] [改字表.json]`。按逐词时间断句，每行≤14字，字幕在底部上方 560px（避开抖音遮挡），白字黑描边，淡入淡出 0.08 秒。前面接了字卡就把偏移设成字卡净占时长。
4. 节拍（需要时）：`audio-py/bin/python scripts/beats.py <配乐或片子> 节拍.json 30`，得到拍点秒数和 30fps 帧号，剪辑点挑台词空档里离拍点最近的帧。
5. 合成示例（字卡 2 秒＋0.5 秒淡入淡出＋烧字幕）：
```
ffmpeg -i 字卡.mp4 -i 正片.mp4 -f lavfi -t 2 -i anullsrc=r=48000:cl=stereo -filter_complex "[0:v]fps=30,format=yuv420p,settb=AVTB[c];[1:v]fps=30,format=yuv420p,settb=AVTB[e];[c][e]xfade=transition=fade:duration=0.5:offset=1.5,subtitles=字幕.ass[v];[2:a][1:a]acrossfade=d=0.5[a]" -map "[v]" -map "[a]" -c:v libx264 -preset veryfast -crf 20 -threads 2 -c:a aac -b:a 192k -movflags +faststart 输出.mp4
```
6. 验收：ffprobe 数帧和时长；成片再转写一遍，与分镜逐句比；在每句字幕中间截帧亲眼看字有没有错、有没有挡脸。

## 规矩
- 字幕只加字，不遮、不模糊、不打码任何画面；用户 没要字幕的片子不擅自烧进去，先给他看样片。
- 内存紧，ffmpeg 加 `-threads 2`，长任务放后台。
- 汇报中文。

## 2026-12-11 并入（GitHub ahkamboh/agent-caption，MIT）
原项目要装 torch、demucs、whisperX 全套等几个 GB，和本技能重复，没装程序，只并入两样：
- `scripts/validate_timing.py`（纯标准库）：对字级时间做体检——起点单调、前后不重叠、单字超 3 秒、置信度低于 0.4、句中空档超 2 秒、覆盖率不足 90% 都会标出来，能修的自动修，修不了的照实报。whisperX 对齐后可以先过一遍再出字幕。
- `references/upstream-agent-caption-styles.md`：几种字幕动效样式（模糊上浮、卡拉OK逐字亮、弹跳放大、打字机等）的 GSAP 写法，要做动效字幕时在 hyperframes_video 里用。用户 的片子默认仍是白字黑描边、淡入淡出，换样式先给他看样片。
- 其他网上同类：subtitle_translate（字幕翻译、中文断行、竖屏 ASS）。
