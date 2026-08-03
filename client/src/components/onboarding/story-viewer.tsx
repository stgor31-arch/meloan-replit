import React, { useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  FileCheck2,
  ListChecks,
  Smartphone,
  Route,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { StoryItem, StoryTheme, StoryVisual } from "./story-data";
import { InstallStoryAction } from "./install-story-action";

const VISUALS: Record<StoryVisual, LucideIcon> = {
  install: Smartphone,
  workflow: Route,
  schedule: CalendarDays,
  documents: FileCheck2,
  history: ListChecks,
  shield: ShieldCheck,
};

const ARTWORK_THEMES: Record<StoryTheme, string> = {
  indigo: "bg-indigo-100 text-indigo-700",
  cyan: "bg-cyan-100 text-cyan-700",
  amber: "bg-amber-100 text-amber-700",
  emerald: "bg-emerald-100 text-emerald-700",
  slate: "bg-slate-200 text-slate-700",
};

export function StoryArtwork({
  story,
  className,
}: {
  story: StoryItem;
  className?: string;
}) {
  const Icon = VISUALS[story.visual];

  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex items-center justify-center rounded-2xl",
        ARTWORK_THEMES[story.theme],
        className,
      )}
    >
      <Icon className="h-1/2 w-1/2" strokeWidth={1.8} />
    </div>
  );
}

interface StoryViewerProps {
  stories: StoryItem[];
  activeIndex: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onActiveIndexChange: (index: number) => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
}

export function StoryViewer({
  stories,
  activeIndex,
  open,
  onOpenChange,
  onActiveIndexChange,
  returnFocusRef,
}: StoryViewerProps) {
  const story = stories[activeIndex];
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  if (!story) {
    return null;
  }

  const showPrevious = activeIndex > 0;
  const showNext = activeIndex < stories.length - 1;

  const move = (direction: -1 | 1) => {
    const nextIndex = activeIndex + direction;
    if (nextIndex >= 0 && nextIndex < stories.length) {
      onActiveIndexChange(nextIndex);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="inset-x-0 bottom-0 top-auto max-h-[92dvh] w-full max-w-md touch-pan-y translate-x-0 translate-y-0 gap-0 rounded-t-3xl border-0 p-0 motion-reduce:duration-0 motion-reduce:data-[state=closed]:animate-none motion-reduce:data-[state=open]:animate-none sm:left-1/2 sm:top-1/2 sm:bottom-auto sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl [&>button]:hidden"
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            move(-1);
          }
          if (event.key === "ArrowRight") {
            event.preventDefault();
            move(1);
          }
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef.current?.focus();
        }}
        onTouchStart={(event) => {
          const touch = event.touches[0];
          if (touch) {
            touchStart.current = { x: touch.clientX, y: touch.clientY };
          }
        }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          const end = event.changedTouches[0];
          touchStart.current = null;

          if (!start || !end) {
            return;
          }

          const deltaX = start.x - end.clientX;
          const deltaY = start.y - end.clientY;
          if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY)) {
            return;
          }

          move(deltaX > 0 ? 1 : -1);
        }}
        onTouchCancel={() => {
          touchStart.current = null;
        }}
      >
        <div className="flex items-center gap-1.5 px-5 pt-5" aria-hidden="true">
          {stories.map((item, index) => (
            <span
              key={item.id}
              className={cn(
                "h-1 flex-1 rounded-full",
                index <= activeIndex ? "bg-primary" : "bg-slate-200",
              )}
            />
          ))}
        </div>

        <div className="flex justify-end px-4 pt-3">
          <DialogClose asChild>
            <Button variant="ghost" size="sm" className="min-h-11 gap-2">
              <X className="h-4 w-4" />
              Закрыть
            </Button>
          </DialogClose>
        </div>

        <div className="overflow-y-auto px-5 pb-5">
          <StoryArtwork story={story} className="h-44 w-full" />

          <DialogHeader className="mt-5 text-left">
            <DialogTitle className="text-2xl leading-tight text-slate-950">
              {story.title}
            </DialogTitle>
            <DialogDescription className="pt-2 text-base leading-6 text-slate-600">
              {story.body}
            </DialogDescription>
          </DialogHeader>

          {story.feature === "pwa-install" ? <InstallStoryAction /> : null}

          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">
            {activeIndex + 1} из {stories.length}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              className="min-h-12"
              disabled={!showPrevious}
              onClick={() => move(-1)}
            >
              <ArrowLeft className="h-4 w-4" />
              Назад
            </Button>
            <Button
              type="button"
              className="min-h-12"
              disabled={!showNext}
              onClick={() => move(1)}
            >
              Далее
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
