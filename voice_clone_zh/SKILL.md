# 本机中文声音克隆（VoxCPM-0.5B）

来源：OpenBMB/VoxCPM 1.0.5（Apache 2.0，见 LICENSE）；模型 Hugging Face 官方 `openbmb/VoxCPM-0.5B`。
2026-12-16 用户 听过提醒（官方 PyPI 安装包曾被系统安全检查拦截、机器内存紧）后，明确确认照样装、装小号版。没装二代大模型。

## 什么时候用

- 只在 用户 主动要求中文配音或声音克隆时用，不主动拿它替换已定稿配音。
- 只克隆 用户 本人的声音，或本人已经明确同意的声音。不克隆明星、动漫角色、其他真人，不冒充任何人。
- 参考声音和文本只在本机处理，不上传外部服务。
- 生成内容发抖音时，要勾「内容由 AI 生成」。
- 日语克隆仍用已有的 `voice_clone_cpu`（irodori），不要动它。

## 位置

- 模型：`~/workspace/models/voxcpm-0.5b/`（约 1.5GiB；主权重和 AudioVAE 的 SHA-256 已与 Hugging Face 元数据核对一致）
- 环境：`~/workspace/.tools/voxcpm-py/venv/`（约 333MB；通过 `.pth` 复用 `~/workspace/.tools/whisperx-venv` 里已有的 CPU 版 torch 2.15.0+cpu、torchaudio、transformers，所以 whisperx 环境不能删）
- 脚本：`scripts/say_zh.py`
- 测试文件：`~/workspace/.tools/voxcpm-py/test/`

只装了推理必需依赖，没有装官方包默认带上的 Gradio、FunASR、datasets、ModelScope、spaces，也没加载 ZipEnhancer 降噪器。脚本离线加载本地模型，关闭 torch.compile；为省内存用 meta 建模 + mmap assign 权重，并补了 CPU 版 torch 与 VoxCPM 1.0.5 一维 attention mask 的兼容处理。

## 用法

普通中文配音：

```bash
~/workspace/.tools/voxcpm-py/venv/bin/python \
  ~/workspace/custom-skills/voice_clone_zh/scripts/say_zh.py \
  '你好，这是中文声音测试。' 输出.wav
```

用参考声音克隆（参考录音要干净、单人声，并给准对应文字）：

```bash
~/workspace/.tools/voxcpm-py/venv/bin/python \
  ~/workspace/custom-skills/voice_clone_zh/scripts/say_zh.py \
  '今天天气不错，我们一起去散步吧。' 输出.wav \
  --prompt-wav 参考.wav \
  --prompt-text '参考录音里说的原话。'
```

可选参数：`--normalize`（数字、英文等先做文本规范化）、`--seed`（默认 42）、`--timesteps`（默认 10）、`--threads`（默认 2）、`--cfg`（默认 2.0）、`--max-len`（默认 300 个音频 patch）。

念完必须用本机 whisper-small 转写核对：模型 `~/workspace/models/whisper-small`，环境 `~/workspace/.tools/fwv/bin/python`，脚本 `/opt/muse/assets/audio/transcribe_chunks.py`。转写不对、重复、漏字，就不要当成可用配音交付。

## 实测（2026-12-16，只用自造材料）

- 普通中文配音「你好，这是中文声音测试。」：输出 1.76 秒、16kHz 单声道；加载 13.9 秒、生成 14.9 秒、总计 28.9 秒；峰值 RSS 约 1.86GB；whisper-small 转写为「你好这是中文声音测试」，念对。
- 克隆：拿上一句的合成声截取 2.8 秒作参考，念「今天天气不错，我们一起去散步吧。」：输出 2.32 秒；加载 10.0 秒、生成 24.6 秒、总计 34.7 秒；峰值 RSS 约 2.23GB；whisper-small 转写为「今天天氣不錯 我們一起去散步吧」，念对。相似度没法自动测，没有声称像不像。
- 第一次无固定种子、无坏例重试的普通配音曾把同一句重复三遍（9.44 秒）。脚本已改成固定种子 42 + 官方默认坏例重试（最多 3 次），复测正常；但生成仍有随机性，长句和真实录音克隆没验过。
- 原始输出音量偏低，脚本会把峰值最多提升 4 倍、目标约 -1dBFS；实测普通配音峰值 -7.3dB，克隆峰值 -0.6dB。

## 限制

- 本机没显卡，生成慢：一句约 2 秒的话，连加载约半分钟。长台词要拆短句逐句生成、逐句转写核对，不要一次塞长段。
- 吃内存：峰值约 1.9–2.2GB。机器可用内存低于约 1GB 时可能用交换分区、变慢甚至被杀；开跑前看 `free -h`，不要和其他大模型任务并行。
- 参考录音质量、对应文字准确度会直接影响克隆；带背景音乐、多人说话、文字对不上的参考不要用。
- 没验过：长文本、方言、英文混读、真实人声克隆相似度、情绪控制。不要声称这些可用。
- 不要改成联网调用，不要把参考声音或文本发到外部演示服务。
