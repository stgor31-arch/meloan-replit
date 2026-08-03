// @vitest-environment jsdom

import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { onboardingStories } from "./story-data";
import { StoryCarousel } from "./story-carousel";

const STORY_TITLES = [
  "Как это работает",
  "Что согласовать перед займом",
  "Установите Meloan",
  "Расчёт и единый график",
  "Документы и подтверждения",
  "История платежей",
  "Роль сервиса",
] as const;

const STORY_SUMMARIES = [
  "От договорённости до общей истории — четыре шага",
  "Сумма, ставка, даты, подтверждения и другие важные пункты",
  "Быстрый доступ и уведомления о платежах",
  "обе стороны видят одинаковые суммы и даты.",
  "фиксируются согласованные версии и действия сторон.",
  "запросы и подтверждения сохраняются в хронологии.",
  "Meloan не выдаёт деньги и не является кредитором.",
] as const;

function setCarouselLayout(
  carousel: HTMLElement,
  {
    scrollLeft,
    offsetStart = 0,
  }: { scrollLeft: number; offsetStart?: number },
) {
  Object.defineProperties(carousel, {
    clientWidth: { configurable: true, value: 320 },
    scrollLeft: { configurable: true, value: scrollLeft, writable: true },
    scrollWidth: { configurable: true, value: 840 },
  });

  screen.getAllByRole("listitem").forEach((snapTarget, index) => {
    Object.defineProperty(snapTarget, "offsetLeft", {
      configurable: true,
      value: offsetStart + index * 168,
    });
  });
}

describe("StoryCarousel", () => {
  it("renders the approved stories in an accessible snapping region", () => {
    render(<StoryCarousel stories={onboardingStories} />);

    const carousel = screen.getByRole("region", {
      name: "Возможности Meloan",
    });

    expect(carousel).toHaveClass(
      "overflow-x-auto",
      "snap-x",
      "snap-mandatory",
    );
    expect(
      within(carousel).getByText(
        "Листайте горизонтально, чтобы увидеть следующую карточку.",
      ),
    ).toBeInTheDocument();

    for (const title of STORY_TITLES) {
      expect(
        within(carousel).getByRole("heading", { name: title }),
      ).toBeInTheDocument();
    }

    for (const summary of STORY_SUMMARIES) {
      expect(within(carousel).getByText(summary)).toBeInTheDocument();
    }

    expect(
      within(carousel).getByRole("article", {
        name: "Как это работает",
      }),
    ).toHaveClass("h-[232px]", "w-[156px]", "shrink-0");
  });

  it("keeps the indicator in sync when the final card reaches maximum scroll", () => {
    render(<StoryCarousel stories={onboardingStories} />);

    const carousel = screen.getByRole("region", {
      name: "Возможности Meloan",
    });
    setCarouselLayout(carousel, { scrollLeft: 688 });

    fireEvent.scroll(carousel);

    expect(
      screen.getByRole("status", { name: "Карточка 7 из 7" }),
    ).toBeInTheDocument();
  });

  it("selects the story whose real snap offset matches an intermediate scroll", () => {
    render(<StoryCarousel stories={onboardingStories} />);

    const carousel = screen.getByRole("region", {
      name: "Возможности Meloan",
    });
    setCarouselLayout(carousel, { scrollLeft: 336 });

    fireEvent.scroll(carousel);

    expect(
      screen.getByRole("status", { name: "Карточка 3 из 7" }),
    ).toBeInTheDocument();
  });

  it("normalizes snap offsets inside a centered page shell", () => {
    render(<StoryCarousel stories={onboardingStories} />);

    const carousel = screen.getByRole("region", {
      name: "Возможности Meloan",
    });
    setCarouselLayout(carousel, { scrollLeft: 168, offsetStart: 196 });

    fireEvent.scroll(carousel);
    expect(
      screen.getByRole("status", { name: "Карточка 2 из 7" }),
    ).toBeInTheDocument();

    carousel.scrollLeft = 336;
    fireEvent.scroll(carousel);
    expect(
      screen.getByRole("status", { name: "Карточка 3 из 7" }),
    ).toBeInTheDocument();

    carousel.scrollLeft = 688;
    fireEvent.scroll(carousel);
    expect(
      screen.getByRole("status", { name: "Карточка 7 из 7" }),
    ).toBeInTheDocument();
  });

  it("keeps carousel position independent from viewer navigation", async () => {
    const user = userEvent.setup();
    render(<StoryCarousel stories={onboardingStories} />);

    const carousel = screen.getByRole("region", {
      name: "Возможности Meloan",
    });
    setCarouselLayout(carousel, { scrollLeft: 336 });
    fireEvent.scroll(carousel);

    await user.click(
      screen.getByRole("button", {
        name: "Подробнее: Документы и подтверждения",
      }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Далее",
      }),
    );

    expect(
      within(screen.getByRole("dialog")).getByRole("heading", {
        name: "История платежей",
      }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(
      screen.getByRole("status", { name: "Карточка 3 из 7" }),
    ).toBeInTheDocument();
    expect(carousel.scrollLeft).toBe(336);
  });

  it("opens educational stories as public pages instead of modal details", () => {
    render(<StoryCarousel stories={onboardingStories} />);

    expect(
      screen.getByRole("link", { name: "Четыре шага: Как это работает" }),
    ).toHaveAttribute("href", "/how-it-works");
    expect(
      screen.getByRole("link", {
        name: "Открыть чек-лист: Что согласовать перед займом",
      }),
    ).toHaveAttribute("href", "/loan-checklist");
  });

  it("opens story details and closes them with Escape", async () => {
    const user = userEvent.setup();
    render(<StoryCarousel stories={onboardingStories} />);

    await user.click(
      screen.getByRole("button", {
        name: "Подробнее: Установите Meloan",
      }),
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(
      within(screen.getByRole("dialog")).getByRole("heading", {
        name: "Установите Meloan",
      }),
    ).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("restores focus to the exact story action after Escape", async () => {
    const user = userEvent.setup();
    render(<StoryCarousel stories={onboardingStories} />);

    const trigger = screen.getByRole("button", {
      name: "Подробнее: Расчёт и единый график",
    });
    await user.click(trigger);
    await user.keyboard("{Escape}");

    expect(trigger).toHaveFocus();
  });

  it("supports previous, next, and arrow-key navigation without autoplay", async () => {
    const user = userEvent.setup();
    render(<StoryCarousel stories={onboardingStories} />);

    await user.click(
      screen.getByRole("button", {
        name: "Подробнее: Установите Meloan",
      }),
    );

    const dialog = screen.getByRole("dialog");
    const previous = within(dialog).getByRole("button", { name: "Назад" });
    const next = within(dialog).getByRole("button", { name: "Далее" });

    expect(previous).toBeDisabled();
    await user.click(next);
    expect(
      within(dialog).getByRole("heading", {
        name: "Расчёт и единый график",
      }),
    ).toBeInTheDocument();

    await user.keyboard("{ArrowRight}");
    expect(
      within(dialog).getByRole("heading", {
        name: "Документы и подтверждения",
      }),
    ).toBeInTheDocument();

    await user.click(previous);
    expect(
      within(dialog).getByRole("heading", {
        name: "Расчёт и единый график",
      }),
    ).toBeInTheDocument();
  });

  it("moves between story details with a horizontal swipe", async () => {
    const user = userEvent.setup();
    render(<StoryCarousel stories={onboardingStories} />);

    await user.click(
      screen.getByRole("button", {
        name: "Подробнее: Установите Meloan",
      }),
    );

    const dialog = screen.getByRole("dialog");
    const startTouch = { clientX: 280, clientY: 200 };
    const endTouch = { clientX: 100, clientY: 205 };
    fireEvent.touchStart(dialog, {
      changedTouches: [startTouch],
      targetTouches: [startTouch],
      touches: [startTouch],
    });
    fireEvent.touchEnd(dialog, {
      changedTouches: [endTouch],
      targetTouches: [endTouch],
      touches: [endTouch],
    });

    expect(
      within(dialog).getByRole("heading", {
        name: "Расчёт и единый график",
      }),
    ).toBeInTheDocument();
  });
});
