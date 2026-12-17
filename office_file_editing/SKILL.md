# 改用户自己的 Word、PPT、PDF 文件

方法和脚本取自开源项目 anthropics/skills（Apache 2.0 许可，2026-12-08 版，许可证见本目录 `LICENSE-Apache-2.0.txt`）的 pptx、docx、pdf、xlsx 四个技能。Muse 自带的 [文档技能](/opt/muse/skills/documents/SKILL.md) 已经覆盖新建文档、表格公式重算、Word 修订和批注的手工改法、PDF 合并拆分和填表，这些照它做。这里只补它没有现成脚本的部分。表格（xlsx）两边内容基本一样，没有另外提。

## 准备

- 用本机环境 `~/workspace/.tools/office-py/bin/python` 跑下面的脚本，里面装好了读写 PPT、PDF 需要的库。

- 先把用户的原文件复制一份再改，原件不动，改完的另起文件名。

## 用户发来的 PPT

- 看全貌：`cd ~/workspace/custom-skills/office_file_editing/scripts/pptx && ~/workspace/.tools/office-py/bin/python thumbnail.py <文件.pptx> <输出前缀> --cols 4`。出一张所有页的缩略图拼图，每页标着它在文件里的页名，比如 slide3.xml。

- 读全部文字：同目录运行 `slide_text.py <文件.pptx>`，按页列出标题和正文。

- 复制一页或按版式新加一页：`add_slide.py <文件.pptx> slide2.xml --after slide2.xml -o <新文件.pptx>`。它会同时登记好页序、关联和内容类型，比手工改压缩包里的文件稳。

- 删除不用的残留部件：`clean.py`，先用 `--help` 看用法。

- 改某一页的字，解压后改 `ppt/slides/slideN.xml`，不要重排缩进。改完再出一次缩略图亲眼看。

## 用户发来的 Word

- 加批注：`cd ~/workspace/custom-skills/office_file_editing/scripts/docx && ~/workspace/.tools/office-py/bin/python comment.py <文件.docx> "<批注内容>" --author Jarvis -o <新文件.docx>`。它会写好批注需要的六处关联文件，然后打印三行标记，要把这三行放进 `word/document.xml` 里被批注的那段文字两边，批注才会显示出来。

- 回复某条批注加 `--parent <批注编号>`。

- 接受全部修订、出干净稿：`accept_changes.py <输入.docx> <输出.docx>`。

## 改完先校验

- 运行 `office/validate.py <文件>`（docx 和 pptx 目录里都有一份）检查文件结构。报出来的问题要分清是原文件就有的还是这次改出来的，加 `--original <原文件>` 可以只看新增问题。

- 再按文档技能的方法用 LibreOffice 转成 PDF、逐页转成图片看一遍。结构校验通过不等于排版没问题。

## PDF 里的表格

- 有表格线的表：用 `pdfplumber` 打开后对那一页调用 `extract_tables()`。

- 没有表格线的表常常抽不出来，退回逐字取坐标（`extract_words()`）按位置自己分列，或者把那页转成图片直接看。不要把抽乱的数字当真。

## 验证状态

- 2026-12-08 在本机用自己生成的测试文件跑过：PPT 缩略图拼图、读全部文字、复制一页（3 页变 4 页），Word 加批注，PPT 结构校验通过。Word 那份只报了一条原有的缩放设置问题，是测试文件自带的。

- 没测：`clean.py`、`accept_changes.py`（手里没有带修订的文件）、批注回复，还有 PDF 有线表格的抽取（测试 PDF 没有表格线，表格抽取返回空，只拿到文字）。
