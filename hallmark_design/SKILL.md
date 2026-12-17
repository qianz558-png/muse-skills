# 页面去 AI 味设计（Hallmark）

改写自 GitHub Nutlope/hallmark（MIT，v2.0.0，2026-12-11 装）。整个仓库 233MB，只取了技能说明、规则文件和离线检查脚本，没取示例网站、大图、评测工具、安装器和生图脚本（生图要 Together AI 密钥，不用）。原说明 `upstream-SKILL.md`，规则细则在 `references/`（英文），许可见 LICENSE。

## 最高规矩

- **用户 定好的样式永远优先**：控制面板（深色星空、冰蓝发光、一屏 HUD、方块位置大小、功能不删不藏、二十八星宿暗金）、示例 App、视频封面等他定过的，一条都不按本技能改。本技能只用于：新做的页面、或他没定过的细节。
- 原技能规定：已有设计不主动套用，除非用户点名。照此执行——不拿它去“重设计”面板。
- 给 用户 汇报一律中文，不念英文规则编号。

## 底线规则（新页面都守）

1. 颜色、字体都先在 `:root` 定成变量，后面只引用变量。
2. 不用 `transition: all`；不对 width/height/top/left 做动画。
3. 标题里不要单独一个斜体词。
4. html 和 body 都用 `overflow-x: clip`，不用 hidden、不用 100vw。
5. 带图的网格列用 `minmax(0, 1fr)`；大标题加 `overflow-wrap: break-word; min-width: 0`。
6. 所有可点元素都有 `:focus-visible`，立刻出现。
7. 每个动画都要有“减少动态”时的退路；关掉脚本内容也看得见。
8. 绝不编造数据、好评、客户 logo、案例数。
9. 不用小号全大写加字距的标签；标签、表头、导航用正文字体小一号。
10. 不用中点串起来的信息条、箭头粘在链接字上、装饰性小圆点。
11. 不用紫到蓝的渐变、卡片套卡片、emoji 当图标、手画的浏览器窗口。
12. 首屏 1280×800 内能看到主标题、一句话和主按钮。
13. 一屏大约 80 个词（中文按同等信息量），首屏只放标题、一句话和按钮。
14. 内容区限宽居中，大屏只加边距不拉宽。

## 流程（简化）

先读项目已有内容 → 一次问清材料、给谁看、干什么用、语气（用户 已说过的不再问）→ 先设计页面再起名 → 选一个主题方向（`references/themes/` 里有 50 多种）→ 先做首屏再做全页 → 跑检查脚本修到干净 → 用 `panel_page_design_check` 或 `webapp_testing` 截图在手机和电脑宽度自查。

## 检查脚本（本机离线可用）

```
node ~/workspace/custom-skills/hallmark_design/scripts/sloplint.mjs <页面.html>
```

2026-12-11 用自造测试页实测：能报出 `transition: all`、缺 overflow-x、缺 lang/title 等问题。`--render` 渲染检查需要浏览器，没测；要用时复用 Remotion 的 chrome-headless-shell，不另下浏览器。脚本的 FAIL 要修；第 15 条“CSS 首行加 Hallmark 戳记”只是该工具的自检标记，给 用户 的页面不需要，可以忽略那一项。

## 和已有技能的关系

- 通用防 AI 味：`frontend_design`；界面数值规则（对比度、触控大小）：`ui_ux_rules`；动画节奏：`motion_design`。本技能补的是“底线清单＋主题库＋离线检查脚本”。
