# Bizrea サイト（bizrea.net）

このリポジトリは Bizrea の公式サイト（Next.js）。掲載企業のデータは `data/companies.ts` に入っている。

## 「Bizreaの更新をしたい」と言われたら

スキル `bizrea-update`（`.claude/skills/bizrea-update/SKILL.md`）を使う。
入力テンプレを出して、文字起こしを貼ってもらい、記事・画像・サイト反映まで進める。
**人のOKが出るまで次の段階に進まない。本番（master）には「本番で」と言われるまで push しない。**

## 守ること（全作業共通）

- 本番の枝は `master`。pushするのは「本番で」と言われた後だけ。push前に `git fetch` して、`origin/master` が自分の作業開始時から動いていないか確認する。動いていたら取り込み直してから確認し直す
- force push はしない
- `staging`・`review-*` の枝は他の人が使っている。触らない
- 鍵・パスワード（FTP など）はこのリポジトリに入れない。政さんのパソコンの `~/.config/` に置く
- 文字起こしにない事実を記事に足さない（詳細は `記事化ルール.md`）
- 画面にウィンドウを出す操作（ブラウザを開く等）は、スキルの手順で決めた場面（ローカル確認）だけ行う

## 補足

- `AGENTS.md` の Next.js に関する注意（このバージョンは従来と違う）も必ず守る
- 初回のみ：`bash .claude/skills/bizrea-update/scripts/setup.sh`（Python の道具・フォント・`npm ci` をまとめて入れる）
