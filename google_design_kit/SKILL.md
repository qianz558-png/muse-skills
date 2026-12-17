# 谷歌设计套件（google_design_kit）

来源（都是 Apache 2.0，原文件保留在 upstream/ 和 examples/）：
- google-gemini/demolab 的 gemini-frontend-design → `upstream/gemini-frontend-design.md`
- google-labs-code/design.md 规范 → `upstream/design-md-spec.md`，玻璃质感范例 → `examples/atmospheric-glass/`
- google-labs-code/stitch-skills 的 extract-design-md、enhance-prompt → `upstream/`
2026-12-13 用户 说「给四条连接先装」后装入。

## 头一条规矩
- **用户 定好的 控制面板样式永远优先**（冰蓝、星空、一屏 HUD、方块位置大小、不删不藏）。本套件只用于新页面，或 用户 没定过的细节；不拿它重设计面板。
- 和已有技能分工：避开 AI 味的总原则先看 frontend_design / hallmark_design；规则查表看 ui_ux_rules；动效看 motion_design / gsap_animation；现代 CSS/JS 写法看 modern_web_guidance。本套件补的是下面四样。

## 1. 网页设计要点（gemini-frontend-design，用中文概括）
- 先定一个鲜明的视觉方向：用户 指定了风格就照做；没指定就从内容本身的材质、环境、受众取色，别默认米色配锈红、深灰配霓虹紫。
- 字体最多两种；正文最多三个字号（首屏大标题不算）；首屏不出现小于 13px 的字；正文行宽不超过约 65 个英文字符宽。
- 首屏按用途定：新闻、看板、工具、文档直接进内容，不放整屏横幅；品牌/产品页才做大标题首屏，别用左右各半的套路模板。
- 动效：交互过渡 140–240ms、减速曲线，只动 transform/opacity，尊重「减少动态」设置，不做无意义的循环晃动。
- 别加：标题上方的小标签、装饰性徽章、假的「LIVE」小红点、装饰性 01/02 编号、一排按钮墙、卡片套卡片。
- 文案直说能干什么，不堆形容词。做完必须实际截图看效果（verify_before_delivery）。

## 2. DESIGN.md 设计规范文件
一个 Markdown 文件，前面 YAML 写确切数值（颜色、字体、圆角、间距、组件），后面正文写为什么这样定。以后让我做页面时先读它，保证每页风格一致。格式见 `upstream/design-md-spec.md`，范例见 `examples/atmospheric-glass/DESIGN.md`（磨砂玻璃质感）。
- 检查脚本（本机已装，不联网）：
  ```
  cd ~/workspace/.tools/designmd && npx --offline design.md lint <DESIGN.md路径>
  npx --offline design.md diff 旧.md 新.md
  ```
  会报引用错误、对比度不达标。注意：半透明背景它按自身算，会报 1:1，实际要看叠在什么底上，以截图为准。

## 3. 从喜欢的网页提取配色字体（extract-design-md）
- 有源代码：按 `upstream/extract-design-md/SKILL.md` 的流程读 CSS/Tailwind/主题文件，整理成 DESIGN.md。
- 只有网址：本机渲染后读出颜色、字体、按钮样式、间距，并截一张图：
  ```
  cd ~/workspace/custom-skills/google_design_kit/scripts && node extract-live-url.mjs --url <网址> --screenshot <截图.png>
  ```
  本机改造：`scripts/node_modules/puppeteer` 是垫片，指向 hyperframes 已装的 puppeteer-core，复用 Remotion 的 chrome-headless-shell，没另下浏览器。网址只发给那个网站本身，不经第三方。只抽配色字体做参考，不照搬别人的版面和素材。
- 2026-12-13 用自造本地测试页实测：读出标题/正文/按钮颜色、字号、圆角、间距，截图成功。

## 4. 把模糊要求写成详细设计指令（enhance-prompt，改成通用版）
原技能是给谷歌 Stitch 用的；Stitch 要谷歌账号，没接。只取写法，用在我自己做页面、或给生图写界面图时：
1. 先补齐：平台（手机/电脑）、页面类型、分区结构、风格词、颜色、组件名。
2. 有 DESIGN.md 就把配色字体整段带上，标「设计规范（必须遵守）」。
3. 把口语换成组件名（「上面一排菜单」→ 顶部导航栏）；颜色写成「名字（#色值）用在哪」；页面按 1、2、3 分区写。
4. 用户 说得不清、又会改变结果的，按 design_before_build 一次问完，不反复追问。

## 没取的
Stitch 相关技能（要 Stitch 服务和谷歌账号）、React/shadcn 组件生成、上传到 Stitch、demolab 里要 Gemini 密钥的生图/调研脚本。
