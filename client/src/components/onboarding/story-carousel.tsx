import React, { useMemo, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { StoryItem, StoryTheme } from "./story-data";
import { StoryArtwork, StoryViewer } from "./story-viewer";

const CARD_THEMES: Record<StoryTheme, string> = {
  indigo: "from-indigo-700 to-violet-900 text-white",
  cyan: "from-cyan-600 to-blue-800 text-white",
  amber: "from-amber-300 to-orange-500 text-slate-950",
  emerald: "from-emerald-500 to-teal-800 text-white",
  slate: "from-slate-200 to-slate-400 text-slate-950",
};

export function StoryCarousel({ stories }: { stories: StoryItem[] }) {
  const orderedStories = useMemo(
    () => [...stories].sort((left, right) => left.priority - right.priority),
    [stories],
  );
  const viewerStories = useMemo(
    () => orderedStories.filter((story) => !story.cta),
    [orderedStories],
  );
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const actionRefs = useRef<Array<HTMLButtonElement | HTMLAnchorElement | null>>(
    [],
  );
  const snapTargetRefs = useRef<Array<HTMLLIElement | null>>([]);
  const viewerTriggerRef = useRef<HTMLButtonElement | null>(null);

  if (orderedStories.length === 0) {
    return null;
  }

  const openStory = (story: StoryItem, cardIndex: number) => {
    const index = viewerStories.findIndex((item) => item.id === story.id);
    if (index < 0) return;

    setViewerIndex(index);
    viewerTriggerRef.current = actionRefs.current[cardIndex] as HTMLButtonElement;
    setViewerOpen(true);
  };

  const focusStory = (index: number) => {
    if (index < 0 || index >= orderedStories.length) {
      return;
    }

    actionRefs.current[index]?.focus();
    actionRefs.current[index]?.closest("article")?.scrollIntoView?.({
      block: "nearest",
      inline: "center",
    });
  };

  return (
    <>
      <div
        role="region"
        aria-label="Возможности Meloan"
        aria-describedby="story-carousel-hint"
        className="-mr-5 overflow-x-auto overscroll-x-contain pr-5 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(event) => {
          const { clientWidth, scrollLeft, scrollWidth } = event.currentTarget;
          const maxScroll = scrollWidth - clientWidth;

          if (maxScroll <= 0) {
            setCarouselIndex(0);
            return;
          }
          if (scrollLeft >= maxScroll - 1) {
            setCarouselIndex(orderedStories.length - 1);
            return;
          }

          let closestIndex = 0;
          let closestDistance = Number.POSITIVE_INFINITY;
          const firstSnapOffset = snapTargetRefs.current[0]?.offsetLeft ?? 0;
          snapTargetRefs.current.forEach((snapTarget, index) => {
            if (!snapTarget) {
              return;
            }
            const snapOffset = Math.min(
              Math.max(0, snapTarget.offsetLeft - firstSnapOffset),
              maxScroll,
            );
            const distance = Math.abs(scrollLeft - snapOffset);
            if (distance < closestDistance) {
              closestIndex = index;
              closestDistance = distance;
            }
          });
          setCarouselIndex(closestIndex);
        }}
      >
        <span id="story-carousel-hint" className="sr-only">
          Листайте горизонтально, чтобы увидеть следующую карточку.
        </span>
        <ol className="flex w-max gap-3 pr-8">
          {orderedStories.map((story, index) => (
            <li
              key={story.id}
              ref={(node) => {
                snapTargetRefs.current[index] = node;
              }}
              className="snap-start"
            >
              <article
                aria-label={story.title}
                className={cn(
                  "relative flex h-[232px] w-[156px] shrink-0 flex-col overflow-hidden rounded-3xl bg-gradient-to-br p-4 shadow-sm",
                  CARD_THEMES[story.theme],
                )}
              >
                <StoryArtwork story={story} className="h-16 w-16 bg-white/90" />
                <h2 className="mt-4 text-lg font-bold leading-5">
                  {story.title}
                </h2>
                <p className="mt-2 line-clamp-2 text-xs leading-4 opacity-85">
                  {story.summary}
                </p>
                {story.cta ? (
                  <a
                    ref={(node) => {
                      actionRefs.current[index] = node;
                    }}
                    href={story.cta.href}
                    aria-label={`${story.cta.label}: ${story.title}`}
                    className="mt-auto inline-flex min-h-11 items-center gap-1 self-start rounded-xl px-1 text-sm font-semibold underline decoration-current/40 underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
                    onKeyDown={(event) => {
                      if (event.key === "ArrowLeft") {
                        event.preventDefault();
                        focusStory(index - 1);
                      }
                      if (event.key === "ArrowRight") {
                        event.preventDefault();
                        focusStory(index + 1);
                      }
                    }}
                  >
                    {story.cta.label}
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                ) : (
                  <button
                    ref={(node) => {
                      actionRefs.current[index] = node;
                    }}
                    type="button"
                    aria-label={`Подробнее: ${story.title}`}
                    className="mt-auto inline-flex min-h-11 items-center gap-1 self-start rounded-xl px-1 text-sm font-semibold underline decoration-current/40 underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-transparent"
                    onClick={() => openStory(story, index)}
                    onKeyDown={(event) => {
                      if (event.key === "ArrowLeft") {
                        event.preventDefault();
                        focusStory(index - 1);
                      }
                      if (event.key === "ArrowRight") {
                        event.preventDefault();
                        focusStory(index + 1);
                      }
                    }}
                  >
                    Подробнее
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </article>
            </li>
          ))}
        </ol>
      </div>

      <div
        className="mt-3 flex items-center justify-center gap-1.5"
        role="status"
        aria-label={`Карточка ${carouselIndex + 1} из ${orderedStories.length}`}
      >
        {orderedStories.map((story, index) => (
          <span
            key={story.id}
            aria-hidden="true"
            className={cn(
              "h-1.5 rounded-full",
              index === carouselIndex
                ? "w-5 bg-primary"
                : "w-1.5 bg-slate-300",
            )}
          />
        ))}
      </div>

      <StoryViewer
        stories={viewerStories}
        activeIndex={viewerIndex}
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        onActiveIndexChange={setViewerIndex}
        returnFocusRef={viewerTriggerRef}
      />
    </>
  );
}
