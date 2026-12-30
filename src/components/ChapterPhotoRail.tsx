"use client";

import { useEffect, useRef } from "react";
import type { ChapterPhoto } from "@data/companies";

type Group = { chapterId: string; photos: ChapterPhoto[] };

const GAP = 24; // 写真のまとまり同士の最小のすき間（px）

// 記事ページの右側の欄（企業情報の下）に、章ごとの写真を欄の幅いっぱいで縦に並べる（パソコンのみ）。
// 各まとまりは、その章の見出しの高さに合わせて置く。ただし企業情報の下より上や、前のまとまりと重なる位置には置かない
export default function ChapterPhotoRail({ groups }: { groups: Group[] }) {
  const railRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    const layout = () => {
      const items = Array.from(rail.querySelectorAll<HTMLElement>("[data-photo-group]"));
      const railTop = rail.getBoundingClientRect().top;
      let bottom = 0;
      items.forEach((el) => {
        const chapter = document.getElementById(el.dataset.photoGroup ?? "");
        const want = chapter ? chapter.getBoundingClientRect().top - railTop : bottom;
        const top = Math.max(want, bottom === 0 ? 0 : bottom + GAP);
        el.style.top = `${top}px`;
        bottom = top + el.offsetHeight;
      });
      rail.style.height = `${bottom}px`;
    };

    layout();
    // 画像・文字の読み込みや画面幅の変化で章の位置が変わるので、そのたびに並べ直す
    const ro = new ResizeObserver(layout);
    ro.observe(document.body);
    window.addEventListener("load", layout);
    return () => {
      ro.disconnect();
      window.removeEventListener("load", layout);
    };
  }, []);

  return (
    <div ref={railRef} className="relative hidden lg:block">
      {groups.map((g) => (
        <div key={g.chapterId} data-photo-group={g.chapterId} className="absolute left-0 right-0 grid grid-cols-1 gap-5">
          {g.photos.map((photo, pi) => (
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
      ))}
    </div>
  );
}
