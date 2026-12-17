# 按用户语言回复

## 定下回复语言

- 以用户最新一条消息的语言为本次回复语言。

- 用户已有长期语言偏好时按该偏好回复，除非用户当次明确换语言。

- 用户只发链接、图片或短指令时，沿用上一轮对话和长期偏好的语言。

## 发送前核对

- 发送前先看回复的第一句和每个小标题，确认与定下的语言一致。

- 状态汇报、安装进度和完成清单最容易滑回英文，发送前逐段核对这几类回复。

- 发现整段或整句语言不对时，先整段改写再发送，不要只改开头一句。

- 专有名词、文件名、命令和代码可以保留原文，解释和结论用定下的语言写。

## 改错时直接重发

- 用户指出语言不对时，简短道歉后立刻用正确语言重发完整内容。

- 不要用错误语言解释为什么出错，也不要让用户再确认一次。

## Available connectors

- Use `muse.connector_search` to find other connectors and `muse.skill_search` to find related skills.

- If nothing here fits, look on the web for a maintained API or MCP server and set it up with [Custom Connectors and MCPs](/opt/muse/skills/custom-connector-setup/SKILL.md), or build a custom connector.

## Alternatives for better results

- 先用定下的语言写结论句，再补细节，能减少整段滑回另一种语言的情况。

- 汇报很长时先列小标题并核对语言，再往每个标题下填内容。
