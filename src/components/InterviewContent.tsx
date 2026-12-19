// インタビュー記事の本文（質問と回答）を表示する共通部品。
// 経営者・アスリート・アーティストなど、どのジャンルの記事でも同じ見た目にするため、
// 章の本文（"Q. 質問\n\n回答\n\n回答…"）を受け取り、質問と回答をひとまとまりにして描画する。
import type { ReactNode } from "react";

// 記事ページ専用の配色（ヘッダー・フッターなどサイト全体の色は変えない）
const QA_ACCENT = "#E97832"; // 「Q」とラベルの色
const QA_QUESTION_BG = "#FFF0E5"; // 質問の背景
const QA_TEXT = "#333333"; // 回答の文字色

// 質問の段落の書き方（記事によって表記が揺れている）: 「Q. 」「Q．」「ー」
const QUESTION_PATTERN = /^(?:Q[.．]\s*|ー(?!ー))/;

// 対談形式の記事で、段落頭の話者名（例「ノリさん：」）を太字にするためのパターン
const SPEAKER_PATTERN = /^(.{1,12}さん)：/;

// 本文中の URL をリンクにして表示する（末尾の句読点や閉じ括弧はリンクに含めない）
const URL_PATTERN = /(https?:\/\/[^\s、。）」』]+)/g;
function renderTextWithLinks(text: string): ReactNode[] {
  return text.split(URL_PATTERN).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a
        key={i}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[#2F4C82] underline underline-offset-2 hover:text-accent transition-colors duration-200 break-all"
      >
        {part}
      </a>
    ) : (
      part
    )
  );
}

/** 段落が質問なら、先頭の「Q.」などを除いた質問文を返す。質問でなければ null */
export function questionText(paragraph: string): string | null {
  return QUESTION_PATTERN.test(paragraph) ? paragraph.replace(QUESTION_PATTERN, "").trim() : null;
}

/** 本文の中の質問の数（章をまたいで 01, 02… と通し番号にするために使う） */
export function countQuestions(content: string): number {
  return content.split("\n\n").filter((p) => questionText(p) !== null).length;
}

function QuestionBlock({ number, text }: { number: number; text: string }) {
  return (
    <div
      className="rounded-[6px] px-6 py-5 max-lg:px-4 max-lg:py-4"
      style={{ backgroundColor: QA_QUESTION_BG }}
    >
      <p
        className="text-[11px] font-bold tracking-[0.16em] leading-none mb-3 max-lg:mb-2.5"
        style={{ color: QA_ACCENT }}
      >
        QUESTION {String(number).padStart(2, "0")}
      </p>
      <div className="flex items-start gap-3 max-lg:gap-2.5">
        <span
          aria-hidden="true"
          className="flex-shrink-0 text-[24px] max-lg:text-[21px] font-bold leading-[1.2]"
          style={{ color: QA_ACCENT, fontFamily: "'Noto Serif JP', serif" }}
        >
          Q
        </span>
        <p
          className="text-[17px] max-lg:text-[16px] font-bold leading-[1.7] pt-[1px]"
          style={{ color: QA_TEXT }}
        >
          {renderTextWithLinks(text)}
        </p>
      </div>
    </div>
  );
}

function AnswerParagraph({ paragraph }: { paragraph: string }) {
  // 「※」で始まる段落は注記（取材時点の補足など）として小さく表示
  if (paragraph.startsWith("※")) {
    return <p className="text-[13px] leading-[1.8] text-[#5A5A5A]">{renderTextWithLinks(paragraph)}</p>;
  }
  // 対談形式の聞き手の発言
  if (paragraph.startsWith("——")) {
    return (
      <p className="text-[17px] max-lg:text-[16px] leading-[1.8] font-bold text-[#1B2D4F]">
        {renderTextWithLinks(paragraph)}
      </p>
    );
  }
  const speaker = paragraph.match(SPEAKER_PATTERN);
  return (
    <p className="text-[17px] max-lg:text-[16px] leading-[1.8]" style={{ color: QA_TEXT }}>
      {speaker && <span className="font-bold text-[#1B2D4F]">{speaker[1]}</span>}
      {renderTextWithLinks(speaker ? paragraph.slice(speaker[1].length) : paragraph)}
    </p>
  );
}

/**
 * 章の本文を、質問ごとのまとまり（質問＋回答）に分けて表示する。
 * firstQuestionNumber: この章の最初の質問の番号（記事全体での通し番号）
 */
export default function InterviewContent({
  content,
  firstQuestionNumber,
}: {
  content: string;
  firstQuestionNumber: number;
}) {
  // 段落を「質問から始まるまとまり」に分ける（質問の前に地の文があれば、それだけのまとまりにする）
  const groups: { question: string | null; answers: string[] }[] = [];
  for (const paragraph of content.split("\n\n")) {
    const q = questionText(paragraph);
    if (q !== null || groups.length === 0) groups.push({ question: q, answers: [] });
    if (q === null) groups[groups.length - 1].answers.push(paragraph);
  }

  let number = firstQuestionNumber;
  return (
    <div className="space-y-12 max-lg:space-y-10">
      {groups.map((g, gi) => (
        <div key={gi}>
          {g.question !== null && <QuestionBlock number={number++} text={g.question} />}
          {g.answers.length > 0 && (
            <div className={`space-y-[1.2em] ${g.question !== null ? "mt-7 max-lg:mt-6" : ""}`}>
              {g.answers.map((p, pi) => (
                <AnswerParagraph key={pi} paragraph={p} />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
