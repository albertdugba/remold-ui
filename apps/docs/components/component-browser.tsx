"use client";
import { Cancel01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ComponentPreview, type CustomPreview } from "./component-preview";
import { CATEGORIES, CategoryChips, landingCards } from "./home/parts";

export interface BrowserItem {
  id: string;
  title: string;
  description: string;
  href: string;
  category: string;
  isNew?: boolean;
  /** Drawn from the landing page's own card rather than a registered preview. */
  custom?: CustomPreview;
}

/** The landing page's small technical kicker is useful there, but this shelf needs the interaction's payoff. */
/** Landing cards whose lone control would look oversized at the default enlargement. */
const LANDING_ZOOM: Record<string, number> = {
  "event-rsvp": 1,
  "feedback-prompt": 1,
};

/** Landing cards drawn on their own dark stage, which should fill the card's picture edge to edge. */
const LANDING_COVER = new Set(["particle-shapes"]);

/** Landing cards whose part fills whatever box it's in, so the preview gives it a height to fill. */
const LANDING_HEIGHT: Record<string, number> = {
  "mini-player-to-full": 480,
};

const LANDING_COPY: Record<string, string> = {
  mentions: "Type @ and a person leaves the picker to become part of the message.",
  "button-to-dialog": "The New habit button grows into the dialog, and the dialog shrinks into the habit it added.",
  "post-and-comments": "A reply grows from the composer into the conversation it belongs to.",
  "code-to-verified": "Six code cells fold into one verifying state, then resolve as a check.",
  "voice-states": "One orb changes its texture and pace as a voice interaction moves forward.",
  wallet: "Cards fan out of the holder; choosing one brings its activity forward.",
  revenue: "The chart reshapes between ranges while the headline rolls to the new number.",
  streak: "A grey ember grows into a flame as the day count and week fill in.",
  "send-a-message": "The composer becomes the sent message, then makes room for the reply.",
  "kitchen-ticket": "A ticket's ring fills as the order cooks, then closes with a check or a cross.",
  "order-tracker": "Order a waakye and the button becomes the pot, then the bag, the scooter and your front door.",
  "particle-shapes": "A Black Friday poster loops into the Lorenz attractor, then becomes a honeybee, a butterfly, the Grok mark and a snarling neon dragon, all in turning 3D dots.",
  "payment-status": "The card becomes a lock while the bank confirms, then a receipt or a warning.",
  "send-money": "Digits, commas and the Send state all move with the amount you enter.",
  "currency-converter": "What they receive rolls with the amount you type, and the two currencies trade places when you swap.",
  "focus-timer": "A particle hourglass whose sand really falls, freezes on pause, and flips into the break.",
  "donation-goal": "Every gift streams up as dots and fills the drop, until it bursts into a thank you.",
  "api-keys": "A secret appears once, then folds into a newly masked row.",
  "stepper-slider": "A stepper for small nudges that stretches into a slider when you drag the number sideways.",
  "event-rsvp": "The RSVP button grows into your answer, then travels down into your spot.",
  "expanding-search": "The search pill grows into a card of dishes, and folds back into the header when you're done.",
  pagination: "The current page slides to the one you pick, and numbers shift in and out as the window moves.",
  "sidebar-nav": "Teams fold open in the sidebar, their pages hang off connector lines, and the line to the page you're on lights up.",
  "approval-chain": "Approve a team's funds request and it travels along the route to Finance; send it back and it returns to them.",
  "add-to-bag": "Pick a colour and the photo changes; add it and the button becomes a receipt of what went in the bag.",
  "gift-note": "The card you pick grows into the note you write, then slips into an envelope that seals and tucks into the order.",
  "rate-and-review": "Tap a star and the stars fly up into the header as the card grows into a review, then fold into it once posted.",
  "feedback-prompt": "Pick a thumb and the pill grows into a card, sends with a spinner, then folds into a thank-you.",
  "promo-code": "The code field springs down into a ticket chip as the discount opens and the total rolls.",
  "seat-calculator": "Team size changes the people, plan, price and features together.",
  "usage-meter": "Usage crosses limits, changes tone and rolls into the projected bill.",
  "onboarding-checklist": "Each completed step clears the way for the next, then the whole card tucks away.",
  "bulk-selection": "Selecting a range joins rows into one band and brings up its actions.",
  "filter-bar": "Filtering reshapes both the tokens and the transaction list beneath them.",
  "label-picker": "A searchable picker adds a label where it belongs and makes room for it.",
  "one-person-three-components": "The same person stays recognisable while every surrounding layout changes.",
  "turn-on-two-factor": "A settings row opens into setup, then resolves into its enabled state.",
  "option-to-booking": "A table that fell through offers two times; the one you pick carries into the updated booking.",
  "email-to-teammate": "An email becomes an invite, then becomes the teammate it represents.",
  "artwork-in-motion": "The pieces of an illustration flow into new artwork instead of fading away.",
  "mini-player-to-full": "The compact player grows into its full view while artwork and controls stay connected.",
  "logo-into-logo": "One brand mark reshapes into the next, with no text in between.",
};

/**
 * The pills are the home page's categories, in its order. Pages that only have a sidebar section
 * are filed by slug or by section here; anything still unfiled shows under Other, so the counts
 * always add up to the whole shelf.
 */
const GROUPS = CATEGORIES.map((category) => category.label as string);
const OTHER = "Other";

const SECTION_GROUP: Record<string, string> = {
  "Form elements": "Forms & Inputs",
  Particles: "Canvas & Particles",
  Canvas: "Canvas & Particles",
  Shapes: "Canvas & Particles",
};

const PAGE_GROUP: Record<string, string> = {
  "project-setup": "Forms & Inputs",
  signature: "Forms & Inputs",
  "sign-in": "Forms & Inputs",
  "task-list": "Lists & Cards",
  "course-outline": "Lists & Cards",
  "command-palette": "Popovers & Menus",
  "product-tour": "Popovers & Menus",
  "morphing-dialog": "Modals & Dialogs",
  "share-link": "Modals & Dialogs",
  "booking-steps": "Status & Progress",
  "add-to-bag": "Forms & Inputs",
  "approval-chain": "Status & Progress",
};

const slugOf = (item: BrowserItem) => item.href.replace(/\/$/, "").split("/").pop() ?? "";

function groupOf(item: BrowserItem) {
  const group = PAGE_GROUP[slugOf(item)] ?? SECTION_GROUP[item.category] ?? item.category;

  return GROUPS.includes(group) ? group : OTHER;
}

const matches = (item: BrowserItem, query: string) =>
  !query || `${item.title} ${item.description}`.toLowerCase().includes(query);

/**
 * A flat, visual library shelf. Landing cards come first in their authored order; documented
 * examples the landing page doesn't show follow them, without creating a second inventory.
 */
export function ComponentBrowser({ extras }: { extras: BrowserItem[] }) {
  const items = useMemo(() => {
    const landing = landingCards();
    // Extras a landing card already stands for (its component page, or what it covers) aren't listed twice.
    const covered = new Set(
      landing.flatMap((card) => [card.covers, card.href.startsWith("/docs/components/") ? card.href.split("/").pop() : undefined]),
    );
    const front: BrowserItem[] = landing.map((card) => ({
      id: `landing/${card.slug}`,
      title: card.title,
      description: LANDING_COPY[card.slug] ?? card.kicker,
      href: card.href,
      category: card.categoryLabel,
      isNew: card.isNew,
      custom: {
        render: card.render,
        states: card.states,
        every: card.every,
        width: card.wide ? 760 : 520,
        bare: card.bare,
        cover: card.bleed || LANDING_COVER.has(card.slug),
        maxZoom: LANDING_ZOOM[card.slug],
        height: LANDING_HEIGHT[card.slug],
      },
    }));
    const rest = extras.filter((item) => !covered.has(item.id));
    return [...front, ...rest];
  }, [extras]);

  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const bar = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ before: false, after: false });

  // Bring a newly picked pill fully into view, as keyboard focus would.
  const pick = (next: Set<string>) => {
    const added = [...next].find((group) => !picked.has(group));
    setPicked(next);
    if (!added) return;
    requestAnimationFrame(() => {
      const chip = [...(bar.current?.querySelectorAll<HTMLElement>(".hp-chip") ?? [])].find(
        (element) => element.querySelector(".hp-chip-label")?.firstChild?.textContent?.trim() === added,
      );
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      chip?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: smooth ? "smooth" : "auto" });
    });
  };

  // Fade whichever edge has more pills past it.
  const updateEdges = () => {
    const element = bar.current;
    if (!element) return;
    const before = element.scrollLeft > 1;
    const after = element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
    setEdges((current) => (current.before === before && current.after === after ? current : { before, after }));
  };

  useEffect(() => {
    const element = bar.current;
    if (!element) return;
    updateEdges();
    const observer = new ResizeObserver(updateEdges);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const query = search.trim().toLowerCase();

  const searched = items.filter((item) => matches(item, query));
  const shown = new Set(
    searched.filter((item) => picked.size === 0 || picked.has(groupOf(item))).map((item) => item.id),
  );
  const options = [...GROUPS, OTHER]
    .filter((group) => items.some((item) => groupOf(item) === group))
    .map((group) => ({
      value: group,
      label: group,
      count: searched.filter((item) => groupOf(item) === group).length,
    }));

  return (
    <div className="rm-browser not-prose">
      {/* One row that scrolls sideways. layoutScroll keeps the sliding highlight right while scrolled. */}
      <motion.div
        ref={bar}
        layoutScroll
        className="rm-browser-bar"
        data-more-before={edges.before || undefined}
        data-more-after={edges.after || undefined}
        onScroll={updateEdges}
      >
        <CategoryChips selected={picked} options={options} total={searched.length} onSelectedChange={pick} />
      </motion.div>

      <div className="rm-browser-row">
        <p className="rm-browser-count" role="status">
          {shown.size === items.length
            ? `${items.length} components`
            : `${shown.size} of ${items.length} components`}
        </p>
        <label className="rm-browser-search">
          <HugeiconsIcon icon={Search01Icon} strokeWidth={1.8} aria-hidden="true" />
          <input
            type="search"
            value={search}
            placeholder="Search components"
            aria-label="Search components"
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => event.key === "Escape" && setSearch("")}
          />
          {search && (
            <button type="button" aria-label="Clear search" onClick={() => setSearch("")}>
              <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} aria-hidden="true" />
            </button>
          )}
        </label>
      </div>

      {shown.size === 0 && (
        <p className="rm-browser-empty">
          No components match “{search.trim()}”{picked.size ? ` in ${[...picked].join(", ")}` : ""}.{" "}
          <button type="button" onClick={() => { setSearch(""); setPicked(new Set()); }}>
            Show all
          </button>
        </p>
      )}

      {/* Filtered cards are hidden, not unmounted, so their live previews don't restart. */}
      <div className="rm-browser-grid">
        {items.map((item) => (
          <Link key={item.id} href={item.href} className="rm-card" hidden={!shown.has(item.id)}>
            <span className="rm-card-stage">
              <ComponentPreview id={item.id} custom={item.custom} />
              {item.isNew && <span className="rm-card-new">New</span>}
            </span>
            <span className="rm-card-meta">
              <strong>{item.title}</strong>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
