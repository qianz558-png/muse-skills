# 数据分析笔记本（jupyter_notebook）

来源：openai/skills 的 jupyter-notebook，Apache 2.0（LICENSE.txt、upstream-SKILL.md、模板原样保留）。2026-12-13 装入。

## 用法
两种模板：实验分析（experiment）、分步教程（tutorial）。用脚本起一个干净的笔记本，再往里填，别手写 JSON：
```
python3 ~/workspace/custom-skills/jupyter_notebook/scripts/new_notebook.py --kind experiment --title "彩票号码分布" --out ~/workspace/<目录>/xxx.ipynb
```
填内容的原则：一个代码格只做一步；每步前用一小段说明写目的和预期结果；开头写清目标、数据来源、怎么算完成；结尾写结论和局限。

## 限制
- 本机**没装 Jupyter**（只生成 .ipynb 文件，不能在这里运行和出图）。要真跑数据、出图表，直接用本机 Python 跑完，把结果做成 Muse 里能直接打开的页面或文档（用户 不要只能下载的文件）。
- 原版用 uv 运行，本机直接用 python3，不装 uv。

## 测试（2026-12-13）
两种模板各生成一个测试笔记本，JSON 结构合法、标题已替换。
