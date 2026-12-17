---
name: ffmpeg_toolbox
description: 要对视频/音频做裁切、拼接、横转竖、变速、压缩、配背景音乐、响度、按抖音等平台规格检查时使用；本机 41 个 FFmpeg 脚本，带自动核对。
---

# FFmpeg 剪辑工具箱

来源：GitHub kajisho5/ffmpeg-skill（npm 包 ffmpeg-skill 4.40.16，MIT），2026-12-11 用户 回「装」后装。
程序位置：`~/workspace/.tools/ffmpeg-skill/node_modules/ffmpeg-skill/`（约 4MB，纯 Python 标准库＋本机 ffmpeg 8.1.2，不联网）。
上游完整说明：同目录 `upstream-SKILL.md`（英文，里面的 `scripts/`、`references/` 路径都指上面的程序目录）。

## 用法

```bash
S=~/workspace/.tools/ffmpeg-skill/node_modules/ffmpeg-skill/scripts
python3 $S/probe.py 输入.mp4 --json-brief          # 看时长/分辨率/帧率
python3 $S/fit.py 横屏.mp4 --aspect 9:16 --fit blur --width 1080 --height 1920 -o 竖屏.mp4 --json-brief   # 横转竖，模糊背景
python3 $S/cut.py --help ; python3 $S/join.py --help ; python3 $S/speedramp.py --help   # 裁切/拼接/变速
python3 $S/fit.py 输入.mp4 --duration 60 --method trim -o 出.mp4   # 截到 60 秒
python3 $S/loudness.py --help                      # 响度统一
python3 $S/check.py 成片.mp4 --platform tiktok --json   # 按平台规格查（抖音用 tiktok 规格近似）
python3 $S/look.py 成片.mp4 --tiles 3x2 -o 看片.png     # 出 6 格截图，我自己看
```

其他：silence（去静音）、scenes（找镜头切点）、overlay、caption、audio（配背景音乐）、export、verify 等，`--help` 看参数；每个写文件的工具都会自己核对输出。

## 规矩

- 用户 的视频规矩优先：竖屏 1080×1920；不打码、不模糊、不遮东西；字幕原样烧，不改词；原片不覆盖（不用 `--overwrite` 改原文件）。
- 改完画面一律用 `look.py` 出截图亲眼看，再说做好了。
- 它的 `caption --transcribe` 要另装 Whisper 引擎——不装。转写照旧用本机 whisper-small（见 video_subtitle_beats）。
- 它带的 MCP 服务器和 `bin/install.js`（往别的 AI 工具目录拷技能）都没启用、不要运行。
- 不要拿 用户 以前做好的视频做测试，测试用自造素材。

## 测试（2026-12-11，自造彩条测试片）

- probe 正常；6 秒 1920×1080 横屏 → 1080×1920 竖屏（模糊背景）成功，look.py 截图亲眼看过，画面正确。
- check 按 tiktok 规格查：只有响度一项不合格（测试音是正弦波，正常）。

## 人声与配乐修整顺序（2026-12-13 并入，方法参考 awesome-muse-skills 的 audio-pro，MIT，自己的话改写；只做修整，不做配音、不做声音克隆）

- 顺序固定：先剪（删错句、收长停顿，换气别全删）→ 再修（降噪要轻，过头会有水下声；去齿音、去嘴里咔哒声、陷波去电流嗡声）→ 再混（先定对白音量，低于 80Hz 的轰声先切，2–5kHz 刺耳处少量切，压缩只压 2–4 dB）→ 最后统一响度。
- 配乐垫在对白下面约 15–20 dB，有台词时自动压低（ducking），对白永远听得清。
- 成品真峰值压在 −1 dBTP 以下；短视频平台常见目标约 −14 LUFS（各平台实际标准以平台为准）。
- 中间过程用 WAV，最后才导出 AAC/MP3，别来回转有损格式。
- 成品要用耳机、手机外放各听一遍，有忽大忽小或爆音再回去修。
