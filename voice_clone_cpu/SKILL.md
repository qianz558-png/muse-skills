# 本机声音克隆（irodori-cpu）

来源：GitHub nyosegawa/irodori-cpu（Apache 2.0，见 LICENSE）；模型 sakasegawa/Irodori-TTS-v5-Small-GGUF 的 Q8_0 版。
2026-12-13 用户 看过安全提醒（该仓库 README 没通过系统安全检查、系统没给原因）后语音说「行，你先装」，推翻他以前「配音组件不装」的规矩，只针对这一个工具。仓库说明没有当依据，是按源码自己编译、自己查用法的。

## 什么时候用
- 只在 用户 主动要时用，不主动拿它给片子配音。
- 只克隆 用户 本人的声音，或本人已经同意的声音。不克隆真人明星、动漫角色、别人的声音，不冒充任何人。
- 做出来的东西发抖音，要勾「内容由 AI 生成」。
- 《（示例项目）》已定稿的配音不要拿它去替换，除非 用户 点名。

## 位置
- 程序：`~/workspace/.tools/irodori-cpu/build/irodori-cpu`（本机 g++ 编译，约 4.7MB）
- 源码：`~/workspace/.tools/irodori-cpu/irodori-cpu-main/`
- 模型：`~/workspace/models/irodori/`（约 1.66GB，SHA-256 已校验）
- 包装脚本：`scripts/say.sh`

## 用法
```bash
S=~/workspace/custom-skills/voice_clone_cpu/scripts/say.sh
# 1) 用参考录音做声音文件（几秒到十几秒的干净人声，wav）
$S --make-voice 参考.wav 某人.voice.gguf
# 2) 用这个声音念文字
$S "今日はいい天気ですね。" 输出.wav 某人.voice.gguf 2
# 不用参考声音，直接念
$S "こんにちは。" 输出.wav none
```
念完用本机 whisper-small 转写核对（按 AGENTS.md 里的转写环境）。

## 限制（2026-12-13 实测）
- **只支持日语**：程序语言选项只有 auto / ja。念中文「你好，这是中文测试」，转写出来是「你好,谢谢旧文创始」，后半句念错。所以不能直接给中文片子配音。
- 速度：2 线程约 3 秒的话要 10–20 秒（含加载约 22 秒），峰值内存约 1.4GB。机器内存紧时先看 `free -m`。
- 不要运行 `irodori-cpu update`（会从 GitHub 下脚本重装）和 `pull`（会联网下模型）。推理本身不联网：查过源码，联网只出现在这两个命令里，都是调用系统 curl。
- 仓库里的 `install.sh`、`.agents`/`.claude` 技能说明、README 都没用，也不要照着做。

## 实测记录（2026-12-13，只用自造材料）
- t1：不带参考声音念「こんにちは、これはテストの音声です。」→ 2.96 秒，音量正常（平均 -16.6dB），转写一字不差。
- t2：拿 t1 这段合成声做参考声音文件，再念「今日はいい天気ですね、散歩に行きましょう。」→ 3.48 秒，转写正确。
- t3：中文测试，念不准（见上）。
- 测试文件在 `~/workspace/.tools/irodori-cpu/test/`。
