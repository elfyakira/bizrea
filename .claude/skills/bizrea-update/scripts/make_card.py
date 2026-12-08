#!/usr/bin/env python3
"""TOPカード画像（掲載企業カード）を作る。

既存カード（春日井製菓・620x440）を実測した値で再現する。
  背景 #ececec／左下の帯 x0-345,y314-439／見出し 3行・行間56px・字送り34px／帯の中：細い線・団体名・名前
  人物：帽子の頂点が y=28、帽子の中心が x=439.5、帽子の幅が約181px

使い方:
  make_card.py --photo 写真 --out 出力.png \
     --lines "見出しの1行目|2行目|3行目。" --accent "色を付ける言葉" \
     --org "○○株式会社" --name "山田 太郎" [--color "#42a5d6"] [--scale2x 1] [--top 40 --fit-bottom]

写真は背景つきでよい（rembg の birefnet-general で切り抜く）。切り抜き済みのPNG（透過）ならそのまま使う。
フォントは Noto Serif JP（Windows の C:\\Windows\\Fonts にある）。
"""
import argparse
import numpy as np
from PIL import Image, ImageDraw, ImageFont

import os


def find_font(kind):
    """Noto Serif/Sans JP を探す。環境変数 BIZREA_SERIF_FONT / BIZREA_SANS_FONT で指定もできる。"""
    cands = [os.environ.get("BIZREA_%s_FONT" % kind.upper())]
    cands += ["/mnt/c/Windows/Fonts/Noto%sJP-VF.ttf" % kind,
              os.path.expanduser("~/.local/share/fonts/bizrea/Noto%sJP[wght].ttf" % kind)]
    for c in cands:
        if c and os.path.exists(c):
            return c
    raise SystemExit("フォント（Noto %s JP）が見つかりません。.claude/skills/bizrea-update/scripts/setup.sh を実行してください" % kind)


W, H = 620, 440
BG = (0xEC, 0xEC, 0xEC)


def font(size, weight):
    f = ImageFont.truetype(find_font("Serif"), int(round(size)))
    try:
        f.set_variation_by_axes([weight])
    except Exception:
        pass  # 可変フォントでなければ太さは固定
    return f


def cutout(path):
    im = Image.open(path)
    if im.mode == "RGBA" and np.array(im.getchannel("A")).min() < 250:
        return im  # すでに透過あり
    from rembg import remove, new_session
    return remove(im.convert("RGB"), session=new_session("birefnet-general"))


def place_person(canvas, person, k, top_y=28, fit_bottom=False, ref_w=181.0):
    a = np.array(person.getchannel("A"))
    ys, xs = np.where(a > 128)
    top, bot = ys.min(), ys.max()
    # 帽子の幅＝人物の上から30%までの範囲での最大幅
    band = a[top:top + int((bot - top) * 0.30)] > 128
    widths = band.sum(axis=1)
    head_w = widths.max()
    r = int(np.argmax(widths))
    cols = np.where(band[r])[0]
    hat_cx = (cols.min() + cols.max()) / 2
    if fit_bottom:
        s = (H - top_y) / float(bot - top)   # 人物の下端がカードの下に届く大きさ（胸までの写真用）
    else:
        s = ref_w / head_w                   # 帽子（または頭）の幅を ref_w px に
    tw, th = int(person.width * s * k), int(person.height * s * k)
    p = person.resize((tw, th), Image.LANCZOS)
    x = int(round((439.5 - hat_cx * s) * k))
    y = int(round((top_y - top * s) * k))
    canvas.alpha_composite(p, (x, y)) if x >= 0 and y >= 0 else paste_clipped(canvas, p, x, y)


def paste_clipped(canvas, p, x, y):
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    layer.paste(p, (x, y))
    canvas.alpha_composite(layer)


def draw_chars(d, x0, yc, text, advance, f, fills, k):
    for i, ch in enumerate(text):
        cx = (x0 + advance * i + advance / 2) * k
        d.text((cx, yc * k), ch, font=f, fill=fills[i], anchor="mm")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--photo", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--lines", required=True, help="見出し。行は | で区切る（3行まで）")
    ap.add_argument("--accent", default="", help="色を付ける言葉（見出しの中の一部）")
    ap.add_argument("--org", required=True, help="帯の上段（団体名・部署名）")
    ap.add_argument("--name", required=True, help="帯の下段（名前）")
    ap.add_argument("--color", default="#42a5d6")
    ap.add_argument("--top", type=float, default=28, help="人物の頭のてっぺんのy（既定28＝帽子の頂点。帽子なしなら40前後）")
    ap.add_argument("--fit-bottom", action="store_true", help="人物の下端がカードの下に届く大きさにする（胸までの写真用）")
    ap.add_argument("--ref-width", type=float, default=181.0, help="頭の最大幅(px)。既定181＝帽子つき")
    ap.add_argument("--scale2x", type=int, default=2, help="2で1240x880（既定）。1で620x440")
    a = ap.parse_args()
    k = a.scale2x
    col = tuple(int(a.color[i:i + 2], 16) for i in (1, 3, 5))

    canvas = Image.new("RGBA", (W * k, H * k), BG + (255,))
    place_person(canvas, cutout(a.photo), k, a.top, a.fit_bottom, a.ref_width)

    d = ImageDraw.Draw(canvas)
    d.rectangle([0, 314 * k, 345 * k, H * k], fill=col)               # 帯
    d.line([41 * k, 331 * k, 305 * k, 331 * k], fill=(255, 255, 255, 190), width=k)  # 細い線

    # 見出し（行の中心y：98 / 154.5 / 210.5）
    lines = a.lines.split("|")[:3]
    f_t = font(38 * k, 900)
    colored = set()
    full = "".join(lines)
    if a.accent and a.accent in full:
        s0 = full.index(a.accent)
        colored = set(range(s0, s0 + len(a.accent)))
    idx = 0
    for li, text in enumerate(lines):
        fills = [col if (idx + j) in colored else (0x1A, 0x1A, 0x1A) for j in range(len(text))]
        draw_chars(d, 40, [98, 154.5, 210.5][li], text, 34, f_t, fills, k)
        idx += len(text)

    # 帯の中：団体名（細め・小）／名前（大）
    draw_chars(d, 44, 357, a.org, 16.1, font(16 * k, 400), [(255, 255, 255)] * len(a.org), k)
    f_n = font(33 * k, 500)
    x = 46.0
    for ch in a.name:
        adv = 25 if ch in " 　" else 33
        if ch not in " 　":
            d.text(((x + adv / 2) * k, 390 * k), ch, font=f_n, fill=(255, 255, 255), anchor="mm")
        x += adv

    canvas.convert("RGB").save(a.out)
    print("作成:", a.out, canvas.size)


if __name__ == "__main__":
    main()
