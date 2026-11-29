#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

RUNTIME_DIR="${TMPDIR:-/tmp}/zhiyu-workbench-$(id -u)"
PID_FILE="$RUNTIME_DIR/server.pid"
LOG_FILE="$RUNTIME_DIR/server.log"
PORT_FILE="$RUNTIME_DIR/port"
VITE_BIN="$PROJECT_DIR/node_modules/.bin/vite"
RUNNING_PID=""

mkdir -p "$RUNTIME_DIR"

CURRENT_PORT="${PORT:-}"
if [ -z "$CURRENT_PORT" ] && [ -r "$PORT_FILE" ]; then
  IFS= read -r CURRENT_PORT < "$PORT_FILE" || true
fi
CURRENT_PORT="${CURRENT_PORT:-8888}"

valid_port() {
  [[ "$1" =~ ^[0-9]{1,5}$ ]] && ((10#$1 >= 1 && 10#$1 <= 65535))
}

if ! valid_port "$CURRENT_PORT"; then
  echo "端口无效：${CURRENT_PORT}，请输入 1-65535。"
  exit 1
fi

get_running_pid() {
  RUNNING_PID=""
  [ -r "$PID_FILE" ] || return 1

  local candidate process_command
  IFS= read -r candidate < "$PID_FILE" || true
  case "$candidate" in
    ''|0|*[!0-9]*)
      rm -f "$PID_FILE"
      return 1
      ;;
  esac

  if kill -0 "$candidate" 2>/dev/null; then
    process_command="$(ps -p "$candidate" -o command= 2>/dev/null || true)"
    if [[ "$process_command" == *"$VITE_BIN"* ]]; then
      RUNNING_PID="$candidate"
      return 0
    fi
  fi

  rm -f "$PID_FILE"
  return 1
}

ensure_dependencies() {
  if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
    echo "未找到 Node.js 或 npm，请先安装 Node.js 20+。"
    return 1
  fi

  if [ ! -x "$VITE_BIN" ]; then
    echo "首次启动，正在安装依赖..."
    npm ci || return 1
  fi
}

start_service() {
  if get_running_pid; then
    echo "服务已在运行，PID：${RUNNING_PID}"
    return 0
  fi

  ensure_dependencies || return 1

  if lsof -nP -iTCP:"$CURRENT_PORT" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "端口 ${CURRENT_PORT} 已被其他程序占用。"
    return 1
  fi

  local url="http://localhost:${CURRENT_PORT}"
  printf '%s\n' "$CURRENT_PORT" > "$PORT_FILE"
  : > "$LOG_FILE"

  nohup "$VITE_BIN" --host 0.0.0.0 --port "$CURRENT_PORT" </dev/null >"$LOG_FILE" 2>&1 &
  local pid=$!
  printf '%s\n' "$pid" > "$PID_FILE"

  for _ in {1..30}; do
    if curl --silent --fail --output /dev/null "$url"; then
      echo "服务已启动，PID：${pid}"
      echo "访问地址：${url}"
      open "$url" 2>/dev/null || echo "浏览器未自动打开，请手动访问 ${url}"
      return 0
    fi
    if ! kill -0 "$pid" 2>/dev/null; then
      break
    fi
    sleep 1
  done

  echo "服务启动失败，请查看日志：${LOG_FILE}"
  tail -n 30 "$LOG_FILE" || true
  stop_service
  return 1
}

stop_service() {
  if ! get_running_pid; then
    echo "服务当前未运行。"
    return 0
  fi

  local pid="$RUNNING_PID"
  kill "$pid" 2>/dev/null || true

  for _ in {1..20}; do
    if ! kill -0 "$pid" 2>/dev/null; then
      rm -f "$PID_FILE"
      echo "服务已停止。"
      return 0
    fi
    sleep 0.25
  done

  kill -KILL "$pid" 2>/dev/null || true
  rm -f "$PID_FILE"
  echo "服务已强制停止。"
}

restart_service() {
  stop_service
  start_service
}

show_status() {
  if get_running_pid; then
    echo "运行状态：运行中（PID ${RUNNING_PID}）"
    echo "访问地址：http://localhost:${CURRENT_PORT}"
  else
    echo "运行状态：已停止"
    echo "当前端口：${CURRENT_PORT}"
  fi
  echo "日志文件：${LOG_FILE}"
}

show_logs() {
  if [ -f "$LOG_FILE" ]; then
    tail -n 40 "$LOG_FILE"
  else
    echo "暂无日志。"
  fi
  IFS= read -r -p "按回车返回菜单" _ || true
}

change_port() {
  local new_port
  IFS= read -r -p "输入新端口（1-65535，回车取消）：" new_port || return 0

  if [ -z "$new_port" ]; then
    echo "已取消。"
    return 0
  fi
  if ! valid_port "$new_port"; then
    echo "端口无效，请输入 1-65535。"
    return 1
  fi
  if get_running_pid; then
    echo "请先停止服务，再修改端口。"
    return 1
  fi

  CURRENT_PORT="$new_port"
  printf '%s\n' "$CURRENT_PORT" > "$PORT_FILE"
  echo "端口已更新为 ${CURRENT_PORT}。"
}

open_page() {
  if ! get_running_pid; then
    echo "服务尚未启动。"
    return 0
  fi

  local url="http://localhost:${CURRENT_PORT}"
  open "$url" 2>/dev/null || echo "无法自动打开浏览器，请手动访问 ${url}"
}

while true; do
  echo
  echo "===== 知屿工作台本地服务 ====="
  if get_running_pid; then
    echo "状态：运行中 | PID：${RUNNING_PID} | 端口：${CURRENT_PORT}"
  else
    echo "状态：已停止 | 端口：${CURRENT_PORT}"
  fi
  echo "1) 启动服务"
  echo "2) 停止服务"
  echo "3) 重启服务"
  echo "4) 查看状态"
  echo "5) 查看日志"
  echo "6) 设置端口"
  echo "7) 打开页面"
  echo "0) 退出菜单"

  if ! IFS= read -r -p "请选择：" choice; then
    echo
    break
  fi

  case "$choice" in
    1) start_service || true ;;
    2) stop_service || true ;;
    3) restart_service || true ;;
    4) show_status || true ;;
    5) show_logs || true ;;
    6) change_port || true ;;
    7) open_page || true ;;
    0)
      if get_running_pid; then
        echo "已退出菜单，服务继续在后台运行。"
      else
        echo "已退出菜单。"
      fi
      break
      ;;
    *) echo "请输入有效选项。" ;;
  esac
done
