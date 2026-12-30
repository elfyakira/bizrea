import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { companies, getCompanyById, type Company, type ChapterPhoto } from "@data/companies";
import CaseTabs from "@/components/CaseTabs";
import CaseTabText from "@/components/CaseTabText";
import InterviewContent, { countQuestions } from "@/components/InterviewContent";
import ChapterPhotoRail from "@/components/ChapterPhotoRail";
import { pageMetadata, SITE_URL } from "@/lib/seo";

// 企業情報でアイコン表示する SNS
const SNS_ICONS = [
  { name: "Instagram", pattern: /^https?:\/\/(www\.)?instagram\.com\//, icon: "/images/icons/instagram.svg" },
  { name: "X", pattern: /^https?:\/\/(www\.)?(x|twitter)\.com\//, icon: "/images/icons/x.svg" },
  { name: "Facebook", pattern: /^https?:\/\/(www\.)?facebook\.com\//, icon: "/images/icons/facebook.svg" },
  { name: "YouTube", pattern: /^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//, icon: "/images/icons/youtube.svg" },
  { name: "TikTok", pattern: /^https?:\/\/(www\.)?tiktok\.com\//, icon: "/images/icons/tiktok.svg" },
  { name: "Threads", pattern: /^https?:\/\/(www\.)?threads\.(net|com)\//, icon: "/images/icons/threads.svg" },
  { name: "note", pattern: /^https?:\/\/note\.com\//, icon: "/images/icons/note.svg" },
];

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateStaticParams() {
  return companies.filter((c) => !c.hidden).map((c) => ({ slug: c.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const company = getCompanyById(slug);
  if (!company) return {};
  return pageMetadata({
    title: interviewTitle(company),
    description: `${company.name}の社長インタビュー。${company.catchphrase} ${company.desc}`,
    path: `/cases/${company.id}`,
    image: ogImage(company),
    type: "article",
  });
}

// 検索結果・SNSで「どの会社の誰の話か」が分かるよう、社名と代表者名をタイトルに入れる
function interviewTitle(company: Company) {
  return `${company.name} ${company.president} インタビュー`;
}

function ogImage(company: Company) {
  return company.image || company.presidentImage || company.listImage || company.heroImage || undefined;
}

// 記事・掲載企業・パンくずの構造化データ（検索エンジンとAIが記事の中身を理解するため）
function buildJsonLd(company: Company) {
  const url = `${SITE_URL}/cases/${company.id}`;
  const image = ogImage(company);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline: interviewTitle(company),
        description: company.leadText || company.desc,
        url,
        mainEntityOfPage: url,
        image: image ? `${SITE_URL}${image}` : undefined,
        inLanguage: "ja",
        articleSection: company.industry,
        author: { "@id": `${SITE_URL}/#organization` },
        publisher: { "@id": `${SITE_URL}/#organization` },
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: {
          "@type": "Organization",
          name: company.name,
          url: company.url || undefined,
          description: company.business || company.desc,
          address: company.address
            ? { "@type": "PostalAddress", streetAddress: company.address, addressCountry: "JP" }
            : undefined,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "ホーム", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: company.name, item: url },
        ],
      },
    ],
  };
}

const regionColors: Record<string, string> = {
  "愛知県": "bg-[#3B82A0] text-white",
  "岐阜県": "bg-[#6B8E5B] text-white",
  "三重県": "bg-[#A07B3B] text-white",
};
const industryColors: Record<string, string> = {
  "製造業": "bg-[#E67635] text-white",
  "建設業": "bg-[#4A7B8C] text-white",
  "物流業": "bg-[#7B6B8E] text-white",
  "食品製造業": "bg-[#C4784A] text-white",
  "IT・通信業": "bg-[#5B7ABF] text-white",
  "採用支援": "bg-[#3B8C6E] text-white",
  "農業": "bg-[#5C8A3A] text-white",
  "飲食業": "bg-[#C0453B] text-white",
};

// 詳細ページの見出しだけ、一覧カードとは別の表記にする企業
const HERO_TITLES: Record<string, string> = {
  nobodyknows: "nobodyknows＋",
  "nagoya-okoshi-honda": "でらっくす・ボーイズ",
  "nagoya-okoshi-yoshihara": "でらっくす・ボーイズ",
  "nagoya-okoshi-hiramatsu": "でらっくす・ボーイズ",
  "nagoya-okoshi-tamura": "でらっくす・ボーイズ",
  "nagoya-okoshi-tsujimoto": "でらっくす・ボーイズ",
};

export default async function CaseDetailPage({ params }: Props) {
  const { slug } = await params;
  const company = getCompanyById(slug);
  if (!company || company.hidden) notFound();

  const regionClass = regionColors[company.region] || "bg-[#888888] text-white";
  const industryClass = industryColors[company.industry] || "bg-[#888888] text-white";

  // 章ごとの写真を、パソコンでは右側の欄（企業情報の下）に並べる記事か（タブのある記事は対象外。章の下に出す）
  const useChapterPhotoRail = !company.personTabs?.length && company.chapters.some((c) => c.photos?.length);

  // 応募ボタンを非表示にする企業
  const hideApplyButton = ["lanchester-kasugai", "vital-core-yamanaka", "saboharu", "p-loco-kobayashi", "p-loco-sasaki", "pisaqua", "nukumori-no-izumi", "tyk-promotion", "sugiura-hatsujo", "takaharu", "sorairo", "prelune", "paluu", "kiso", "norida-garden", "vital-core", "scrum", "hapikura", "mainichi-shukatsu", "nobodyknows", "herbzen-eva", "nagoya-hs-soccer", "kasugai-okashina", "prizeout", "waon", "teara", "flytop", "aisei", "honic", "ainochikara", "kotomari-shihoshoshi", "nagoya-okoshi-honda", "nagoya-okoshi-yoshihara", "nagoya-okoshi-hiramatsu", "nagoya-okoshi-tamura", "nagoya-okoshi-tsujimoto", "naano", "suenaga-kei", "kasugai-shodo", "motherhood", "suzuki-hiroyuki", "egao-dagashiya", "tanaka-kosei", "herbzen-eva-2", "kanryo-daiko-kanta", "kanryo-daiko-ryota", "bilog", "movelife", "ito-anna", "gambader", "fukuda-planning"].includes(company.id);

  // 問い合わせボタンを非表示にする企業
  const hideContactButton = ["aisei", "sorairo", "p-loco-kobayashi", "p-loco-sasaki", "nagoya-okoshi-honda", "nagoya-okoshi-yoshihara", "nagoya-okoshi-hiramatsu", "nagoya-okoshi-tamura", "nagoya-okoshi-tsujimoto", "kotomari-shihoshoshi"].includes(company.id);

  // 問い合わせボタンの遷移先をお問い合わせフォームにする企業
  const contactToForm = ["paluu", "sorairo", "aisei"].includes(company.id);
  const contactHref = contactToForm ? "/contact" : company.contactUrl || company.url || "#";
  const contactTarget = contactToForm ? undefined : "_blank";

  // 問い合わせボタンの一覧。contactLinks があればその数だけ（ホームページ・Instagram など）、なければ従来の1つ
  const contactButtons = company.contactLinks?.length
    ? company.contactLinks.map((l) => ({ label: l.label, href: l.url, target: "_blank" as string | undefined }))
    : [{ label: "この企業に問い合わせする", href: contactHref, target: contactTarget }];

  const contactButton = (
    <>
      {contactButtons.map((b) => (
        <a
          key={b.href}
          href={b.href}
          target={b.target}
          rel="noopener noreferrer"
          className="block text-center bg-[#1B2D4F] text-white text-[14px] font-bold py-3.5 rounded-[4px] hover:bg-[#152440] transition-colors duration-200"
        >
          {b.label}
        </a>
      ))}
    </>
  );

  // 応募ボタンの遷移先をお問い合わせフォームにする企業
  const applyToForm = ([] as string[]).includes(company.id);
  const applyHref = applyToForm ? "/contact" : company.recruitmentUrl || "#";
  const applyTarget = applyToForm ? undefined : "_blank";

  // 企業情報の値が SNS の URL だけ（改行区切りで複数可）なら、アイコン表示用に分解して返す
  const snsLinks = (value: string) => {
    const links = value.split("\n").map((url) => {
      const sns = SNS_ICONS.find((s) => s.pattern.test(url));
      return sns ? { url, name: sns.name, icon: sns.icon } : null;
    });
    return links.every(Boolean) ? (links as { url: string; name: string; icon: string }[]) : null;
  };

  // サイドバーの情報ボックス（企業情報 / 人物のプロフィール）
  const renderInfoBox = (title: string, rows: { label: string; value: string }[], owner = `${company.name} 公式`) => (
    <div className="bg-white rounded-[4px] p-6 shadow-sm">
      <h3 className="text-[14px] font-bold text-[#222222] mb-4">{title}</h3>
      <table className="w-full">
        <tbody>
          {rows.map((info, i) => (
            <tr key={i} className="border-b border-[#E0DDD8] last:border-b-0">
              <td className="py-2.5 text-[12px] text-[#5A5A5A] w-[30%] align-top">
                {info.label}
              </td>
              <td className="py-2.5 text-[12px] text-[#222222] whitespace-pre-line">
                {/* SNS の URL（改行区切りで複数可）はアイコン、それ以外の http から始まる値（URL など）は文字のリンクにする */}
                {snsLinks(info.value) ? (
                  <div className="flex items-center gap-3">
                    {snsLinks(info.value)!.map(({ url, name, icon }) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${owner}${name}`}
                        className="block hover:opacity-80 transition-opacity duration-200"
                      >
                        <img className="block w-7 h-7" src={icon} alt="" width={28} height={28} />
                      </a>
                    ))}
                  </div>
                ) : /^https?:\/\//.test(info.value) ? (
                  <a
                    href={info.value}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-accent hover:underline underline-offset-4 break-all"
                  >
                    {info.value}
                  </a>
                ) : (
                  info.value
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  type ArticleSource = {
    personName?: string;
    personRole?: string;
    personCatchphrase?: string;
    image: string;
    imagePosition?: string;
    videoUrl?: string;
    videoId: string;
    chapters: { title: string; content: string; photos?: ChapterPhoto[] }[];
    quotes: string[];
    photos: { src: string; caption: string }[];
  };

  // 記事本文（動画/写真＋チャプター＋ボタン）。タブがある企業は人数分描画する
  const renderArticle = (src: ArticleSource, idPrefix: string) => (
    <>
          {/* タブ内の見出し（人物ごとのキャッチコピー。役職・名前はヒーローに表示） */}
          {src.personCatchphrase && (
            <div className="mb-6 max-lg:mb-4">
              <p
                className="text-[24px] max-lg:text-[19px] font-medium text-[#1B2D4F] leading-[1.5]"
                style={{ fontFamily: "'Noto Serif JP', serif" }}
              >
                {src.personCatchphrase}
              </p>
            </div>
          )}

          {/* 動画 / ヒーロー画像 */}
          <div className="relative w-full aspect-video rounded-[4px] overflow-hidden bg-[#1B2D4F] shadow-sm">
            {src.videoUrl ? (
              <video
                className="absolute inset-0 w-full h-full object-cover"
                src={src.videoUrl}
                poster={src.image || undefined}
                controls
                playsInline
                preload="metadata"
              />
            ) : src.videoId ? (
              <>
                <div
                  className="absolute inset-0 bg-cover bg-center"
                  style={{ backgroundImage: `url('${src.image}')` }}
                />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-20 h-20 max-lg:w-14 max-lg:h-14 bg-white/90 rounded-full flex items-center justify-center shadow-lg cursor-pointer hover:bg-white hover:scale-110 transition-all duration-200">
                    <svg className="w-8 h-8 max-lg:w-6 max-lg:h-6 text-accent ml-1" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                </div>
              </>
            ) : src.image ? (
              <img
                className="absolute inset-0 w-full h-full object-cover"
                style={{ objectPosition: src.imagePosition ?? "center 35%" }}
                src={src.image}
                alt={`${company.name} ${company.president}`}
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white/80">
                <svg className="w-12 h-12 max-lg:w-10 max-lg:h-10 mb-3 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                <p className="text-[15px] max-lg:text-[13px] font-medium tracking-wider">動画準備中</p>
              </div>
            )}
          </div>

          {/* インタビュー記事 */}
          <div className="mt-12 max-lg:mt-8 bg-white rounded-[4px] p-8 max-lg:p-5 shadow-sm">
            {/* チャプター目次 */}
            {src.chapters.length > 1 && (
              <nav className="mb-10 max-lg:mb-8 border border-[#E0DDD8] rounded-[4px] p-5 max-lg:p-4 bg-[#F6F4F1]">
                <p className="text-[13px] font-bold text-[#5A5A5A] mb-3">チャプターを選んで見る</p>
                <ol className="space-y-2">
                  {src.chapters.map((chapter, ci) => (
                    <li key={ci}>
                      <a
                        href={`#${idPrefix}chapter-${ci}`}
                        className="flex items-start gap-2 text-[14px] max-lg:text-[13px] text-[#222222] hover:text-accent transition-colors"
                      >
                        <span className="text-accent font-medium flex-shrink-0">{ci + 1}.</span>
                        {chapter.title}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}

            {src.chapters.map((chapter, ci) => (
              <div key={ci}>
                {ci > 0 && src.photos[ci - 1] && (
                  <div className="my-10 max-lg:my-6">
                    <div
                      className="w-full aspect-[3/2] bg-[#E0DDD8] bg-cover bg-center rounded-[4px]"
                      style={{ backgroundImage: `url('${src.photos[ci - 1].src}')` }}
                    />
                    <p className="mt-2 text-[13px] text-[#5A5A5A]">
                      {src.photos[ci - 1].caption}
                    </p>
                  </div>
                )}

                <h2 id={`${idPrefix}chapter-${ci}`} className={`text-[22px] max-lg:text-[19px] font-bold text-[#222222] leading-[1.5] mb-6 max-lg:mb-5 scroll-mt-28 ${ci > 0 ? "mt-16 max-lg:mt-12" : ""}`}>
                  {chapter.title}
                </h2>

                <InterviewContent
                  content={chapter.content}
                  firstQuestionNumber={
                    1 + src.chapters.slice(0, ci).reduce((n, c) => n + countQuestions(c.content), 0)
                  }
                />

                {/* 章の写真：スマホでは文章の下に2列で並べる（パソコンでは右側の欄に ChapterPhotoRail で並べる）。枠の大きさはすべて同じ */}
                {chapter.photos && chapter.photos.length > 0 && (
                  <div className={`grid grid-cols-2 gap-3 mt-6 ${useChapterPhotoRail ? "lg:hidden" : ""}`}>
                    {chapter.photos.map((photo, pi) => (
                      <div key={pi} className="aspect-square rounded-[4px] overflow-hidden bg-white shadow-sm">
                        <img
                          className={`w-full h-full ${photo.fit === "contain" ? "object-contain" : "object-cover"}`}
                          src={photo.src}
                          alt={photo.alt}
                          loading="lazy"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {src.quotes[ci] && (
                  <blockquote className="my-10 max-lg:my-6 border-l-[3px] border-accent pl-6">
                    <p
                      className="text-[20px] max-lg:text-[17px] leading-[1.7] text-[#1B2D4F]"
                      style={{ fontFamily: "'Noto Serif JP', serif" }}
                    >
                      &ldquo;{src.quotes[ci]}&rdquo;
                    </p>
                  </blockquote>
                )}
              </div>
            ))}

            {src.photos.length > 0 && (
              <div className="mt-10 max-lg:mt-6">
                <div
                  className="w-full aspect-[3/2] bg-[#E0DDD8] bg-cover bg-center rounded-[4px]"
                  style={{ backgroundImage: `url('${src.photos[src.photos.length - 1].src}')` }}
                />
                <p className="mt-2 text-[13px] text-[#5A5A5A]">
                  {src.photos[src.photos.length - 1].caption}
                </p>
              </div>
            )}

            {/* 企業への問い合わせ・応募ボタン */}
            {(!hideContactButton || !hideApplyButton) && (
            <div className="mt-14 max-lg:mt-10 flex max-lg:flex-col gap-4">
              {!hideContactButton && contactButtons.map((b) => (
                <a
                  key={b.href}
                  href={b.href}
                  target={b.target}
                  rel="noopener noreferrer"
                  className="flex-1 text-center bg-[#1B2D4F] text-white text-[15px] font-bold py-4 rounded-[4px] hover:bg-[#152440] transition-colors duration-200"
                >
                  {b.label}
                </a>
              ))}
              {!hideApplyButton && (
                <a
                  href={applyHref}
                  target={applyTarget}
                  rel="noopener noreferrer"
                  className="flex-1 text-center bg-accent text-white text-[15px] font-bold py-4 rounded-[4px] hover:bg-accent-dark transition-colors duration-200"
                >
                  この企業に応募する
                </a>
              )}
            </div>
            )}
          </div>
    </>
  );

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildJsonLd(company)) }}
      />
      {/* ===== ヒーロー ===== */}
      <section className="relative pt-32 pb-16 max-lg:pt-24 max-lg:pb-10 overflow-hidden">
        <div className="absolute inset-0 bg-[#1B2D4F]">
          {company.heroImage && (
            <div
              className="absolute inset-0 bg-cover opacity-25"
              style={{ backgroundImage: `url('${company.heroImage}')`, backgroundPosition: "center 35%" }}
            />
          )}
        </div>
        <div className="relative z-10 max-w-[1200px] mx-auto px-6 lg:px-10">
          <div className="flex gap-2 mb-4">
            <span className={`text-[11px] font-medium rounded-sm px-2.5 py-1 ${regionClass}`}>
              {company.region}
            </span>
            <span className={`text-[11px] font-medium rounded-sm px-2.5 py-1 ${industryClass}`}>
              {company.industry}
            </span>
          </div>
          <h1
            className="text-[36px] max-lg:text-[24px] font-medium text-white leading-[1.4]"
            style={{ fontFamily: "'Noto Serif JP', serif" }}
          >
            {HERO_TITLES[company.id] ?? company.name}
          </h1>
          {company.affiliation && (company.affiliationAsTitle ? (
            <p
              className="text-[36px] max-lg:text-[24px] font-medium text-white leading-[1.4]"
              style={{ fontFamily: "'Noto Serif JP', serif" }}
            >
              {company.affiliation}
            </p>
          ) : (
            <p className="mt-2 text-[15px] max-lg:text-[13px] text-white/70">
              {company.affiliation}
            </p>
          ))}
          <p className="mt-3 text-[18px] max-lg:text-[15px] text-white/80">
            {company.personTabs && company.personTabs.length > 0 ? (
              <CaseTabText
                items={company.personTabs.map(
                  (t) => [t.personRole, t.personName].filter(Boolean).join("　") || company.president
                )}
              />
            ) : (
              company.president
            )}
          </p>
          {company.catchphrase && (
            <p className="mt-5 text-[20px] max-lg:text-[16px] text-white/90 leading-[1.6]"
              style={{ fontFamily: "'Noto Serif JP', serif" }}
            >
              {company.catchphrase}
            </p>
          )}
        </div>
      </section>

      {/* ===== メインコンテンツ: 2カラム（格子背景） ===== */}
      <section className="relative py-16 max-lg:py-10 bg-white overflow-hidden">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `
              linear-gradient(to right, rgba(27,45,79,0.06) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(27,45,79,0.06) 1px, transparent 1px)
            `,
            backgroundSize: "60px 60px",
          }}
        />
        <div className="relative z-10 max-w-[1200px] mx-auto px-6 lg:px-10 lg:flex lg:gap-10">

          {/* ===== 左カラム ===== */}
          <div className="lg:flex-1 min-w-0">
            {company.personTabs && company.personTabs.length > 0 ? (
              <CaseTabs
                labels={company.personTabs.map((t) => t.label)}
                panels={company.personTabs.map((t, ti) =>
                  renderArticle(
                    {
                      personName: t.personName,
                      personRole: t.personRole,
                      personCatchphrase: t.personCatchphrase,
                      image: t.image ?? "",
                      imagePosition: t.imagePosition,
                      videoUrl: t.videoUrl,
                      videoId: "",
                      chapters: t.chapters ?? [],
                      quotes: t.quotes ?? [],
                      photos: t.photos ?? [],
                    },
                    `t${ti}-`
                  )
                )}
              />
            ) : (
              renderArticle(company, "")
            )}
          </div>

          {/* ===== 右カラム: サイドバー ===== */}
          <aside className="lg:w-[340px] flex-shrink-0 max-lg:mt-10">
            {/* 章の写真を右側の欄に並べる記事は、写真と重ならないよう欄をスクロールに追従させない */}
            <div className={`${useChapterPhotoRail ? "" : "lg:sticky lg:top-28 "}space-y-6`}>
              {/* リード文（リード文も公開日もない企業は枠ごと出さない） */}
              {(company.leadText || company.interviewDate) && (
              <div className="bg-white rounded-[4px] p-6 shadow-sm">
                {company.leadText && (
                <p className="text-[14px] leading-[1.9] text-[#222222]">
                  {company.leadText}
                </p>
                )}
                {company.interviewDate && (
                  <p className="mt-4 text-[12px] text-[#5A5A5A]">
                    公開日: {company.interviewDate}
                  </p>
                )}
              </div>
              )}

              {/* 問い合わせ・応募ボタン */}
              {(!hideContactButton || !hideApplyButton) && (
              <div className="flex flex-col gap-3">
                {!hideContactButton && contactButton}
                {!hideApplyButton && (
                  <a
                    href={applyHref}
                    target={applyTarget}
                    rel="noopener noreferrer"
                    className="text-center bg-accent text-white text-[14px] font-bold py-3.5 rounded-[4px] hover:bg-accent-dark transition-colors duration-200"
                  >
                    この企業に応募する
                  </a>
                )}
              </div>
              )}

              {/* 企業情報（タブがある企業は、プロフィールのある人物のタブでプロフィールに切り替える。showCompanyInfo なら企業情報・問い合わせボタンの下にプロフィールを出す） */}
              {company.personTabs && company.personTabs.length > 0 ? (
                <CaseTabText
                  items={company.personTabs.map((t) =>
                    t.profile ? (
                      t.showCompanyInfo ? (
                        <div className="space-y-6">
                          {renderInfoBox("企業情報", company.companyInfo)}
                          {company.contactUrl && contactButton}
                          {renderInfoBox("プロフィール", t.profile, `${t.personName} `)}
                        </div>
                      ) : (
                        renderInfoBox("プロフィール", t.profile)
                      )
                    ) : (
                      renderInfoBox("企業情報", company.companyInfo)
                    )
                  )}
                />
              ) : (
                renderInfoBox("企業情報", company.companyInfo)
              )}

              {/* 章ごとの写真（パソコンのみ。各章の高さに合わせて並べる） */}
              {useChapterPhotoRail && (
                <ChapterPhotoRail
                  groups={company.chapters.flatMap((c, ci) =>
                    c.photos?.length ? [{ chapterId: `chapter-${ci}`, photos: c.photos }] : []
                  )}
                />
              )}
            </div>
          </aside>
        </div>
      </section>

      {/* ===== Bizrea掲載CTA ===== */}
      <section className="bg-[#1B2D4F] py-16 max-lg:py-12">
        <div className="max-w-[1200px] mx-auto px-6 lg:px-10 lg:flex lg:items-center lg:gap-16">
          <div className="lg:flex-1">
            <h3 className="text-[20px] max-lg:text-[18px] font-bold text-white">
              Bizreaへの掲載を検討中の方へ
            </h3>
            <p className="mt-2 text-[14px] text-white/70 leading-[1.7]">
              御社の魅力を&ldquo;伝わる形&rdquo;にする方法を、無料でご提案します。
            </p>
            <div className="mt-5">
              <Link
                href="/contact"
                className="inline-block bg-accent text-white text-[15px] font-bold px-8 py-[14px] rounded-[4px] hover:bg-accent-dark transition-colors duration-200"
              >
                無料で相談してみる
              </Link>
            </div>
          </div>
          <div className="hidden lg:block lg:w-[360px] flex-shrink-0">
            <div className="aspect-[4/3] rounded-[4px] overflow-hidden">
              <div
                className="w-full h-full bg-cover bg-center"
                style={{ backgroundImage: "url('/images/cta-image.jpg')" }}
              />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
