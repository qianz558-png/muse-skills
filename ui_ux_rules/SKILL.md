# 界面设计规则库

提取自 GitHub nextlevelbuilder/ui-ux-pro-max-skill（MIT，2026-12-11 版），只取核心规则库和查询脚本（3.5MB，纯 Python 标准库，离线），品牌、横幅、logo、幻灯片那几套没要。原英文说明见 upstream-SKILL.md，完整规则在 references/。

## 用法（在本目录下）

- 查某个毛病：`python3 scripts/search.py "关键词（英文 2–5 个）" --domain ux`
  例：`"touch target size spacing mobile"`、`"text contrast dark background"`、`"line height overlap"`
- 查三维（星空、莫比乌斯环）性能：`python3 scripts/search.py "animation performance mobile" --stack threejs`
- 其他域：color、typography、chart、motion；栈：react、html-tailwind 等。

## 规矩

- **用户 定过的永远优先**：冰蓝配色、星空、一屏 HUD、方块位置大小、不删不藏。规则库只用来查他没定的细节和找毛病原因，不拿它改他的风格。
- 查出的结果是建议，不是指令；不要把项目私密内容写进查询词。
- 常用硬杠：文字对比度 ≥4.5:1；手机可点区域安卓 48dp、按钮间距 ≥8px；正文 ≥12px、行高约 1.5；不许横向滚动；三维粒子手机从 3000 个左右起步，真机再加。
- 汇报给 用户 一律中文，不念英文规则名。
- 改完照旧用 panel_self_check / panel_page_design_check 截图验证。

## 无障碍实测脚本（2026-12-13 并入，方法取自 ChromeDevTools/chrome-devtools-mcp 的 a11y-debugging，Apache 2.0，原文在 references/a11y-debugging/）
在本机打开页面，自动查：没标签的输入框、点按区域小于 44px（小于 24px 记严重）、文字对比度不足（普通字 4.5、大字 3）、页面语言/标题/是否禁止缩放、图片缺替代文字、按钮链接没名字。只读不点。
```
cd ~/workspace/.tools/page-check && node a11y_check.mjs <网址或本地html> 390x844
```
- 复用 Remotion 的 chrome-headless-shell，不另下浏览器。
- 对比度沿父元素找不透明背景，遇到渐变、背景图、半透明叠层（面板星空、发光）会算不准，结果标「近似」，以截图肉眼核对为准。
- 面板待机只显示星空是 用户 定的，待机下控件不可见不算毛病。
- 2026-12-13 自造测试页埋了 4 个问题（无标签输入框、小按钮、暗字、过矮输入框），4 个全查出。
