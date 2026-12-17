# 自己.skill：做 用户 的数字分身

改写自 GitHub notdog1998/yourself-skill（MIT，2026-12-11 装）。原说明 `upstream-SKILL.md`（中英双语，原为 Claude Code 写的），分析提示词在 `prompts/`，解析脚本在 `tools/`，许可见 LICENSE。示例分身和需求文档没取。

## 铁规矩

- **只在 用户 主动要求时做**。不自动收集、不翻他的聊天记录、照片、邮件、记忆去拼分身。
- **给什么材料由 用户 决定**：他发来的才用，用完说明用了哪些。他说删就删。
- 分身是他自己的私人东西，不对外发、不上传、不用在给别人的消息里。
- 不用分身替他跟别人说话，除非他明确要求且每次过目。
- 汇报一律中文。

## 做法（概括）

1. 先问三件事（一次问完）：分身叫什么、主要用来干什么、想要像到什么程度。
2. 材料来源（用户 选）：
   - 他导出的微信/QQ 聊天记录文件 → `tools/wechat_parser.py`、`tools/qq_parser.py` 本地解析；
   - 日记、笔记、社交帖子 → `tools/social_parser.py`；
   - 照片 → `tools/photo_analyzer.py`（只读拍摄时间等元信息，不做人脸识别）；
   - 或者他直接口述。
3. 用 `prompts/self_analyzer.md`、`persona_analyzer.md` 分两层分析：“我是谁”（经历、价值观、习惯）和“我怎么说话”（口头禅、语气、回复长短）。
4. 先出预览给 用户 看，他认可再写成技能文件；放 `~/workspace/custom-skills/<名字>_self/`。
5. 进化：他追加材料或说“我不会这样说”，按 `prompts/correction_handler.md`、`merger.md` 修正。

## 已知情况

- `tools/` 脚本依赖 Pillow、pypinyin、requests，本机没为它安装，也没跑过；要用时先查本机现有 Python 环境里有没有，没有要装先告诉 用户 装什么多大。
- 已知 用户 的说话习惯（语音口述、短句、要中文）可在他同意后作为参考，不擅自写进分身。
