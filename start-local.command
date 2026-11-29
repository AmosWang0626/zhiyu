#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

PORT="${PORT:-8888}"
URL="http://localhost:${PORT}"

if ! command -v npm >/dev/null 2>&1; then
  echo "未找到 npm，请先安装 Node.js 20+。"
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "首次启动，正在安装依赖..."
  npm ci
fi

(
  for _ in {1..30}; do
    if curl --silent --fail "$URL" >/dev/null 2>&1; then
      open "$URL"
      exit 0
    fi
    sleep 1
  done
  echo "浏览器未自动打开，请手动访问 ${URL}"
) &

echo "知屿工作台已启动：${URL}"
echo "保持此窗口运行，按 Ctrl+C 停止服务。"
exec npm run dev -- --port "$PORT"
