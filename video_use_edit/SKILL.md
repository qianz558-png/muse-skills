---
name: video_use_edit
description: 要把一堆素材按剪辑表（选段、调色、30毫秒音频淡入淡出、叠动画、最后上字幕）剪成一条片，或要看某段的画面条＋波形图找剪辑点时使用。
---

# 按剪辑表剪片（video-use）

来源：GitHub browser-use/video-use（MIT），2026-12-11 用户 回「装」后装。只取本机能跑的部分。
脚本：同目录 `helpers/`；Python 用 `~/workspace/.tools/anim-py/bin/python`（已有 numpy、Pillow、librosa、matplotlib，没另装东西）。
上游说明：`upstream-SKILL.md`（英文）。

## 去掉/替换的

- 原版转写 `transcribe.py`、`transcribe_batch.py` 要把音频上传 ElevenLabs、要付费密钥——已删掉，不用。转写一律本机 whisper-small，字级时间用 whisperX 对齐（见 video_subtitle_beats）。
- 原版的 yt-dlp 下载、`npx` 现装 HyperFrames/Remotion 不用；动画层用本机已装的 hyperframes_video / remotion_title_cards / manim_animation 做。

## 用法

```bash
P=~/workspace/.tools/anim-py/bin/python; H=~/workspace/custom-skills/video_use_edit/helpers
$P $H/timeline_view.py 素材.mp4 10 20 -o 看段.png --n-frames 8   # 画面条＋波形，找剪辑点（结束时间别取到片尾最后一帧）
$P $H/grade.py --list-presets                                     # 调色预设：subtle / neutral_punch / warm_cinematic
$P $H/render.py edl.json -o 成片.mp4 --no-subtitles               # 按剪辑表出片；--preview 出 720p 快速预览
```

edl.json 样子：
```json
{"version":1,"sources":{"A":"/绝对路径/素材.mp4"},
 "ranges":[{"source":"A","start":0.5,"end":2.0,"beat":"开头","reason":"为什么选这段"}],
 "grade":"subtle","overlays":[{"file":"动画.mp4","start_in_output":0,"duration":3}],
 "subtitles":"master.srt","total_duration_s":3.5}
```

## 方法要点（上游经验，用自己的话）

- 每段单独抽出来、带调色和 30 毫秒音频淡入淡出，再无损拼接，最后才叠动画、上字幕（字幕最后上，防被动画盖住）。
- 剪完先自查再给人看：对成片每个剪辑点前后 1.5 秒出 timeline_view，看有没有闪帧、跳帧、波形尖峰（爆音）、字幕被盖；首尾 2 秒和中间几处也抽查。
- 量响度不靠猜：`ffmpeg -i 成片.mp4 -af ebur128=peak=true -f null -`。
- render.py 会自动两遍 loudnorm 统一响度。

## 规矩

- 用户 的视频规矩优先：竖屏 1080×1920；每句台词有配音并用 whisper-small 逐句核对；不打码、不遮；修片不动人物；剪辑只在自然断句处切、不拆句。
- 字幕默认样式是英文大写 Helvetica——给 用户 的片子不用它的字幕，用 video_subtitle_beats 的中文字幕；已烧字幕的旧片不再叠字幕。
- 不拿 用户 以前做好的视频测试。

## 测试（2026-12-11，自造彩条片）

两段（0.5–2.0 秒、3.5–5.5 秒）剪成 3.6 秒 1080×1920 成片，调色＋自动响度正常；timeline_view 图亲眼看过，接点处音频有淡出淡入、无爆音。
