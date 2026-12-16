"use client";

import { useState } from "react";
import {
  BarChart3,
  BookOpenCheck,
  BriefcaseBusiness,
  ChevronDown,
  FileCheck2,
  Handshake,
  Landmark,
  Network,
  Plus,
  Scale,
  Target,
} from "lucide-react";

export type TavanaLearningIcon =
  | "briefcase"
  | "file-check"
  | "landmark"
  | "book-check"
  | "handshake"
  | "target"
  | "chart"
  | "scale"
  | "network";

export type TavanaLearningItem = {
  title: string;
  description: string;
  icon: TavanaLearningIcon;
};

export type TavanaFaqItem = {
  question: string;
  answer: string;
  externalLink?: {
    href: string;
    label: string;
  };
};

type PublishedChapter = {
  id: string;
  title: string;
  description: string | null;
  lessonCount: number;
};

const learningIcons = {
  briefcase: BriefcaseBusiness,
  "file-check": FileCheck2,
  landmark: Landmark,
  "book-check": BookOpenCheck,
  handshake: Handshake,
  target: Target,
  chart: BarChart3,
  scale: Scale,
  network: Network,
} satisfies Record<TavanaLearningIcon, typeof BriefcaseBusiness>;

export function TavanaSyllabus({
  items,
  publishedChapters,
}: {
  items: TavanaLearningItem[];
  publishedChapters: PublishedChapter[];
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(0);

  return (
    <div className="mt-12">
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {items.map(({ title, description, icon }, index) => {
          const Icon = learningIcons[icon];
          const isOpen = activeIndex === index;
          const panelId = `tavana-subject-${index}`;
          const buttonId = `tavana-subject-button-${index}`;
          return (
            <li
              key={title}
              className="group rounded-2xl border border-[#017FF0]/15 bg-white transition-colors hover:border-[#017FF0]/50 dark:bg-slate-950"
              onMouseEnter={() => setActiveIndex(index)}
            >
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setActiveIndex(isOpen ? null : index)}
                onFocus={() => setActiveIndex(index)}
                className="flex min-h-24 w-full items-center gap-4 rounded-2xl p-5 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#017FF0] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#017FF0]/9 text-[#017FF0] transition-colors group-hover:bg-[#017FF0] group-hover:text-white">
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <span className="flex-1 font-bold leading-7">{title}</span>
                <Plus
                  aria-hidden="true"
                  className={`h-5 w-5 shrink-0 text-[#017FF0] transition-transform motion-reduce:transition-none ${
                    isOpen ? "rotate-45" : ""
                  }`}
                />
              </button>
              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                aria-hidden={!isOpen}
                className={`grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none ${
                  isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                }`}
              >
                <div className="overflow-hidden">
                  <p className="border-t border-slate-100 px-5 py-4 text-sm leading-7 text-slate-600 dark:border-slate-800 dark:text-slate-300">
                    {description}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {publishedChapters.length > 0 && (
        <aside className="mt-8 rounded-2xl border border-dashed border-[#017FF0]/35 bg-white/70 p-5 dark:bg-slate-950/70">
          <p className="font-bold">سرفصل‌های منتشرشده در برنامه آموزشی</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {publishedChapters.map((chapter) => (
              <li
                key={chapter.id}
                title={chapter.description ?? undefined}
                className="rounded-full bg-[#017FF0]/8 px-4 py-2 text-sm text-slate-700 dark:text-slate-200"
              >
                {chapter.title}
                <span className="mr-2 text-xs text-slate-500">
                  ({chapter.lessonCount.toLocaleString("fa-IR")} درس)
                </span>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}

export function TavanaFaq({ items }: { items: TavanaFaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="border-t border-slate-200 dark:border-slate-800">
      {items.map(({ question, answer, externalLink }, index) => {
        const isOpen = openIndex === index;
        const panelId = `tavana-faq-${index}`;
        const buttonId = `tavana-faq-button-${index}`;
        const answerParts = externalLink
          ? answer.split(externalLink.label)
          : [answer];
        return (
          <article
            key={question}
            className="border-b border-slate-200 dark:border-slate-800"
          >
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : index)}
                className="flex min-h-16 w-full items-center justify-between gap-5 rounded-md py-5 text-right text-base font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#017FF0] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950 sm:text-lg"
              >
                <span>{question}</span>
                <ChevronDown
                  aria-hidden="true"
                  className={`h-5 w-5 shrink-0 text-[#017FF0] transition-transform motion-reduce:transition-none ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              aria-hidden={!isOpen}
              className={`grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none ${
                isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              }`}
            >
              <div className="overflow-hidden">
                <p className="pb-6 pl-8 leading-8 text-slate-600 dark:text-slate-300">
                  {externalLink && answerParts.length === 2 ? (
                    <>
                      {answerParts[0]}
                      <a
                        href={externalLink.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#017FF0] underline underline-offset-4"
                      >
                        {externalLink.label}
                      </a>
                      {answerParts[1]}
                    </>
                  ) : (
                    answer
                  )}
                </p>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
