---
name: hyperframes_video
description: 要用网页代码（HTML＋GSAP）做动效片、字幕动画、片头、图文解说视频并渲染成 MP4 时使用；本机渲染，不花视频额度。
---

# HTML 动效视频（HyperFrames）

来源：GitHub heygen-com/hyperframes（npm 包 hyperframes 0.10.34，Apache 2.0），2026-12-11 用户 回「装」后装。
程序：`~/workspace/.tools/hyperframes/`（含依赖约 123MB），命令 `hyperframes`。
上游说明：`upstream-SKILL.md`、`upstream-references/`（渲染、预览、无人值守、片头/字幕/剪辑节奏等英文原文）。

## 每次先加载环境（必须）

```bash
. ~/workspace/custom-skills/hyperframes_video/hf-env.sh
export HYPERFRAMES_SKIP_SKILLS=1
```
它做了这些：关掉使用统计上报（HYPERFRAMES_NO_TELEMETRY、DO_NOT_TRACK）；浏览器用 Remotion 那份 chrome-headless-shell，不下载新浏览器；临时文件和帧缓存放 `~/workspace/.tools/hyperframes/`（/tmp 只有 512MB，放那会报「磁盘不足」）。

## 做一条片

```bash
cd <项目上级目录>
hyperframes init 项目名 --example blank --resolution portrait --non-interactive --skip-skills
# 改 index.html：<div data-composition-id="main" data-duration="秒数"> 里放元素，用 GSAP 时间轴做动画
hyperframes render 项目名 -o 输出.mp4 -w 1 --no-browser-gpu --quiet
```

- 模板里 GSAP 默认从网上 CDN 拉——改成本机文件：`cp ~/workspace/.tools/web-libs/node_modules/gsap/dist/gsap.min.js 项目名/`，`<script src="gsap.min.js">`。
- 中文字体写 `"Noto Serif CJK SC"` / `"Noto Sans CJK SC"`（本机有），渲染会提示「没有固定字体映射」，不影响出字；要百分百稳定就用 @font-face 指本机字体文件。
- 本机内存紧，`-w 1` 单进程渲染；没有显卡，用 `--no-browser-gpu`。
- 渲染完抽帧亲眼看，再说做好了。

## 不用的部分

- `share`、`publish`、`reverse`、`templates`（Pro 付费）、云渲染 cloud/lambda/cloudrun、HeyGen 登录 auth —— 都会连 HeyGen 服务器或要账号，不用。
- 自带的配音（Kokoro）和 AI 配乐（MusicGen）组件不装（用户 定配音组件不要）；配乐用 reelcue_scoring。
- `hyperframes add/catalog` 会从 GitHub 拉积木组件，要用时先说一声。
- 不要拿 用户 以前做好的视频测试；控制面板文件不碰。

## 和已有技能的分工

- 竖屏中文片头/集名/全书完字卡：仍优先 remotion_title_cards（已调好）。
- 逐句字幕跟配音：video_subtitle_beats（时间轴由 whisper-small＋whisperX 出）；字幕动效样式参考 `video_subtitle_beats/references/upstream-agent-caption-styles.md`，可在这里用 GSAP 实现。
- 网页操作录屏：open_capture。

## 测试（2026-12-11，自造字卡）

1080×1920、3 秒、90 帧，暗金中文「测试字卡 · 动效」淡入上浮，渲染约 20 秒；抽两帧亲眼看过，字完整、动画正常。

## 给代码动画写需求的方法（2026-12-13 并入，方法参考 awesome-muse-skills 的 viral-animation-prompting，MIT，自己的话改写）

- 格式先写：竖屏 1080×1920、几秒、单个 HTML、不用打包工具。
- 一两句话定方向，像导演给简报，不要犹犹豫豫写一大段。
- 写清「不要什么」：不要模板感、不要产品介绍腔，三条「不要」比三段描述管用。
- 叠 2–4 个参照风格（如「电影片头 × 水墨 × 克制的金色光效」），各取节奏、配色、分寸。
- 写出想要观众什么反应，比堆技术参数更能管住节奏和停顿。
- 叙事类按剧本写机位和切点（几秒、几刀、从哪个机位切到哪个）。
- 第一版只看结构，之后每轮只给具体小改（「放慢三成」「最后一帧停两秒」），两三轮就收，不要整段重写。
