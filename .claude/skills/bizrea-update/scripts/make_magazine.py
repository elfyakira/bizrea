#!/usr/bin/env python3
"""紙面PDF（インタビュー型）を作る。サイトの企業データ（data/companies.ts）の記事を、雑誌 Vol.4 の型に流し込む。

型（雑誌 Vol.4 の春日井製菓・tearLo・TYK を実測）：
  1ページ目 表紙   … 黒いロゴ箱／見出し（太い明朝・一部だけ色）／人物の切り抜き／左下に色付きの PROFILE 枠
  本文           … 「Interview」見出し・色付きの Q 番号・2段組み・強調の一言（引用ボックス）
  最終ページ 会社概要 … ロゴ箱＋COMPANY OVERVIEW・色付きの見出し・紹介文・情報表

使い方:
  make_magazine.py --id <企業id> --photo 切り抜き.png --out 誌面.pdf \
     --headline "助けるのでは|なく、一緒に|つながっていく。" --accent "つながっていく" \
     --profile "…" --overview-head "どの地域でも…" --overview-text "…" [--color "#42a5d6"]

必要なもの: weasyprint（`pip install weasyprint`）、Noto Serif JP / Noto Sans JP（C:\\Windows\\Fonts）
"""
import argparse, json, re, html
from pathlib import Path

import os


def find_font(kind):
    """Noto Serif/Sans JP を探して file:// の形で返す。環境変数 BIZREA_SERIF_FONT / BIZREA_SANS_FONT でも指定できる。"""
    cands = [os.environ.get("BIZREA_%s_FONT" % kind.upper())]
    cands += ["/mnt/c/Windows/Fonts/Noto%sJP-VF.ttf" % kind,
              os.path.expanduser("~/.local/share/fonts/bizrea/Noto%sJP[wght].ttf" % kind)]
    for c in cands:
        if c and os.path.exists(c):
            return Path(c).resolve().as_uri()
    raise SystemExit("フォント（Noto %s JP）が見つかりません。.claude/skills/bizrea-update/scripts/setup.sh を実行してください" % kind)


SERIF = find_font("Serif")
SANS = find_font("Sans")


def load_company(ts_path, cid):
    s = Path(ts_path).read_text(encoding="utf-8")
    i = s.index('\n  {\n    id: "%s",' % cid)
    j = s.index("\n  },\n", i)
    b = s[i:j]

    def field(k):
        m = re.search(r'\n    %s: "((?:[^"\\]|\\.)*)"' % k, b)
        return json.loads('"%s"' % m.group(1)) if m else ""

    ch = re.search(r"\n    chapters: \[(.*?)\n    \],", b, re.S).group(1)
    chapters = [json.loads('"%s"' % c) for _, c in re.findall(r'title: "((?:[^"\\]|\\.)*)",\s*content: "((?:[^"\\]|\\.)*)"', ch)]
    q = re.search(r"\n    quotes: \[(.*?)\n    \],", b, re.S).group(1)
    quotes = [json.loads('"%s"' % x) for x in re.findall(r'^\s*"((?:[^"\\]|\\.)*)"', q, re.M)]
    info = [(json.loads('"%s"' % a), json.loads('"%s"' % v)) for a, v in re.findall(r'label: "((?:[^"\\]|\\.)*)", value: "((?:[^"\\]|\\.)*)"', b)]
    return dict(name=field("name"), president=field("president"), chapters=chapters, quotes=quotes, info=info)


def esc(t):
    return html.escape(t, quote=False)


def person_box(photo, head_top_mm, head_cx_mm):
    """切り抜きの下端が紙面の下（297mm）に届く大きさで、頭の位置から left/top/height(mm) を決める。"""
    from PIL import Image
    im = Image.open(photo).convert("RGBA")
    al = im.getchannel("A").point(lambda v: 255 if v > 128 else 0)
    bx0, by0, bx1, by1 = al.getbbox()
    s_mm = (297.0 - head_top_mm) / (by1 - by0)
    band_end = by0 + int((by1 - by0) * 0.30)
    best = (0, 0)
    for y in range(by0, band_end, 4):
        bb = al.crop((0, y, im.width, y + 1)).getbbox()
        if bb and bb[2] - bb[0] > best[0]:
            best = (bb[2] - bb[0], (bb[0] + bb[2]) / 2)
    left = head_cx_mm - best[1] * s_mm
    top = head_top_mm - by0 * s_mm
    return left, top, im.height * s_mm


def build_html(c, a, k=1.0):
    col = a.color
    # 見出し（色付きの部分）
    lines = a.headline.split("|")
    full = "".join(lines)
    colored = set()
    if a.accent and a.accent in full:
        s0 = full.index(a.accent)
        colored = set(range(s0, s0 + len(a.accent)))
    hl, idx = [], 0
    for ln in lines:
        out = ""
        for ch in ln:
            out += ('<span class="ac">%s</span>' % esc(ch)) if idx in colored else esc(ch)
            idx += 1
        hl.append(out)
    headline = "<br>".join(hl)

    # 本文：Q と答えに分け、引用ボックスを間に入れる
    qa = []
    for content in c["chapters"]:
        paras = [p for p in content.split("\n\n") if p.strip()]
        q = paras[0][3:] if paras[0].startswith("Q. ") else paras[0]
        qa.append((q, paras[1:]))
    photos = []
    if a.body_photo:
        photos.append((a.body_photo, a.body_photo_after))
    for item in a.body_photos:
        pth, _, aft = item.rpartition("@")
        photos.append((pth, int(aft)))
    quotes = list(c["quotes"])
    every = max(2, len(qa) // max(1, len(quotes)))
    body = []
    for n, (q, ans) in enumerate(qa, 1):
        body.append('<div class="qa"><h3><span class="qn">Q%d</span><span class="qt">%s</span></h3>' % (n, esc(q)))
        body += ["<p>%s</p>" % esc(p) for p in ans]
        body.append("</div>")
        for ph_path, ph_after in photos:
            if n == ph_after:
                cap = ('<div class="cap">%s</div>' % esc(a.caption)) if a.caption else ""
                body.append('<div class="ph"><img src="%s">%s</div>' % (Path(ph_path).resolve().as_uri(), cap))
        if n % every == 0 and quotes:
            body.append('<div class="pq"><span class="qm">“</span>%s<span class="qm">”</span></div>' % esc(quotes.pop(0)))
    body_html = "\n".join(body)

    ov_photo = ('<img class="ovp" src="%s"><div class="ovcap">%s</div>' % (Path(a.overview_photo).resolve().as_uri(), esc(a.caption))) if a.overview_photo else ""
    ov_quote = ('<div class="ovq"><span class="qm">“</span>%s<span class="qm">”</span></div>' % esc(c["quotes"][0])) if (a.overview_photo and c["quotes"]) else ""
    info_rows = "".join("<tr><th>%s</th><td>%s</td></tr>" % (esc(k), esc(v)) for k, v in c["info"])
    photo = Path(a.photo).resolve().as_uri()
    vol = ("VOL.%s" % a.vol) if a.vol else ""
    if a.person_auto:
        l, t, h = person_box(a.photo, a.head_top_mm, a.head_cx_mm)
        pstyle = "left:%.1fmm;top:%.1fmm;height:%.1fmm" % (l, t, h)
    else:
        pstyle = "left:62mm;top:3mm;height:296mm"
    title_org = c["name"]

    return f"""<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><style>
@font-face{{font-family:"NSJ";src:url("{SERIF}");font-weight:200 900;}}
@font-face{{font-family:"NGJ";src:url("{SANS}");font-weight:100 900;}}
@page{{size:210mm 297mm;margin:0;background:#ececec}}
@page body{{margin:16mm 13mm 16mm 13mm;background:#ececec;@bottom-left{{content:"Bizrea " counter(page);font:6pt "NGJ";color:#aaa}}}}
*{{box-sizing:border-box}}
body{{margin:0;font-family:"NSJ";color:#222;--ac:{col}}}
.ac{{color:{col}}}
.page{{position:relative;width:210mm;height:297mm;overflow:hidden;background:#ececec;break-after:page}}
/* 表紙 */
.logo{{position:absolute;left:9mm;top:0;width:32mm;height:35mm;background:#111;color:#fff;padding:4mm 3.5mm}}
.logo b{{font:700 13pt "NGJ";display:block;margin-bottom:5mm;letter-spacing:.02em}}
.logo i{{font:500 5.5pt/1.5 "NGJ";font-style:normal;display:block;letter-spacing:.08em}}
.tb{{position:absolute;left:58mm;top:9mm;width:140mm;border-top:.2mm solid #999;padding-top:2.5mm;font:500 6.5pt/1.7 "NGJ";color:#333}}
.tb em{{font-style:normal;display:block;color:#666}}
.tb strong{{font:600 8.5pt/1.6 "NSJ"}}
.hl{{position:absolute;left:9mm;top:46mm;font:900 37pt/1.32 "NSJ";font-variation-settings:"wght" 900;color:#1a1a1a;z-index:2;letter-spacing:-.02em}}
.person{{position:absolute;z-index:1}}
.prof{{position:absolute;left:0;bottom:0;width:105mm;height:99mm;background:{col};color:#fff;padding:7mm 8mm 0 8mm;z-index:3}}
.prof h4{{margin:0 0 5mm;font:500 15pt "NGJ";letter-spacing:.1em;border-left:.9mm solid #fff;padding-left:3mm}}
.prof p{{margin:0;font:400 7.8pt/2 "NGJ";letter-spacing:.06em}}
.pn{{position:absolute;left:8mm;bottom:5mm;font:6pt "NGJ";color:#fff;z-index:4}}
/* 本文 */
.body{{page:body;break-after:page}}
.body .iv{{font:500 22pt "NSJ";letter-spacing:.04em;border-left:.9mm solid {col};padding-left:3mm;margin:0 0 7mm;line-height:1.2}}
.cols{{column-count:2;column-gap:8mm}}
.qa{{break-inside:auto;margin-bottom:5mm}}
.qa h3{{margin:0 0 2.5mm;display:flex;align-items:flex-start;gap:2mm;break-after:avoid;color:{col}}}
.qn{{font:500 32pt/1 "NSJ";font-variation-settings:"wght" 500}}
.qt{{font:700 {9*k:.2f}pt/1.6 "NSJ";font-variation-settings:"wght" 700;padding-top:2.5mm}}
.qa p{{margin:0 0 2.8mm;font:400 {7.6*k:.2f}pt/1.95 "NSJ";text-align:justify;text-justify:inter-character}}
.pq{{break-inside:avoid;border-top:.35mm solid {col};border-bottom:.35mm solid {col};padding:3mm 1mm;margin:1mm 0 6mm;font:700 10pt/1.7 "NSJ";font-variation-settings:"wght" 700;color:{col}}}
.pq .qm{{font-size:15pt;line-height:0;vertical-align:-1mm}}
/* 会社概要 */
.ov{{page:ov}}
.ov .logo2{{position:absolute;left:9mm;top:0;width:22mm;height:24mm;background:#111;color:#fff;font:700 10pt "NGJ";padding:4mm 3mm}}
.ov h2{{position:absolute;left:38mm;top:7mm;margin:0;font:500 19pt "NSJ";letter-spacing:.04em}}
.ov h2 small{{display:block;font:500 9pt "NSJ";margin-top:1.5mm;letter-spacing:.02em}}
.ov .oh{{position:absolute;left:13mm;top:40mm;width:184mm;font:700 12pt/1.6 "NSJ";color:{col}}}
.ov .oh2{{position:absolute;left:13mm;top:56mm;width:184mm;font:700 12pt/1.6 "NSJ"}}
.ov .ot{{position:absolute;left:13mm;top:68mm;width:184mm;font:400 7.6pt/2 "NSJ";text-align:justify}}
.ov .ovp{{position:absolute;left:13mm;top:94mm;width:184mm;height:112mm;object-fit:cover;object-position:60% 30%}}
.ov .ovcap{{position:absolute;left:13mm;top:207mm;font:400 5pt "NGJ";color:#888}}
.ov .ovq{{position:absolute;left:13mm;top:216mm;width:184mm;border-top:.35mm solid {col};border-bottom:.35mm solid {col};padding:3.5mm 1mm;font:700 11pt/1.7 "NSJ";font-variation-settings:"wght" 700;color:{col};text-align:center}}
.ov .qm{{font-size:16pt;line-height:0;vertical-align:-1mm}}
.ph{{break-inside:avoid;margin:1mm 0 6mm}}
.cap{{font:400 5pt "NGJ";color:#888;margin-top:1mm}}
.ph img{{width:100%;display:block}}
.ov table{{position:absolute;left:13mm;bottom:22mm;width:120mm;border-collapse:collapse;font:400 7.4pt/1.7 "NSJ"}}
.ov th{{text-align:left;font-weight:700;width:24mm;padding:1.2mm 0;vertical-align:top;color:#333}}
.ov td{{padding:1.2mm 0;vertical-align:top}}
.ov .pn2{{position:absolute;left:8mm;bottom:5mm;font:6pt "NGJ";color:#aaa}}
</style></head><body>
<div class="page" style="page:auto">
  <div class="logo"><b>Bizrea</b><i>FOUNDER<br>INTERVIEW<br>{esc(vol)}</i></div>
  <div class="tb"><em>代表者インタビュー</em><strong>{esc(title_org)}<br>{esc(c["president"])}</strong></div>
  <div class="hl">{headline}</div>
  <img class="person" src="{photo}" style="{pstyle}">
  <div class="prof"><h4>PROFILE</h4><p>{esc(a.profile)}</p></div>
  <div class="pn">Bizrea 1</div>
</div>
<div class="body"><div class="iv">Interview</div><div class="cols">
{body_html}
</div></div>
<div class="page ov" style="page:auto">
  <div class="logo2">Bizrea</div>
  <h2>COMPANY OVERVIEW<small>{esc(title_org)}</small></h2>
  <div class="oh">「{esc(a.overview_head)}」</div>
  <div class="oh2">{esc(title_org)}とは？</div>
  <div class="ot">{esc(a.overview_text)}</div>
  {ov_photo}
  {ov_quote}
  <table>{info_rows}</table>
  <div class="pn2">Bizrea</div>
</div>
</body></html>"""


def open_file(path):
    """PDFを開く。WSL（Ubuntu）なら Windows 側の既定のアプリで開く。開けなければ False。"""
    import shutil, subprocess
    p = str(Path(path).resolve())
    try:
        if shutil.which("wslpath") and shutil.which("cmd.exe"):
            w = subprocess.run(["wslpath", "-w", p], capture_output=True, text=True).stdout.strip()
            subprocess.run(["cmd.exe", "/c", "start", "", w], cwd="/mnt/c", capture_output=True)
            return True
        for c in ("xdg-open", "open"):
            if shutil.which(c):
                subprocess.Popen([c, p])
                return True
    except Exception:
        pass
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--id", required=True)
    ap.add_argument("--data", default=str(Path(__file__).resolve().parents[4] / "data" / "companies.ts"))
    ap.add_argument("--photo", required=True, help="人物の切り抜き（透過PNG）")
    ap.add_argument("--out", required=True)
    ap.add_argument("--headline", required=True)
    ap.add_argument("--accent", default="")
    ap.add_argument("--profile", required=True)
    ap.add_argument("--overview-head", required=True)
    ap.add_argument("--overview-text", required=True)
    ap.add_argument("--color", default="#0065eb")
    ap.add_argument("--vol", default="")
    ap.add_argument("--no-open", action="store_true", help="できあがったPDFを自動で開かない（既定は自動で開く）")
    ap.add_argument("--body-photos", nargs="*", default=[], help="本文に入れる写真。『パス@何問目のあと』を複数")
    ap.add_argument("--caption", default="", help="写真の下に付ける小さな表記（仮画像のとき：※仮画像（AI生成））")
    ap.add_argument("--pages", type=int, default=0, help="総ページ数をこの数に揃える（本文の文字の大きさを自動で調整）。0なら4ページ以内に収める")
    ap.add_argument("--body-photo", default="", help="本文の途中に入れる写真")
    ap.add_argument("--body-photo-after", type=int, default=3, help="何問目のあとに入れるか")
    ap.add_argument("--overview-photo", default="", help="会社概要ページに大きく入れる写真")
    ap.add_argument("--person-auto", action="store_true", help="人物の下端が紙面の下に届くよう自動で配置（胸までの写真用）")
    ap.add_argument("--head-top-mm", type=float, default=75)
    ap.add_argument("--head-cx-mm", type=float, default=125)
    a = ap.parse_args()
    c = load_company(a.data, a.id)
    import weasyprint
    # 本文の文字の大きさを自動で調整する：目標ページ数（既定は4）に収まる最大の大きさを選ぶ
    target = a.pages or 4
    ks = [round(x / 100, 2) for x in range(170, 89, -2)]
    best = None
    for k in ks:
        h = build_html(c, a, k)
        doc = weasyprint.HTML(string=h, base_url=".").render()
        n = len(doc.pages)
        if n <= target:
            best = (n, k, h, doc)
            break
        if best is None or n < best[0]:
            best = (n, k, h, doc)
    n, k, h, doc = best
    Path(a.out).with_suffix(".html").write_text(h, encoding="utf-8")
    doc.write_pdf(a.out)
    print("作成: %s（%dページ・本文の文字の大きさ %d%%）" % (a.out, n, round(k * 100)))
    if not a.no_open:
        print("PDFを開きました" if open_file(a.out) else "自動で開けませんでした。上のファイルを手で開いてください")


if __name__ == "__main__":
    main()
