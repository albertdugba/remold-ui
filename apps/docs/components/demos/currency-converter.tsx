"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  ArrowUpDownIcon,
  Cancel01Icon,
  Clock01Icon,
  Exchange01Icon,
  Loading03Icon,
  ReceiptTextIcon,
  Search01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "motion/react";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

import {
  cleanAmount,
  currencyFlag,
  currencyName,
  formatAmount,
  useCurrencyConverter,
  type CurrencyConverterOptions,
  type CurrencyConverterState,
  type SendStatus,
  type Side,
} from "./use-currency-converter";
import { Odometer } from "./odometer";
import { useInPreview } from "./portal-container";
import { useMeasuredSize } from "./use-measured-size";
import { useScript } from "./use-script";

export * from "./use-currency-converter";

export interface CurrencyConverterProps extends CurrencyConverterOptions {
  arrival?: ReactNode;
}

/* Motion and styles */

const LABELS: Record<Side, string> = {
  send: "You send",
  get: "Recipient gets",
};

const SPRING = { type: "spring" as const, duration: 0.5, bounce: 0.18 };
const FADE = { duration: 0.18 };
const PART = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -4, transition: { duration: 0.12 } },
};
const TRAVEL = { initial: { opacity: 0.8 }, animate: { opacity: 1 } };
const CARD_PADDING = 12;
const DODGE = 44;
const DODGE_FOR = 520;
const RETURN_FOR = 700;
const STAY = { ...SPRING, layout: { duration: 0 } };
const SWAP_SETTLE = 0.18;
const LIST = {
  shown: { opacity: 1 },
  leave: { opacity: 0, transition: { duration: 0.16, delay: 0.12 } },
};
const LEAVE = {
  leave: (index: number) => ({
    opacity: 0,
    y: 10,
    transition: { duration: 0.14, ease: "easeIn" as const, delay: index * 0.022 },
  }),
};

const PALETTE = [
  "[--fx-surface:#f3f3f5] [--fx-well:#ffffff] [--fx-line:rgb(24_24_27/0.08)] [--fx-ink:#18181b] [--fx-muted:#6c6c75] [--fx-quiet:#a1a1aa]",
  "dark:[--fx-surface:#1c1c1f] dark:[--fx-well:#2c2c31] dark:[--fx-line:rgb(255_255_255/0.1)] dark:[--fx-ink:#fafafa] dark:[--fx-muted:#a1a1aa] dark:[--fx-quiet:#71717a]",
].join(" ");

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--fx-ink)";
const LABEL = "w-fit justify-self-start text-[14px] font-medium text-(--fx-muted)";
const TRIGGER = `inline-flex h-11 min-w-11 flex-none cursor-pointer items-center gap-1.5 rounded-full border-0 bg-(--fx-surface) pr-3 pl-2 text-[16px] font-[650] whitespace-nowrap text-(--fx-ink) disabled:cursor-default ${FOCUS}`;
const CHEVRON = "size-[13px] text-(--fx-muted)";
const AMOUNT =
  "flex h-[50px] w-full min-w-0 items-baseline justify-end border-0 bg-transparent p-0 text-right text-[length:clamp(16px,min(16cqi_+_8px,100cqi_/_(var(--fx-chars)_*_0.6)),44px)] leading-[50px] font-bold tracking-[-0.04em] whitespace-nowrap text-inherit tabular-nums outline-none transition-[font-size] duration-200 ease-out motion-reduce:transition-none";

function Flag({ code, large }: { code: string; large?: boolean }) {
  return (
    <span
      data-large={large || undefined}
      className="grid size-5 flex-none place-items-center overflow-hidden rounded-full text-[22px] leading-none shadow-[inset_0_0_0_1px_rgb(24_24_27/0.12)] data-large:size-7 data-large:text-[30px]"
      aria-hidden="true"
    >
      {currencyFlag(code)}
    </span>
  );
}

const HOVER = { type: "spring" as const, stiffness: 460, damping: 34, mass: 0.55 };

interface ListProps {
  side: Side;
  code: string;
  other: string;
  codes: string[];
  query: string;
  onQueryChange: (query: string) => void;
  focus: boolean;
  onPick: (code: string) => void;
  onClose: () => void;
}

function CurrencyList({ side, code, other, codes, query, onQueryChange, focus, onPick, onClose }: ListProps) {
  const typed = query.trim().toLowerCase();
  const shown = codes.filter(
    (other) => !typed || other.toLowerCase().includes(typed) || currencyName(other).toLowerCase().includes(typed),
  );
  const visible = shown.slice(0, typed ? 36 : 24);
  const [highlighted, setHighlighted] = useState<string | undefined>();

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") onClose();
  };

  return (
    <div role="dialog" aria-label={`Choose the currency ${side === "send" ? "you send" : "they get"}`}>
      <div className="flex h-12 items-center justify-between pr-1.5 pl-4">
        <motion.span layoutId={`fx-label-${side}`} layout="position" className={LABEL} {...TRAVEL}>
          Select currency
        </motion.span>
        <motion.button
          layoutId={`fx-pill-${code}`}
          layout="position"
          type="button"
          className={TRIGGER}
          onClick={onClose}
          onKeyDown={handleKeyDown}
          aria-label={`Keep ${code}`}
          {...TRAVEL}
        >
          <Flag code={code} />
          {code}
          <HugeiconsIcon icon={Cancel01Icon} className={CHEVRON} strokeWidth={2} aria-hidden="true" />
        </motion.button>
      </div>
      <Autocomplete.Root
        open
        inline
        items={visible}
        filter={null}
        value={query}
        autoHighlight="always"
        onItemHighlighted={(item) => setHighlighted(item)}
        itemToStringValue={(item: string) => `${item} ${currencyName(item)}`}
        onValueChange={(next, details) =>
          details.reason !== "item-press" && details.reason !== "list-navigation" && onQueryChange(next)
        }
      >
        <motion.label
          className="mb-1.5 flex h-11 items-center gap-2 rounded-full bg-(--fx-surface) px-3 text-(--fx-muted) has-[input:focus-visible]:outline-2 has-[input:focus-visible]:-outline-offset-2 has-[input:focus-visible]:outline-(--fx-ink)"
          {...PART}
          transition={{ ...SPRING, delay: 0.04 }}
        >
          <HugeiconsIcon icon={Search01Icon} className="size-4" aria-hidden="true" />
          <Autocomplete.Input
            className="min-w-0 flex-1 border-0 bg-transparent text-[16px] text-(--fx-ink) outline-none"
            autoFocus={focus}
            placeholder="Search currencies"
            aria-label="Search currencies"
            onKeyDown={handleKeyDown}
          />
        </motion.label>
        <Autocomplete.Empty className="px-3 py-[18px] text-center text-[14px] text-(--fx-muted) empty:hidden">No currencies match</Autocomplete.Empty>
        <Autocomplete.List className="max-h-[242px] overflow-auto outline-none [scrollbar-width:thin]" render={<motion.div layoutScroll />}>
          {(item: string, index: number) => (
            <Autocomplete.Item
              key={item}
              value={item}
              className="relative grid h-11 cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[14px] px-2.5 [&>*:not([data-hover])]:relative"
              onClick={() => onPick(item)}
              render={
                index < 7 ? (
                  <motion.div
                    {...PART}
                    custom={index}
                    variants={LEAVE}
                    transition={{
                      duration: 0.18,
                      ease: "easeOut",
                      delay: index * 0.018,
                    }}
                  />
                ) : (
                  <div />
                )
              }
            >
              {item === highlighted && (
                <motion.span
                  layoutId={`fx-hover-${side}`}
                  data-hover=""
                  className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[rgb(24_24_27/0.05)] dark:bg-white/6"
                  transition={HOVER}
                />
              )}
              <motion.span
                layoutId={item === code || item === other ? undefined : `fx-pill-${item}`}
                layout="position"
                className="inline-flex items-center gap-2.5"
              >
                <Flag code={item} large />
                <span className="text-[14.5px] font-[650]">{item}</span>
              </motion.span>
              <span className="truncate text-[14px] text-(--fx-muted)">{currencyName(item)}</span>
              {item === code && (
                <HugeiconsIcon
                  icon={Tick02Icon}
                  className="size-4"
                  strokeWidth={2.2}
                  aria-label="Current"
                />
              )}
            </Autocomplete.Item>
          )}
        </Autocomplete.List>
        {shown.length > visible.length && (
          <p className="m-0 mt-1.5 text-center text-[12px] text-(--fx-muted)">Type to search all {shown.length} currencies</p>
        )}
      </Autocomplete.Root>
    </div>
  );
}

function Well({
  id,
  side,
  code,
  value,
  draft,
  fixed,
  editing,
  failed,
  busy,
  canPick,
  chars,
  dodge,
  still,
  settle,
  waiting,
  onEdit,
  onDraftChange,
  onBlur,
  onPick,
}: {
  id: string;
  side: Side;
  code: string;
  value: number | null;
  draft: string;
  fixed: boolean;
  editing: boolean;
  failed: boolean;
  busy: boolean;
  canPick: boolean;
  chars: number;
  dodge: boolean;
  still: boolean;
  settle: number;
  waiting: boolean;
  onEdit: () => void;
  onDraftChange: (draft: string) => void;
  onBlur: () => void;
  onPick: () => void;
}) {
  const field = `${id}-${side}`;
  const shown = value === null ? (failed ? "—" : "…") : formatAmount(value, code);

  return (
    <motion.div
      data-well=""
      data-side={side}
      className="relative grid gap-2 rounded-[20px] bg-(--fx-well) px-4 pt-4 pb-[18px] shadow-[0_1px_2px_rgb(24_24_27/0.04)] has-[input:focus-visible]:outline-2 has-[input:focus-visible]:-outline-offset-2 has-[input:focus-visible]:outline-(--fx-ink)"
      style={{ "--fx-chars": chars } as CSSProperties}
      {...PART}
    >
      <motion.label
        layoutId={`fx-label-${side}`}
        layout="position"
        className={`${LABEL} pl-1`}
        htmlFor={field}
        {...TRAVEL}
        transition={still ? STAY : SPRING}
      >
        {LABELS[side]}
        <AnimatePresence initial={false} mode="popLayout">
          {fixed && (
            <motion.span
              key="exactly"
              className="inline-block"
              initial={{ opacity: 0, filter: "blur(4px)" }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, filter: "blur(4px)", transition: { duration: 0.12 } }}
            >
              &nbsp;exactly
            </motion.span>
          )}
        </AnimatePresence>
      </motion.label>

      <div className="flex items-center gap-3">
        <motion.button
          key={code}
          layoutId={`fx-pill-${code}`}
          layout="position"
          type="button"
          data-trigger=""
          className={`${TRIGGER} z-2`}
          disabled={busy || !canPick}
          aria-label={`${code}: ${currencyName(code)}. Change currency`}
          aria-haspopup="dialog"
          whileTap={{ scale: 0.97 }}
          onClick={onPick}
          {...TRAVEL}
          transition={still ? STAY : SPRING}
        >
          <motion.span
            className="inline-flex items-center gap-1.5"
            initial={false}
            animate={{ x: dodge ? [0, DODGE, 0] : 0 }}
            transition={{ duration: 0.5, times: [0, 0.4, 1], ease: [0.32, 0.72, 0, 1] }}
          >
            <Flag code={code} large />
            {code}
            <HugeiconsIcon icon={ArrowDown01Icon} className={CHEVRON} strokeWidth={2} aria-hidden="true" />
          </motion.span>
        </motion.button>

        <div className="@container relative min-w-0 flex-1">
          <input
            id={field}
            data-editing={editing || undefined}
            className={`${AMOUNT} text-transparent caret-(--fx-ink) data-editing:text-(--fx-ink)`}
            data-own-size
            inputMode="decimal"
            autoComplete="off"
            value={editing ? draft : value === null ? "" : formatAmount(value, code)}
            disabled={busy || value === null}
            onFocus={(event) => {
              onEdit();
              requestAnimationFrame(() => event.target.select());
            }}
            onBlur={onBlur}
            onChange={(event) => onDraftChange(cleanAmount(event.target.value, code))}
          />
          {!editing && (
            <span
              data-waiting={waiting || undefined}
              className={`${AMOUNT} pointer-events-none absolute inset-0 transition-opacity duration-200 ease-out data-waiting:opacity-40`}
              aria-hidden="true"
            >
              {value === null ? <span className="text-(--fx-quiet)">{shown}</span> : <Odometer value={shown} delay={settle} />}
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function Detail({ icon, label, children, aside }: { icon: typeof Clock01Icon; label: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-10 flex-none place-items-center rounded-full shadow-[inset_0_0_0_1px_var(--fx-line)] [&_svg]:size-[18px]">
        <HugeiconsIcon icon={icon} strokeWidth={1.7} aria-hidden="true" />
      </span>
      <div className="grid min-w-0 flex-1 gap-px">
        <span className="text-[12.5px] text-(--fx-muted)">{label}</span>
        <span className="flex items-baseline gap-1 text-[14.5px] font-semibold tabular-nums">{children}</span>
      </div>
      {aside && <span className="flex-none text-[14px] font-semibold tabular-nums">{aside}</span>}
    </div>
  );
}

function Details({
  from,
  to,
  rate,
  fee,
  failed,
  settle,
  arrival,
  waiting,
  onRetry,
}: {
  from: string;
  to: string;
  rate: number | null;
  fee: number | null;
  arrival: ReactNode;
  failed: boolean;
  settle: number;
  waiting: boolean;
  onRetry: () => void;
}) {
  let rateText: ReactNode;

  if (failed) {
    rateText = (
      <>
        Couldn't load today's rates.{" "}
        <button
          type="button"
          className="cursor-pointer border-0 bg-transparent p-0 font-semibold text-(--fx-ink) underline"
          onClick={onRetry}
        >
          Try again
        </button>
      </>
    );
  } else if (rate === null) {
    rateText = "Loading today's rates…";
  } else {
    rateText = (
      <>
        1 {from} = <Odometer value={rate >= 10 ? rate.toFixed(2) : rate.toFixed(4)} delay={settle} /> {to}
      </>
    );
  }

  return (
    <motion.div className="mt-2 grid gap-3.5 rounded-[20px] bg-(--fx-well) p-4 shadow-[0_1px_2px_rgb(24_24_27/0.04)]" {...PART}>
      <Detail icon={Exchange01Icon} label="Today's rate">
        {rateText}
      </Detail>
      <Detail
        icon={ReceiptTextIcon}
        label="Total fees"
        aside={
          fee !== null && (
            <span data-waiting={waiting || undefined} className="transition-opacity duration-200 ease-out data-waiting:opacity-40">
              <Odometer value={formatAmount(fee, from)} delay={settle} /> {from}
            </span>
          )
        }
      >
        Included in {from} amount
      </Detail>
      <Detail icon={Clock01Icon} label="Arrives">
        {arrival}
      </Detail>
    </motion.div>
  );
}

function SendButton({
  status,
  amount,
  code,
  disabled,
  onSend,
}: {
  status: SendStatus;
  amount: number;
  code: string;
  disabled: boolean;
  onSend: () => void;
}) {
  const label =
    status === "sending"
      ? "Sending"
      : `${status === "sent" ? "Sent" : "Send"} ${formatAmount(amount, code)} ${code}`;

  return (
    <motion.button
      type="button"
      data-status={status}
      className={`mt-3.5 grid h-[52px] cursor-pointer rounded-full border-0 bg-(--fx-ink) text-[15px] font-semibold text-(--fx-surface) transition-[background-color] duration-250 disabled:cursor-default disabled:opacity-35 data-[status=sent]:bg-[#15803d] data-[status=sent]:text-white ${FOCUS}`}
      disabled={disabled}
      aria-busy={status === "sending" || undefined}
      whileTap={{ scale: 1.03 }}
      onClick={() => status === "idle" && onSend()}
      {...PART}
    >
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={status}
          className="inline-flex items-center justify-center gap-[7px] [grid-area:1/1] [&_svg]:size-[17px]"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={FADE}
        >
          {status === "sending" && (
            <HugeiconsIcon icon={Loading03Icon} className="animate-spin motion-reduce:animate-none" strokeWidth={2} aria-hidden="true" />
          )}
          {status === "sent" && <HugeiconsIcon icon={Tick02Icon} strokeWidth={2.4} aria-hidden="true" />}
          {label}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

function Credit({ updated }: { updated: Date }) {
  const inPreview = useInPreview();
  const source = "Rates by ExchangeRate-API";

  return (
    <motion.p
      className="mt-2.5 mb-0.5 text-center text-[11.5px] text-(--fx-muted) [&_a]:text-inherit [&_a]:underline"
      {...PART}
    >
      {inPreview ? (
        source
      ) : (
        <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
          {source}
        </a>
      )}{" "}
      · {updated.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
    </motion.p>
  );
}

/* Card */

const otherSide = (side: Side): Side => (side === "send" ? "get" : "send");

export function CurrencyConverter({ arrival, ...options }: CurrencyConverterProps) {
  const converter = useCurrencyConverter(options);
  return <CurrencyConverterView converter={converter} arrival={arrival} />;
}

export function CurrencyConverterView({
  converter,
  arrival = "Today, in about 2 minutes",
  autoplaying = false,
}: {
  converter: CurrencyConverterState;
  arrival?: ReactNode;
  autoplaying?: boolean;
}) {
  const { from, to, fixed, draft, pending, transfer, status, picking } = converter;
  const id = useId();
  const card = useRef<HTMLElement>(null);
  const returnFocus = useRef<Side | null>(null);
  const [content, contentSize] = useMeasuredSize<HTMLDivElement>();
  const height = contentSize?.height ?? null;
  const [editing, setEditing] = useState<Side | null>(null);

  // Motion state is worked out from what changed, so a script driving the hook gets the same choreography.
  const [shown, setShown] = useState({ from, to, picking });
  const [turns, setTurns] = useState(0);
  const [crossing, setCrossing] = useState(false);
  const [away, setAway] = useState<Side | null>(null);
  if (shown.from !== from || shown.to !== to || shown.picking !== picking) {
    if (shown.from === to && shown.to === from && from !== to) {
      setTurns((count) => count + 1);
      setCrossing(true);
    }
    if (picking) setAway(otherSide(picking));
    setShown({ from, to, picking });
  }

  useEffect(() => {
    if (!crossing) return;
    const timer = setTimeout(() => setCrossing(false), DODGE_FOR);
    return () => clearTimeout(timer);
  }, [crossing]);

  useEffect(() => {
    if (picking || !away) return;
    const timer = setTimeout(() => setAway(null), RETURN_FOR);
    return () => clearTimeout(timer);
  }, [picking, away]);

  useEffect(() => {
    if (picking || !returnFocus.current) return;
    card.current
      ?.querySelector<HTMLElement>(`[data-well][data-side="${returnFocus.current}"] [data-trigger]`)
      ?.focus({ preventScroll: true });
    returnFocus.current = null;
  }, [picking]);

  const closeList = () => {
    if (!autoplaying) returnFocus.current = picking;
    converter.close();
  };

  const pickFromList = (code: string) => {
    if (!autoplaying) returnFocus.current = picking;
    converter.pick(code);
  };

  const busy = status !== "idle";
  const settle = crossing ? SWAP_SETTLE : 0;
  const valueOf = (side: Side) => (transfer ? (side === "send" ? transfer.sends : transfer.gets) : null);
  const chars = Math.max(
    transfer ? formatAmount(transfer.sends, from).length : 1,
    transfer ? formatAmount(transfer.gets, to).length : 1,
    editing ? draft.length : 1,
  );
  const notice =
    status === "sending"
      ? "Sending"
      : status === "sent" && transfer
        ? `Sent ${formatAmount(transfer.sends, from)} ${from}`
        : converter.ratesFailed
          ? "Couldn't load today's rates"
          : "";

  const well = (side: Side) => (
    <Well
      id={id}
      side={side}
      code={side === "send" ? from : to}
      value={valueOf(side)}
      draft={draft}
      fixed={fixed === side}
      editing={editing === side}
      failed={converter.ratesFailed}
      busy={busy}
      canPick={Boolean(transfer)}
      chars={chars}
      dodge={crossing && side === "get"}
      still={away === side}
      settle={settle}
      waiting={pending && fixed !== side}
      onEdit={() => {
        setEditing(side);
        converter.edit(side);
      }}
      onDraftChange={(typed) => converter.type(side, typed)}
      onBlur={() => {
        setEditing(null);
        converter.commit();
      }}
      onPick={() => converter.open(side)}
    />
  );

  return (
    <MotionConfig transition={SPRING} reducedMotion="user">
      <LayoutGroup>
        <motion.section
          ref={card}
          className={`fx not-prose relative box-border block w-[min(100%,420px)] overflow-clip rounded-[28px] bg-(--fx-surface) p-3 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_12px_28px_-20px_rgb(0_0_0/0.16)] dark:shadow-[0_1px_2px_rgb(0_0_0/0.28),0_12px_28px_-20px_rgb(0_0_0/0.48)] font-sans text-(--fx-ink) transition-[background-color] duration-300 data-picking:bg-(--fx-well) ${PALETTE}`}
          aria-label="Currency converter"
          data-picking={picking ?? undefined}
          initial={false}
          animate={{ height: height === null ? "auto" : height + CARD_PADDING * 2 }}
        >
          <div ref={content} className="relative">
            <AnimatePresence mode="popLayout" initial={false}>
              {picking ? (
                <motion.div key="list" className="grid" variants={LIST} initial={false} animate="shown" exit="leave">
                  <CurrencyList
                    side={picking}
                    code={picking === "send" ? from : to}
                    other={picking === "send" ? to : from}
                    codes={converter.currencies}
                    query={converter.query}
                    onQueryChange={converter.search}
                    focus={!autoplaying}
                    onPick={pickFromList}
                    onClose={closeList}
                  />
                </motion.div>
              ) : (
                <motion.div key="converter" className="grid">
                  <div className="relative grid gap-2">
                    {well("send")}
                    {well("get")}

                    <motion.button
                      type="button"
                      className={`absolute top-1/2 left-1/2 z-3 -mt-[22px] -ml-[22px] grid size-11 cursor-pointer place-items-center rounded-full border-0 bg-(--fx-surface) text-(--fx-ink) shadow-[0_0_0_4px_var(--fx-surface),0_0_0_5px_var(--fx-line)] [&_svg]:size-4 ${FOCUS}`}
                      disabled={busy || !transfer}
                      aria-label={`Swap: send ${to}, receive ${from}`}
                      {...PART}
                      animate={{ ...PART.animate, rotate: turns * 180 }}
                      whileTap={{ scale: 1.08 }}
                      onClick={converter.swap}
                    >
                      <HugeiconsIcon icon={ArrowUpDownIcon} aria-hidden="true" />
                    </motion.button>
                  </div>

                  <Details
                    from={from}
                    to={to}
                    rate={transfer?.rate ?? null}
                    fee={transfer?.fee ?? null}
                    arrival={arrival}
                    failed={converter.ratesFailed}
                    settle={settle}
                    waiting={pending}
                    onRetry={converter.retryRates}
                  />
                  <SendButton
                    status={status}
                    amount={transfer?.sends ?? 0}
                    code={from}
                    disabled={!transfer?.sends}
                    onSend={converter.send}
                  />
                  {converter.ratesUpdated && <Credit updated={converter.ratesUpdated} />}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <p className="sr-only" role="status">
            {autoplaying ? "" : notice}
          </p>
        </motion.section>
      </LayoutGroup>
    </MotionConfig>
  );
}

/* Docs demo */

// Long enough for the pretend send to finish and the button to return to Send.
const SEND_AND_SETTLE = 4100;

export function CurrencyConverterDemo({ playing }: { playing?: boolean }) {
  const converter = useCurrencyConverter();
  const root = useRef<HTMLDivElement>(null);
  const { type, open, search, pick, swap, send, reset } = converter;

  const autoplaying = useScript(root, playing, [
    ...["2", "25", "250", "2500"].map((typed) => [110, () => type("send", typed)] as const),
    [1300, () => {}],
    ...["5", "50", "500"].map((typed) => [130, () => type("get", typed)] as const),
    [1600, () => open("get")],
    ...["e", "eu", "eur"].map((typed) => [120, () => search(typed)] as const),
    [900, () => {}],
    [1500, () => pick("EUR")],
    [1600, swap],
    [SEND_AND_SETTLE, send],
    [1400, reset],
  ]);

  return (
    <div ref={root} className="contents">
      <CurrencyConverterView converter={converter} autoplaying={autoplaying} />
    </div>
  );
}
