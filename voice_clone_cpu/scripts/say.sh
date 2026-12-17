#!/usr/bin/env bash
# 用法：
#   say.sh "日语文本" 输出.wav [声音文件.voice.gguf|none] [种子]
#   say.sh --make-voice 参考1.wav [参考2.wav ...] 输出.voice.gguf
# 全部本机推理，不联网。不要运行 irodori-cpu update / pull（会联网）。
set -euo pipefail
BIN="$HOME/workspace/.tools/irodori-cpu/build/irodori-cpu"
MODEL="$(find "$HOME/workspace/models/irodori" -name '*.gguf' | head -1)"
[ -x "$BIN" ] || { echo "找不到程序 $BIN"; exit 1; }
[ -n "$MODEL" ] || { echo "找不到模型（~/workspace/models/irodori）"; exit 1; }
if [ "${1:-}" = "--make-voice" ]; then
  shift
  exec "$BIN" voice --model "$MODEL" "$@"
fi
TEXT="$1"; OUT="$2"; VOICE="${3:-none}"; SEED="${4:-1}"
exec "$BIN" say "$MODEL" --text "$TEXT" -o "$OUT" --voice "$VOICE" --threads 2 --precision int8 --seed "$SEED"
