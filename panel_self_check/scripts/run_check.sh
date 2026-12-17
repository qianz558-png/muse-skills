#!/usr/bin/env bash
# 一键自检：起本地面板（数据库副本）→ 跑 panel_check.mjs → 关服务。参数原样传给 panel_check.mjs
# 例: run_check.sh                      # 手机+电脑全部入口
#     run_check.sh --only 道藏           # 只查名字含「道藏」的入口
#     run_check.sh --sizes 390x844       # 只查手机
#     run_check.sh deep                  # 深度：推演逐工具、道藏逐条、战甲协控重叠
#     run_check.sh deep --part 推演 --sizes 390x844
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
PORT=4517
if ! curl -s -o /dev/null "http://127.0.0.1:$PORT/spaces/v2/your-panel-slug/"; then
  bun "$DIR/serve_panel.ts" $PORT > /tmp/panel-selfcheck-server.log 2>&1 &
  SRV=$!
  trap 'kill $SRV 2>/dev/null || true' EXIT
  for i in $(seq 1 30); do curl -s -o /dev/null "http://127.0.0.1:$PORT/spaces/v2/your-panel-slug/" && break; sleep 1; done
fi
if [ "${1:-}" = "deep" ]; then shift; node "$DIR/panel_deep_check.mjs" "$@"; else node "$DIR/panel_check.mjs" "$@"; fi
