# 女娲：蒸馏某人的思维方式

改写自 GitHub alchaincyf/nuwa-skill（MIT，作者花叔，v2.0.2，2026-12-11 装）。只取了技能说明、`references/` 方法文件和 `scripts/` 小脚本；去掉了 50MB 的示例人物包、宣传 PDF/GIF/视频和多语言 README。原中文说明 `upstream-SKILL.md`（完整流程以它为准），许可见 LICENSE。

## 什么时候用

用户 想把某个人（名人、作者、宗师、行家）怎么想事、怎么判断、怎么说话做成一个“视角技能”，或者问“有没有一种思维方式能帮我……”。

## 核心做法（概括）

- 做出来的是一套能跑的“思考方式”：他怎么看世界（心智模型）、遇事先干什么、怎么快速判断、怎么说话、在哪些事上会看走眼。记的是他怎么想，不是他说过的话。
- 价值只在“模型不看就答不出、答不准、答得浅”的部分：推翻大众印象、把空泛印象加深到具体案例、补上没人注意的细节。人人都知道的道理不写。
- 流程：定题 → 先记下自己原有印象 → 采集一手材料（著作、访谈、原话，标明出处）并封存 → 提炼 → 成形（按 `references/skill-template.md`）→ 用没用过的材料考它（`references/validation-playbook.md`、`fidelity-scorecard.md`）。
- 需求模糊时先诊断推荐合适的人，再蒸馏（`references/diagnose-playbook.md`）。

## 本机规矩

- 生成的人物技能放 `~/workspace/custom-skills/<人名>_perspective/`，中文写，按 用户 的常驻规则登记。
- 材料只用公开来源，标明出处；不编造原话。涉及版权作品只概括、短引用。
- 原技能的“版本检查”（定期查远程新版本、写 `.last-update-check`）不启用；本目录不是 git 克隆。
- `scripts/download_subtitles.sh` 要用 yt-dlp 抓 YouTube 字幕：本机 agent_reach 环境里有 yt-dlp，可用；`quality_check.py`、`merge_research.py`、`srt_to_transcript.py` 是本地文本处理。这些脚本没实际跑过。
- 涉及 用户 的武术、道家典籍人物时，两者分开，不混在一个技能里提。
- 汇报一律中文。
