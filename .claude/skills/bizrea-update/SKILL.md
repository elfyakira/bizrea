---
name: bizrea-update
description: Bizreaの掲載企業の追加・更新（インタビュー文字起こしから記事化、画像、サイト反映）。「Bizreaの更新をしたい」「掲載企業を追加したい」「インタビューを記事にしたい」「文字起こしを貼る」と言われたら使う。
---

# Bizrea 更新（掲載企業の追加）

文字起こしから記事をつくり、サイトに反映するまでを進める。**人が見てOKを出すまで、次の段階に進まない。**

## 状態（試作段階）

- できる：入力テンプレ、要点メモ、記事化、`companies.ts` への追加、確認（リポジトリの場所に合わせて2通り。「確認のしかた」参照）、人物の切り抜き、TOPカード画像、紙面PDF（インタビュー型）
- まだ：紙面PDFの対談型、写真の自動選び（どの写真をどこに置くかは人が決める）、共通の10問
- **初回だけ**：`bash .claude/skills/bizrea-update/scripts/setup.sh` を実行する（Python の道具・フォント・切り抜きに必要なものを入れる）。以降のスクリプトは `~/.venvs/bizrea/bin/python` で動かす

## 最初にやること

1. `入力テンプレ.md` の中身をそのまま出して、「埋めてください。文字起こしはその下に貼るか、ファイルのパスを教えてください」と伝える
2. 返ってきた入力を読み、**必須項目**（正式社名・話者の呼び方・型・文字起こし）が欠けていたら聞き返す。任意項目は空でも進める
3. 文字起こしが長くても、貼り付けが短く畳まれて見えるだけで中身は届く。そのまま読む

## 人のOKを取る場所（2回）

確認は**まとめて2回だけ**にする。回数を増やさない。

| 段階 | 僕（Claude）がやること | 人がやること |
|---|---|---|
| 1. 記事 | 記事を書く → **根拠の照合**（別のエージェントで1文ずつ。記事化ルール参照）→ 要点メモと記事を**一緒に**出す。要点メモの末尾に「変更の一覧」（省略・言い換え・選んだ語・修正）を**全件**と、根拠照合の結果を付ける | 読んで OK か「直して」 |
| 2. 画像・サイトでの確認 | 画像（TOPカード等）を用意し、`companies.ts` に追加 → 型の確認 → 「確認のしかた」で、サイトの実際の表示をブラウザで自動で開く | 画面で記事・画像・カードをまとめて見て OK か「直して」 |

**master への push は、「本番で」と言われるまでしない。** 言われたら、次の順で進める（確認用サーバーを起動していたら、先に `scripts/preview.sh stop` で止める）。

**① 今いる枝に commit して push する**（政さんの環境なら `staging`。確認のために push 済みなら、不要）。`git fetch origin` して、origin の同じ枝が作業開始時から動いていないか確認する（動いていたら取り込み直して確認し直す）。

**② master へ反映する。`staging` と `master` は7月から別の道に分かれているので、merge はしない。今回のコミットだけを cherry-pick する。**

```
git fetch origin
W=$(mktemp -d); git worktree add --detach "$W" origin/master    # master の最新を、別の作業場に出す
cd "$W"
git cherry-pick <今回のコミット>…                              # 今回の企業の追加・修正のコミットだけ
git diff --stat origin/master HEAD                              # 変更ファイルを確認する
```

- **確認**：変更ファイルが、`data/companies.ts`、`public/images/` の下、`src/app/cases/[slug]/page.tsx` のどれかだけであること。**ほかのファイルが混ざっていたら、push せず止めて人に聞く**（`.claude/` や `CLAUDE.md` は master に入れない）
- cherry-pick で衝突したら、止めて人に伝える。勝手に解決しない
- 問題なければ `git push origin HEAD:master`。push のあと、`cd` で元に戻り `git worktree remove "$W"` で作業場を片付ける
- 「本番で」という言葉が、master への反映のOK。追加では聞かない。push したら、何を反映したか（コミットとファイル）を短く報告する
- force push はしない。push が拒否されたら（origin/master が動いた）、`git fetch` して作業場の cherry-pick をやり直す

## 記事化

`記事化ルール.md`（守ること・禁止・整え方・聞き取りが怪しい所の扱い）と `型.md`（インタビュー型／対談型の違い）を必ず読んでから書く。
質問は `質問.md` に共通の質問が書いてあれば、それに合わせる。まだ空なら、文字起こしの質問をそのまま整えて使う。

## 画像・紙面PDF

以降、`PY=~/.venvs/bizrea/bin/python`、`S=.claude/skills/bizrea-update/scripts` とする。

1. **人物の切り抜き**（背景を消した透過PNG）
   `$PY $S/cutout.py 写真 /tmp/person.png [--crop 0.2,0,0.9,1]`
   横長の写真から人物だけ取り出すときは `--crop`（左,上,右,下の割合）。初回はモデルのダウンロードで数分かかる
2. **TOPカード**（`public/images/presidents/cards/<id>.png`）
   `$PY $S/make_card.py --photo 写真または切り抜き --out public/images/presidents/cards/<id>.png --lines "1行目|2行目|3行目" --accent "色を付ける言葉" --org "団体名" --name "名前" [--color "#42a5d6"] [--top 40 --fit-bottom]`
   見出しは**話者の発言そのまま**から選び、折り返しは `|` で区切る（1行8文字以内、3行まで）。胸までの写真は `--top 40 --fit-bottom`
3. **紙面PDF**（インタビュー型）
   `$PY $S/make_magazine.py --id <id> --photo 切り抜き.png --person-auto --headline "…|…|…" --accent "…" --profile "…" --overview-head "…" --overview-text "…" --pages 6 --out 出力.pdf`
   - 表紙の見出し・PROFILE・会社概要の文は、**文字起こしにある事実だけ**で書く（記事化ルールと同じ約束）
   - 本文の文字の大きさは、`--pages` のページ数に収まる最大のサイズを自動で探す
   - 本文の写真は `--body-photos "パス@何問目のあと" …`、会社概要の写真は `--overview-photo パス`
   - AI生成の仮画像を使うときは、必ず `--caption "※仮画像（AI生成）"` を付ける
   - **色**は、誌面の青（既定 `#0065eb`）か、企業の希望色（`--color`）
4. **できあがったPDFは自動で開く**（人が見て OK を取る＝段階2）。開きたくない時（テストなど）だけ `--no-open`

AI画像の生成は**任意**。専用の設定（画像生成のAPI）がある環境でだけ使う。実在の人物に似せない、文字を入れない、一般的な場面にする。

## サイトへの追加

`追加チェックリスト.md` の手順に従う。1社の追加で触る場所は4か所（企業データ・トップの並び順・画像・詳細ページの配列）。

## 確認のしかた（リポジトリの場所で2通り）

どちらでも、**型の確認 `npx tsc --noEmit` を先に通す**（エラーが出たら直してから）。

**A. リポジトリが WSL の中（`/home/...`）のとき：ローカルのサイトを起動して開く**

```
.claude/skills/bizrea-update/scripts/preview.sh start <企業id>   # 起動してブラウザで開く
.claude/skills/bizrea-update/scripts/preview.sh stop             # 止める
```

**B. リポジトリが Windows のドライブ（`/mnt/c/...`）のとき（政さんの環境）：staging のプレビューで確認する**

- **WSL から `next dev` を起動しない**。Windows 側の `npm run dev` と `.next` が混ざって壊れた前例がある（2026-10-07）。`preview.sh` も、この場所では起動せずに止まる
- 代わりに、**今いる枝（`staging`）に commit して push** し、Vercel の **staging プレビューURL** を、ブラウザで自動で開く（`cmd.exe /c start "" "<URL>"`）。プレビューのビルドが終わるまで、少し待つ
- プレビューURLが分からないときは、人に聞く（初回だけ。聞いたらメモに残す）
- **これは確認のための push で、master には出ない**。master への反映は、「本番で」のあとだけ（下の手順）

PDF は、どちらの場合も、作ったら自動で開く。

## 本番へ出すとき

「本番で」と言われたら、CLAUDE.md の「守ること」に従う（fetchして先頭を確認、forceしない）。
