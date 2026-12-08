# Bizrea サイト（bizrea.net）

このリポジトリは Bizrea の公式サイト（Next.js）。掲載企業のデータは `data/companies.ts` に入っている。

## 「Bizreaの更新をしたい」と言われたら

スキル `bizrea-update`（`.claude/skills/bizrea-update/SKILL.md`）を使う。
入力テンプレを出して、文字起こしを貼ってもらい、記事・画像・サイト反映まで進める。
**人のOKが出るまで次の段階に進まない。「本番で」と言われるまで push しない。**

## 守ること（全作業共通）

- push は「本番で」と言われた後だけ。手順は `SKILL.md` の「人のOKを取る場所」の下に書いてある：**①今いる枝（政さんは `staging`）に push →②`master` へは、別の作業場（git worktree）に master の最新を出して、今回のコミットだけを cherry-pick して push**
- `staging` と `master` は別の道に分かれている（7月から）。**merge はしない**。master に入れるのは、企業データ・画像・詳細ページの配列だけ。`.claude/` と `CLAUDE.md` は master に入れない
- push 前に `git fetch origin` して、origin が動いていないか確認する。force push はしない
- `review-*` の枝は他の人が使っている。触らない（`staging` は、自分が今いる枝のときだけ使う）
- 鍵・パスワード（FTP など）はこのリポジトリに入れない。政さんのパソコンの `~/.config/` に置く
- 文字起こしにない事実を記事に足さない（詳細は `記事化ルール.md`）
- 画面にウィンドウを出す操作（ブラウザを開く等）は、スキルの手順で決めた場面（ローカル確認）だけ行う

## 補足

- `AGENTS.md` の Next.js に関する注意（このバージョンは従来と違う）も必ず守る
- 初回のみ：`bash .claude/skills/bizrea-update/scripts/setup.sh`（Python の道具・フォント・`npm ci` をまとめて入れる）
