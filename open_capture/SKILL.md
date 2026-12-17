# Open Capture 录屏演示
Shubhamsaboo/awesome-llm-apps 里的 plugins/open-capture，2026-12-11 装在 ~/workspace/.tools/open-capture（2MB，无额外依赖）。体检 node src/cli/index.mjs doctor --json 通过（ffmpeg 8.1.2，x264/vp9/gif 都有）。原说明在该目录 README.md 和 skills/。
能做：按 JSON 剧本录页面、自动放大、跳过等待、加字幕、出 mp4/gif、前后对比拼图。没实际录过。汇报中文。

## 2026-12-11 并入：App 演示片流程（GitHub michaelboeding/skills 的 app-demo-agent，MIT）
只取不配音的部分（原版的配音要 Gemini/OpenAI/ElevenLabs 密钥、配乐要 Suno 等付费服务，用户 定配音不要，没装）：
1. 拿到录屏后先抽关键帧看懂流程：`python3 ~/workspace/custom-skills/open_capture/scripts/extract_frames.py 录屏.mp4 -o 帧/ --scene-detect --timestamps`（按画面切换抽；滚动页面抽不够就改 `--interval 2 --max-frames 20`），逐张看图，列出「几秒—在干什么」的时间线。
2. 按时间线写字幕/解说文字（15 秒约 30–40 字量级，开头一句最要紧，结尾落到产品名），先给用户过目。
3. 需要手机外框、配乐、合成：配乐用 reelcue_scoring，合成/转竖屏/响度用 ffmpeg_toolbox，字幕用 video_subtitle_beats 或 subtitle_translate。
同帖里 MengTo/Skills 的 browser-video-recording（网页演示录屏，MIT）：2026-12-12 用户 说「能装的就装」后补进来了。它抓真鼠标的那部分要苹果电脑，不用；渲染脚本只要 Pillow，Linux 上能跑。

## 截图拼成带鼠标点击、镜头缩放的演示片（browser-video-recording 改装）
适合：不想真录屏，只用几张网页截图拼出「鼠标移过去→停一下→点击→页面变化→镜头跟着推近」的演示片。
1. 用 Playwright（`~/workspace/.tools/page-check/node_modules` 里的 playwright-core＋浏览器 `~/workspace/.tools/chrome-nosandbox.sh`）打开网页，每个关键状态截一张图（01-before.png、02-after.png…），记下每个点击目标的坐标（`locator.boundingBox()`）。
2. 抄 `references/browser-demo-示例配置.json` 改：`shots` 截图路径，`scene_starts` 什么时候切哪张图（fade 淡入），`cursor_keys` 鼠标 [秒, x, y]，`camera_keys` 镜头 [秒, x, y, 放大倍数]，`click_times` 点击时刻，`output_size` 输出尺寸（竖屏可设 1080×1920，截图视口也要同比例）。
3. **必须**写 `cursor_asset`（现成鼠标图 `assets/cursor.png`，`cursor_hotspot` 设 [2,2]）。不写就会去调苹果的截屏程序，Linux 上直接报错。
4. 渲染：`TMPDIR=~/workspace/.tools/某临时目录 ~/workspace/.tools/anim-py/bin/python ~/workspace/custom-skills/open_capture/scripts/render_browser_demo.py --config 配置.json --output 输出.mp4`（/tmp 只有 512MB，临时目录别放 /tmp）。
5. 核对：`ffprobe` 看尺寸、帧率、时长；抽点击前后两帧亲眼看鼠标落点对不对、镜头有没有推近。
动作讲究（原文概括）：鼠标少绕路、直线过去；点之前先停一下；页面变化在点击之后；点击反馈只做轻微缩一下，不加花哨圆圈；镜头比鼠标慢、稳，框住被点的内容，不跟着小动作晃。
2026-12-12 实测：自造测试页两张截图，1080×810、30帧、4 秒，渲染约 5 秒；抽帧看过，鼠标停在按钮上、点击后卡片出现、镜头推近正常。原文英文说明在 `references/upstream-browser-video-recording.md`，许可证 `references/LICENSE-MengTo-Skills.txt`。
2026-12-12 竖屏补测：自造两张 1080×1920 截图，输出 1080×1920、30帧、4 秒（`~/workspace/video-tools-plan/测试/竖屏录屏/竖屏测试.mp4`，配置同目录 `配置-竖屏.json`）；抽帧亲眼看过，点击后卡片出现、鼠标可见、镜头推近正常。竖屏可用，不用再说未试。
