#!/usr/bin/env python3
"""記事の各文が、文字起こしにどれくらい書いてあるかを測る簡易チェッカー。

文の中の漢字・カタカナの言葉（「高齢者」「資金繰り」など）が、文字起こしに出てくる割合を見る。
割合が低い文は「根拠が薄い（足された可能性）」として出す。

★これは粗い目安。足された文が、文字起こしにある言葉の組み合わせでできていると通ってしまう。
  必ず、別のエージェントによる1文ずつの根拠照合（記事化ルール.md「根拠の照合」）と併用する。

使い方:
  check_grounding.py --transcript 文字起こし.txt --article 記事.txt [--fix "気迫=希薄,監視=関心"] [--threshold 0.6]
  check_grounding.py --transcript 文字起こし.txt --id <企業id> [--data data/companies.ts]

  --article  記事の本文（テキスト）。「Q.」「Q1」で始まる行は質問として除く
  --id       companies.ts の企業の記事（chapters）を読む
  --fix      文字起こしの聞き間違いの修正（「誤=正」をカンマ区切り）。記事側が正しく直している語を合わせる
"""
import argparse, json, re
from pathlib import Path

TOK = re.compile(r"[一-鿿゠-ヿー]{2,}")


def sentences(text):
    out = []
    for s in re.split(r"(?<=[。！？])", text):
        s = s.strip()
        if len(s) >= 10:
            out.append(s)
    return out


def article_from_ts(data_path, cid):
    s = Path(data_path).read_text(encoding="utf-8")
    i = s.index('id: "%s"' % cid)
    i = s.rfind("\n  {", 0, i)
    j = s.index("\n  },\n", i)
    b = s[i:j]
    ch = re.search(r"\n    chapters: \[(.*?)\n    \],", b, re.S).group(1)
    items = re.findall(r'title: "(?:[^"\\]|\\.)*",\s*content: "((?:[^"\\]|\\.)*)"', ch)
    return "\n\n".join(json.loads('"%s"' % c) for c in items)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--transcript", required=True)
    ap.add_argument("--article", default="")
    ap.add_argument("--id", default="")
    ap.add_argument("--data", default=str(Path(__file__).resolve().parents[4] / "data" / "companies.ts"))
    ap.add_argument("--fix", default="")
    ap.add_argument("--threshold", type=float, default=0.6)
    a = ap.parse_args()

    T = Path(a.transcript).read_text(encoding="utf-8")
    for pair in [x for x in a.fix.split(",") if "=" in x]:
        k, v = pair.split("=", 1)
        T = T.replace(k, v)
    T = re.sub(r"\s+", "", T)

    text = Path(a.article).read_text(encoding="utf-8") if a.article else article_from_ts(a.data, a.id)
    paras = [p for p in re.split(r"\n\s*\n", text) if p.strip() and not re.match(r"\s*Q[\.\d０-９]", p)]
    sents = [s for p in paras for s in sentences(p)]

    judged, flagged = 0, []
    for s in sents:
        toks = [t for t in TOK.findall(s) if t not in ("私", "僕")]
        if len(toks) < 2:
            continue
        judged += 1
        miss = [t for t in toks if t not in T]
        score = (len(toks) - len(miss)) / len(toks)
        if score < a.threshold:
            flagged.append((score, s, miss))

    chars = sum(len(s) for s in sents)
    print("文字起こし %d字／記事の回答 %d文（%d字）／判定できた %d文／根拠が薄い文 %d文" % (len(T), len(sents), chars, judged, len(flagged)))
    if chars > len(T):
        print("★ 記事の回答部分が、文字起こし全体より長い。足されている可能性が高い")
    for score, s, miss in flagged:
        print("  [%.2f] %s…  ←文字起こしに無い語: %s" % (score, s[:60], miss[:5]))


if __name__ == "__main__":
    main()
