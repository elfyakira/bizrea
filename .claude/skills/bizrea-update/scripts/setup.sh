#!/usr/bin/env bash
# 初回だけ実行する。カード・紙面PDF・人物の切り抜きに必要な道具を入れる。
#   bash .claude/skills/bizrea-update/scripts/setup.sh [--with-models]
#   --with-models : 切り抜き用のモデル（約170MB）も今ダウンロードする（付けなければ初回の切り抜き時に自動）
set -uo pipefail

VENV="${BIZREA_VENV:-$HOME/.venvs/bizrea}"
FONTDIR="$HOME/.local/share/fonts/bizrea"
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)"
NG=0
say() { printf '%s\n' "$*"; }
ng() { say "  × $*"; NG=1; }

say "== 1. 必要なものの確認 =="
for c in git curl node npm python3; do
  if command -v "$c" >/dev/null 2>&1; then say "  ○ $c"; else ng "$c が見つかりません"; fi
done
# venv の本体は ensurepip の有無で分かる（--help は、パッケージが無くても通ってしまう）
if ! python3 -c "import ensurepip, venv" >/dev/null 2>&1; then
  PYV=$(python3 -c 'import sys; print("%d.%d" % sys.version_info[:2])' 2>/dev/null || echo "3")
  ng "Python の仮想環境用パッケージが無いようです → sudo apt install -y python${PYV}-venv"
fi
ldconfig -p 2>/dev/null | grep -q "libpango-1.0" || ng "紙面PDF用のライブラリが無いようです → sudo apt install libpango-1.0-0 libpangoft2-1.0-0"
if [ "$NG" = "1" ]; then say "上の × を直してから、もう一度実行してください"; exit 1; fi

say "== 2. Python の道具（$VENV）=="
# 前回、途中で止まった作りかけの環境（pip が無い）が残っていたら、消して作り直す
if [ -d "$VENV" ] && [ ! -x "$VENV/bin/pip" ]; then say "  … 作りかけの環境を消して作り直します"; rm -rf "$VENV"; fi
[ -d "$VENV" ] || python3 -m venv "$VENV" || { say "  × venv を作れませんでした"; rm -rf "$VENV"; exit 1; }
"$VENV/bin/pip" install -q --upgrade pip
"$VENV/bin/pip" install -q weasyprint pillow numpy "rembg[cpu]" || { say "  × インストールに失敗しました"; exit 1; }
say "  ○ weasyprint / pillow / numpy / rembg"

say "== 3. フォント（Noto Serif JP / Noto Sans JP）=="
has_font() { [ -f "/mnt/c/Windows/Fonts/Noto$1JP-VF.ttf" ] || [ -f "$FONTDIR/Noto$1JP[wght].ttf" ] || [ -n "$(printenv "BIZREA_$(echo "$1" | tr a-z A-Z)_FONT")" ]; }
mkdir -p "$FONTDIR"
for kind in Serif Sans; do
  if has_font "$kind"; then say "  ○ Noto $kind JP"; else
    lower=$(echo "$kind" | tr A-Z a-z)
    say "  … Noto $kind JP をダウンロードします"
    curl -fsSL -o "$FONTDIR/Noto${kind}JP[wght].ttf" "https://github.com/google/fonts/raw/main/ofl/noto${lower}jp/Noto${kind}JP%5Bwght%5D.ttf" \
      && say "  ○ Noto $kind JP" || say "  × Noto $kind JP を取得できませんでした"
  fi
done

if [ "${1:-}" = "--with-models" ]; then
  say "== 4. 切り抜きのモデル =="
  "$VENV/bin/python" -c "from rembg import new_session; new_session('birefnet-general'); print('  ○ birefnet-general')"
fi

say "== 5. サイトの部品（npm ci）=="
if [ -d "$REPO/node_modules" ]; then say "  ○ node_modules あり"; else (cd "$REPO" && npm ci --no-audit --no-fund) && say "  ○ npm ci 完了"; fi

say ""
say "セットアップ完了。スクリプトは次の Python で動かします："
say "  $VENV/bin/python"
