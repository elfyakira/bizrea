#!/usr/bin/env python3
"""人物の写真から背景を切り抜いて、透過PNGにする（rembg の birefnet-general）。

使い方:
  cutout.py 写真 出力.png [--crop 0.2,0,0.9,1] [--height 1600]

  --crop   人物のまわりを先に切り出す範囲（左,上,右,下を 0〜1 の割合で）。横長の写真から人物だけを取り出すときに使う
  --height 処理する高さ(px)。既定 1600（大きい写真は縮小してから切り抜く）
初回はモデル（約170MB）をダウンロードするので数分かかる。
"""
import argparse
from PIL import Image, ImageOps


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("photo")
    ap.add_argument("out")
    ap.add_argument("--crop", default="")
    ap.add_argument("--height", type=int, default=1600)
    a = ap.parse_args()
    im = ImageOps.exif_transpose(Image.open(a.photo)).convert("RGB")
    if a.crop:
        l, t, r, b = [float(x) for x in a.crop.split(",")]
        W, H = im.size
        im = im.crop((int(W * l), int(H * t), int(W * r), int(H * b)))
    if im.height > a.height:
        im = im.resize((int(im.width * a.height / im.height), a.height), Image.LANCZOS)
    from rembg import remove, new_session
    out = remove(im, session=new_session("birefnet-general"))
    out.save(a.out)
    print("作成:", a.out, out.size)


if __name__ == "__main__":
    main()
