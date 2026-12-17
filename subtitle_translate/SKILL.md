---
name: subtitle_translate
description: 要把字幕翻成别的语言、按中文行宽重新断行、转成能烧进竖屏视频的 ASS 字幕时使用；翻译由我自己做，不调外部接口。
---

# 字幕翻译与烧录

来源：GitHub alwaysmavs/agent-skills 里的 video-subtitle-translator（MIT），2026-12-11 用户 回「装」后装。
脚本：同目录 `scripts/subtitle-tools.mjs`（本机 Node，无依赖）。上游说明 `upstream-SKILL.md`、`references/`。

## 能用的（本机）

```bash
T=~/workspace/custom-skills/subtitle_translate/scripts/subtitle-tools.mjs
node $T prepare-display-srt --input 字幕.srt --out-dir subs --cjk-line-length 14      # 中文按每行 14 字左右重排，最多两行
node $T srt-to-burn-ass --input subs/字幕.display.srt --out-dir subs \
     --video-width 1080 --video-height 1920 --font-name "Noto Sans CJK SC" --margin-v 420   # 竖屏 ASS，抬高避开抖音底部遮挡
ffmpeg -i 片.mp4 -vf "ass=subs/字幕.display.burn.ass" -c:a copy 出.mp4
```

## 不用的

- `translate-srt` 要 OpenAI 一类接口密钥——不用。翻译由我自己逐条翻（保留序号和时间轴，只换文字），写回 SRT 后再走上面两步。
- `fusion-to-subtitles` 是给它家付费语音识别接口的输出用的——不用；转写照旧本机 whisper-small＋whisperX（video_subtitle_beats）。
- 配音不做（用户 定配音组件不要）。

## 规矩

- 字幕文字照台本/转写核对后的原文，不擅自删改；烧字幕前先确认片子本身没有已烧字幕（用户 的 40 集旧片已烧字幕，不要再叠）。
- 出片后抽帧亲眼看字有没有被挡、有没有乱码。
- 不拿 用户 以前做好的视频测试。

## 测试（2026-12-11，自造素材）

一句中文、一句英文的测试 SRT → 重排 → 1080×1920 ASS → 烧进自造彩条竖屏片；抽两帧亲眼看过，中英文都清楚、位置在底部遮挡区以上。上游自带 2 个测试全部通过。
