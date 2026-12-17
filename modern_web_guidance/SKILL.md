# 现代网页写法指南（modern_web_guidance）

来源：GoogleChrome/modern-web-guidance，Apache 2.0（LICENSE、upstream-SKILL.md 原样保留）。2026-12-13 装入。
原版每次要联网跑 `npx modern-web-guidance`；本机改成**离线**：仓库自带的 215 篇指南放在 `guides/`，用本地脚本搜。

## 什么时候用
写或改网页界面、CSS 布局/动画、前端 JS（日期时区、过滤 HTML、性能、无障碍、表单）之前，先查一下有没有现成的现代写法，别自己硬凑或加库。后端、脚本、构建工具不用查。

## 用法
```
cd ~/workspace/custom-skills/modern_web_guidance/scripts
python3 search.py "light dismiss dialog"        # 英文 2–5 个词，一次查一个功能
python3 search.py --get ui-behaviors/light-dismiss-a-dialog   # 看整篇
python3 search.py --list                         # 全部分类和篇名
```
搜不到就换同义词（dialog/modal/popover）。分类：accessibility、css、forms、html、js、performance、security、pwa、ui-atoms、ui-behaviors、ui-components、user-experience、visual-design 等。

## 规矩
- **用户 定好的 控制面板样式和交互永远优先**；指南只决定「怎么写代码更稳」，不改他定的样子。面板文件不因装这个而改动。
- 指南是英文，给 用户 汇报一律用中文，不念英文名词。
- 指南里提到的 `npx ... retrieve "xxx"`，本机改用 `search.py --get <分类/篇名>`。
- 指南是 2026-12-03 版本快照，不会自动更新；新浏览器特性要考虑 用户 手机浏览器支不支持，按指南里的兼容回退写。
- 改完照旧用 panel_self_check / panel_page_design_check 截图验证。

## 测试（2026-12-13）
搜「light dismiss dialog」排第一的是 ui-behaviors/light-dismiss-a-dialog，`--get css/responsive-design` 能打出整篇。
