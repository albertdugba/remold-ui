"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { ShoppingBag02Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, LayoutGroup, MotionConfig, motion, useAnimate, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";

import { useScript } from "./use-script";

/* Product */

export interface Colourway {
  id: string;
  name: string;
  swatch: string;
  image: string;
}

export interface Size {
  id: string;
  /** How many are left. 0 is sold out; a few shows a low-stock note. */
  stock: number;
}

export interface Product {
  name: string;
  category: string;
  price: number;
  colourways: Colourway[];
  sizes: Size[];
}

export interface BagItem {
  colour: Colourway;
  size: string;
}

export const EXAMPLE_PRODUCT: Product = {
  name: "Utility field jacket",
  category: "Outerwear",
  price: 148,
  colourways: [
    { id: "olive", name: "Olive", swatch: "#5f6646", image: "/images/shop/field-jacket-olive.webp" },
    { id: "navy", name: "Navy", swatch: "#283247", image: "/images/shop/field-jacket-navy.webp" },
    { id: "rust", name: "Rust", swatch: "#8e4a2e", image: "/images/shop/field-jacket-rust.webp" },
    { id: "stone", name: "Stone", swatch: "#b9ab8e", image: "/images/shop/field-jacket-stone.webp" },
  ],
  sizes: [
    { id: "XS", stock: 8 },
    { id: "S", stock: 12 },
    { id: "M", stock: 9 },
    { id: "L", stock: 2 },
    { id: "XL", stock: 0 },
  ],
};

const LOW_STOCK = 3;
const pounds = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

/* Motion and styles */

const SPRING = { type: "spring" as const, duration: 0.5, bounce: 0.2 };
const QUICK = { duration: 0.14, ease: "easeOut" as const };
const SWAP = {
  initial: { opacity: 0, filter: "blur(4px)" },
  animate: { opacity: 1, filter: "blur(0px)" },
  exit: { opacity: 0, filter: "blur(4px)", transition: QUICK },
};
const PEEK_FOR = 1600;

const PALETTE = [
  "[--ab-surface:#ffffff] [--ab-well:#f3f2ef] [--ab-line:rgb(24_24_27/0.1)] [--ab-ink:#18181b] [--ab-muted:#71717a] [--ab-warn:#c2410c] [--ab-accent:#ee5a1c] [--ab-on-accent:#ffffff]",
  "dark:[--ab-surface:#1c1c1f] dark:[--ab-well:#2a2a2e] dark:[--ab-line:rgb(255_255_255/0.12)] dark:[--ab-ink:#fafafa] dark:[--ab-muted:#a1a1aa] dark:[--ab-warn:#fb923c] dark:[--ab-accent:#ff7433] dark:[--ab-on-accent:#1c1c1f]",
].join(" ");

const FOCUS = "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ab-accent)";

/* Component */

export interface AddToBagProps {
  product?: Product;
  colour: string;
  onColourChange: (colour: string) => void;
  size: string | null;
  onSizeChange: (size: string) => void;
  bag: BagItem[];
  onAdd: (item: BagItem) => void;
  /** Bumped by a script to show the "pick a size" nudge without pressing the button. */
  nudge?: number;
}

export function AddToBag({
  product = EXAMPLE_PRODUCT,
  colour,
  onColourChange,
  size,
  onSizeChange,
  bag,
  onAdd,
  nudge = 0,
}: AddToBagProps) {
  const reduceMotion = useReducedMotion();
  const colourLabel = useId();
  const sizeLabel = useId();
  const [sizes, shake] = useAnimate();
  const [asking, setAsking] = useState(false);
  const [peek, setPeek] = useState<BagItem | null>(null);
  const peekTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const colourway = product.colourways.find((option) => option.id === colour) ?? product.colourways[0]!;
  const picked = product.sizes.find((option) => option.id === size);
  const last = bag.at(-1);
  const added = last !== undefined && last.colour.id === colourway.id && last.size === size;

  useEffect(() => () => clearTimeout(peekTimer.current), []);

  // Whenever something lands in the bag, the bag pill briefly shows what it was.
  const counted = useRef(bag.length);
  useEffect(() => {
    const grew = bag.length > counted.current;
    counted.current = bag.length;
    if (!grew) return;
    setPeek(bag.at(-1)!);
    clearTimeout(peekTimer.current);
    peekTimer.current = setTimeout(() => setPeek(null), PEEK_FOR);
  }, [bag]);

  const askForSize = () => {
    setAsking(true);
    if (!reduceMotion) shake(sizes.current, { x: [0, -7, 6, -4, 3, 0] }, { duration: 0.42, ease: "easeOut" });
  };

  const lastNudge = useRef(nudge);
  useEffect(() => {
    if (nudge === lastNudge.current) return;
    lastNudge.current = nudge;
    askForSize();
    // askForSize only reads refs and setters.
    // biome-ignore lint/correctness/useExhaustiveDependencies: run once per nudge
  }, [nudge]);

  const add = () => {
    if (!size) return askForSize();

    onAdd({ colour: colourway, size });
  };

  return (
    <MotionConfig transition={SPRING} reducedMotion="user">
      <LayoutGroup>
        <section
          aria-label={product.name}
          className={`not-prose grid w-[min(100%,380px)] gap-4 rounded-[26px] bg-(--ab-surface) p-3 pb-4 font-sans text-(--ab-ink) ${PALETTE}`}
        >
          <div className="relative aspect-[1/1.02] overflow-hidden rounded-[18px] bg-(--ab-well)">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.img
                key={colourway.id}
                src={colourway.image}
                alt={`${product.name} in ${colourway.name}`}
                className="absolute inset-0 size-full object-cover"
                initial={{ opacity: 0, scale: 1.02 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.3, ease: "easeOut" } }}
                transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
              />
            </AnimatePresence>

            <motion.div
              layout
              className="absolute top-3 right-3 flex h-10 items-center gap-1.5 rounded-full bg-(--ab-surface)/90 px-3 shadow-[0_1px_2px_rgb(0_0_0/0.08)] backdrop-blur-sm"
              style={{ borderRadius: 999 }}
              aria-label={`Bag, ${bag.length} ${bag.length === 1 ? "item" : "items"}`}
              role="status"
            >
              <AnimatePresence initial={false} mode="popLayout">
                {peek && (
                  <motion.img
                    key={`${peek.colour.id}-${peek.size}-${bag.length}`}
                    src={peek.colour.image}
                    alt=""
                    className="size-7 rounded-full object-cover"
                    initial={{ opacity: 0, scale: 0.4, filter: "blur(4px)" }}
                    animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, scale: 0.6, filter: "blur(4px)", transition: QUICK }}
                  />
                )}
              </AnimatePresence>
              <motion.span layout="position" className="grid [&_svg]:size-[18px]" aria-hidden="true">
                <HugeiconsIcon icon={ShoppingBag02Icon} strokeWidth={1.8} />
              </motion.span>
              <AnimatePresence initial={false} mode="popLayout">
                {bag.length > 0 && (
                  <motion.span
                    key={bag.length}
                    layout="position"
                    className="text-[13.5px] font-semibold tabular-nums"
                    initial={{ opacity: 0, y: 8, scale: 0.6 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, transition: QUICK }}
                    aria-hidden="true"
                  >
                    {bag.length}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.div>
          </div>

          <div className="grid gap-4 px-2">
            <div className="flex items-start justify-between gap-3">
              <div className="grid gap-0.5">
                <span className="text-[12.5px] text-(--ab-muted)">{product.category}</span>
                <h3 className="m-0 text-[17px] font-semibold tracking-[-0.01em]">{product.name}</h3>
              </div>
              <span className="pt-[18px] text-[16px] font-semibold tabular-nums">{pounds.format(product.price)}</span>
            </div>

            <div className="grid gap-2.5">
              <p className="m-0 flex gap-1 text-[13px] text-(--ab-muted)" id={colourLabel}>
                Colour
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span key={colourway.id} className="font-medium text-(--ab-ink)" {...SWAP}>
                    {colourway.name}
                  </motion.span>
                </AnimatePresence>
              </p>
              <RadioGroup
                aria-labelledby={colourLabel}
                className="flex gap-2.5"
                value={colourway.id}
                onValueChange={(value) => onColourChange(value as string)}
              >
                {product.colourways.map((option) => (
                  <Radio.Root
                    key={option.id}
                    nativeButton
                    value={option.id}
                    aria-label={option.name}
                    render={<button type="button" />}
                    className={`relative grid size-9 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 ${FOCUS}`}
                  >
                    {option.id === colourway.id && (
                      <motion.span
                        layoutId="ab-swatch-ring"
                        className="absolute inset-0 rounded-full shadow-[inset_0_0_0_1.5px_var(--ab-ink)]"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className="size-[26px] rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.12)]"
                      style={{ background: option.swatch }}
                      aria-hidden="true"
                    />
                  </Radio.Root>
                ))}
              </RadioGroup>
            </div>

            <div className="grid gap-2.5">
              <div className="flex items-baseline justify-between text-[13px]">
                <p className="m-0 text-(--ab-muted)" id={sizeLabel}>
                  <AnimatePresence initial={false} mode="popLayout">
                    {asking && !size ? (
                      <motion.span key="ask" className="inline-block font-medium text-(--ab-warn)" {...SWAP}>
                        Pick a size first
                      </motion.span>
                    ) : (
                      <motion.span key="size" className="inline-block" {...SWAP}>
                        Size
                        {picked && picked.stock <= LOW_STOCK && (
                          <span className="ml-1.5 font-medium text-(--ab-warn)">Only {picked.stock} left</span>
                        )}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </p>
                <span className="text-(--ab-muted) underline decoration-(--ab-line) underline-offset-2">Size guide</span>
              </div>
              <div ref={sizes}>
                <RadioGroup
                  aria-labelledby={sizeLabel}
                  className="grid grid-cols-5 gap-1.5"
                  value={size}
                  onValueChange={(value) => {
                    setAsking(false);
                    onSizeChange(value as string);
                  }}
                >
                  {product.sizes.map((option) => (
                    <Radio.Root
                      key={option.id}
                      nativeButton
                      value={option.id}
                      disabled={option.stock === 0}
                      aria-label={option.stock === 0 ? `${option.id}, sold out` : option.id}
                      render={<button type="button" />}
                      data-asking={asking && !size ? "" : undefined}
                      className={`relative h-11 cursor-pointer rounded-[12px] border-0 bg-(--ab-well) text-[14px] font-medium text-(--ab-ink) transition-[color,box-shadow] duration-200 ease-out aria-checked:text-(--ab-on-accent) data-asking:shadow-[inset_0_0_0_1.5px_var(--ab-warn)] data-disabled:cursor-default data-disabled:text-(--ab-muted) data-disabled:line-through data-disabled:opacity-60 active:scale-[0.97] motion-reduce:transition-none ${FOCUS}`}
                    >
                      {option.id === size && (
                        <motion.span
                          layoutId="ab-size-picked"
                          className="absolute inset-0 rounded-[inherit] bg-(--ab-accent)"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative">{option.id}</span>
                    </Radio.Root>
                  ))}
                </RadioGroup>
              </div>
            </div>

            <motion.button
              layout
              type="button"
              data-added={added || undefined}
              className={`relative mt-1 grid min-h-[52px] cursor-pointer overflow-hidden border-0 bg-(--ab-accent) p-0 text-left text-(--ab-on-accent) data-added:bg-(--ab-well) data-added:text-(--ab-ink) ${FOCUS}`}
              style={{ borderRadius: 16 }}
              whileTap={added ? undefined : { scale: 0.97 }}
              onClick={added ? undefined : add}
              aria-live="polite"
            >
              <AnimatePresence initial={false} mode="popLayout">
                {added ? (
                  <motion.span
                    key="added"
                    layout="position"
                    className="flex items-center gap-3 p-2 pr-4"
                    initial={{ opacity: 0, filter: "blur(4px)" }}
                    animate={{ opacity: 1, filter: "blur(0px)", transition: { ...SPRING, delay: 0.05 } }}
                    exit={{ opacity: 0, filter: "blur(4px)", transition: QUICK }}
                  >
                    <motion.img
                      src={colourway.image}
                      alt=""
                      className="size-12 rounded-[10px] object-cover"
                      initial={{ scale: 0.6 }}
                      animate={{ scale: 1 }}
                    />
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="flex items-center gap-1.5 text-[14px] font-semibold">
                        <motion.span
                          className="grid size-4 place-items-center rounded-full bg-(--ab-accent) text-(--ab-on-accent) [&_svg]:size-2.5"
                          initial={{ scale: 0 }}
                          animate={{ scale: 1, transition: { ...SPRING, delay: 0.15 } }}
                          aria-hidden="true"
                        >
                          <HugeiconsIcon icon={Tick02Icon} strokeWidth={3} />
                        </motion.span>
                        Added to bag
                      </span>
                      <span className="truncate text-[13px] text-(--ab-muted)">
                        {colourway.name} · {size} · {pounds.format(product.price)}
                      </span>
                    </span>
                    <span className="text-[13px] font-semibold underline underline-offset-2">View bag</span>
                  </motion.span>
                ) : (
                  <motion.span
                    key="add"
                    layout="position"
                    className="grid h-[52px] place-items-center text-[15px] font-semibold"
                    {...SWAP}
                  >
                    Add to bag
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </section>
      </LayoutGroup>
    </MotionConfig>
  );
}

/* Docs demo */

export function AddToBagDemo({ playing }: { playing?: boolean }) {
  const [colour, setColour] = useState("olive");
  const [size, setSize] = useState<string | null>(null);
  const [bag, setBag] = useState<BagItem[]>([]);
  const [nudge, setNudge] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const navy = EXAMPLE_PRODUCT.colourways[1]!;

  useScript(root, playing, [
    [1300, () => setColour("navy")],
    [1100, () => setColour("rust")],
    [900, () => setColour("navy")],
    [1100, () => setNudge((count) => count + 1)],
    [1100, () => setSize("M")],
    [900, () => setBag((items) => [...items, { colour: navy, size: "M" }])],
    [2800, () => {
      setColour("olive");
      setSize(null);
      setBag([]);
    }],
  ]);

  return (
    <div ref={root} className="contents">
      <AddToBag
        colour={colour}
        onColourChange={setColour}
        size={size}
        onSizeChange={setSize}
        bag={bag}
        onAdd={(item) => setBag((items) => [...items, item])}
        nudge={nudge}
      />
    </div>
  );
}
