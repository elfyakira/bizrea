#!/usr/bin/env bash
# ローカル確認用：サイトを起動して、該当ページをブラウザで自動で開く
#   preview.sh start <企業id または /パス> [--no-open]
#   preview.sh stop
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
PORT="${BIZREA_PREVIEW_PORT:-3100}"
PIDFILE="/tmp/bizrea-preview.pid"
LOG="/tmp/bizrea-preview.log"

is_running() {
  [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null
}

stop_server() {
  if is_running; then
    kill -- "-$(cat "$PIDFILE")" 2>/dev/null || kill "$(cat "$PIDFILE")" 2>/dev/null || true
    echo "確認用のサーバーを止めました"
  else
    echo "動いている確認用のサーバーはありません"
  fi
  rm -f "$PIDFILE"
}

open_browser() {
  local url="$1"
  if command -v cmd.exe >/dev/null 2>&1; then
    cmd.exe /c start "" "$url" >/dev/null 2>&1 || return 1
  elif command -v explorer.exe >/dev/null 2>&1; then
    explorer.exe "$url" >/dev/null 2>&1 || true   # explorer.exe は成功でも終了コード1を返すことがある
  else
    return 1
  fi
}

case "${1:-}" in
  start)
    ID="${2:?企業idを指定してください（例: preview.sh start motherhood）}"
    case "$REPO" in
      /mnt/*)
        if [ "${BIZREA_ALLOW_WSL_DEV:-0}" != "1" ]; then
          echo "このリポジトリは Windows のドライブ（$REPO）にあります。"
          echo "WSL から確認用サーバーを起動すると、Windows 側の npm run dev と .next が混ざって壊れることがあるため、起動しません。"
          echo "代わりに、npx tsc --noEmit で型を確認し、staging に push してプレビューURLで確認してください（SKILL.md の「確認のしかた」参照）。"
          exit 2
        fi ;;
    esac
    OPEN=1; [ "${3:-}" = "--no-open" ] && OPEN=0
    cd "$REPO"
    [ -d node_modules ] || npm ci --no-audit --no-fund
    if ! is_running; then
      setsid nohup npx next dev -p "$PORT" >"$LOG" 2>&1 &
      echo $! >"$PIDFILE"
    fi
    # 起動待ち（最大120秒）
    for i in $(seq 1 120); do
      code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:$PORT/" || true)
      [ "$code" = "200" ] && break
      sleep 1
    done
    [ "$code" = "200" ] || { echo "起動できませんでした。ログ:"; tail -20 "$LOG"; exit 1; }
    case "$ID" in /*) URL="http://localhost:$PORT$ID" ;; *) URL="http://localhost:$PORT/cases/$ID" ;; esac
    code=$(curl -s -o /dev/null -w '%{http_code}' "$URL" || true)
    [ "$code" = "200" ] || { echo "ページが開けません（$code）: $URL"; tail -20 "$LOG"; exit 1; }
    echo "確認用URL: $URL"
    if [ "$OPEN" = "1" ]; then
      open_browser "$URL" && echo "ブラウザで開きました" || echo "自動で開けませんでした。上のURLを手で開いてください"
    fi
    ;;
  stop)
    stop_server
    ;;
  *)
    echo "使い方: preview.sh start <企業id> [--no-open] / preview.sh stop"
    exit 1
    ;;
esac
