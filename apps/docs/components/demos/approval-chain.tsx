"use client";

import { Attachment01Icon, Tick02Icon, Undo02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Remold } from "@remold-ui/react";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

import { useMeasuredHeight } from "./use-measured-height";
import { useScript } from "./use-script";

/* Data */

export interface Person {
  name: string;
  initials: string;
  role: string;
  hue: string;
}

export interface FundsRequest {
  amount: number;
  currency: string;
  title: string;
  attachment: string;
  submitted: string;
  requester: Person;
  approver: Person;
  /** Who it goes to after you approve. */
  next: Person;
}

export type Decision = "approved" | "changes";

export const EXAMPLE_REQUEST: FundsRequest = {
  amount: 4850,
  currency: "GBP",
  title: "Freight · Tema to Kumasi",
  attachment: "freight-quote.pdf",
  submitted: "28 Nov",
  requester: { name: "Kofi Mensah", initials: "KM", role: "Logistics", hue: "#7c5cdb" },
  approver: { name: "You", initials: "AD", role: "Head of Ops", hue: "#e5672b" },
  next: { name: "Priya Shah", initials: "PS", role: "Finance", hue: "#0b8ad9" },
};

/* Motion and styles */

// Raise to watch the choreography in slow motion.
const SLOW = 1;
const SPRING = { type: "spring" as const, duration: 0.5 * SLOW, bounce: 0.2 };
const QUICK = { duration: 0.14 * SLOW, ease: "easeOut" as const };
/** New surfaces wait for the ones moving out of their way. */
const ARRIVE_AFTER = 0.12 * SLOW;

/** A part that rises in a beat after the one before, and leaves quickly. */
const part = (delay = 0) => ({
  initial: { opacity: 0, scale: 0.94, filter: "blur(6px)" },
  animate: { opacity: 1, scale: 1, filter: "blur(0px)", transition: { ...SPRING, delay: delay * SLOW } },
  exit: { opacity: 0, scale: 0.94, filter: "blur(6px)", transition: QUICK },
});

// A neutral card; maroon and pink are the accent: buttons, the note field, the token and finished legs.
const PALETTE = [
  "[--ac-surface:#ffffff] [--ac-well:#f4f4f5] [--ac-line:rgb(24_24_27/0.08)] [--ac-track:rgb(24_24_27/0.22)] [--ac-ink:#18181b] [--ac-muted:#71717a] [--ac-back:#15803d]",
  "[--ac-accent:#2e0a0c] [--ac-on-accent:#fdd5f1] [--ac-soft:#fdd5f1] [--ac-on-soft:#2e0a0c] [--ac-soft-line:#f3a9d7]",
  "dark:[--ac-surface:#1c1c1f] dark:[--ac-well:#28282d] dark:[--ac-line:rgb(255_255_255/0.1)] dark:[--ac-track:rgb(255_255_255/0.26)] dark:[--ac-ink:#fafafa] dark:[--ac-muted:#a1a1aa] dark:[--ac-back:#4ade80]",
  "dark:[--ac-accent:#fdd5f1] dark:[--ac-on-accent:#2e0a0c] dark:[--ac-soft:#46161b] dark:[--ac-on-soft:#fdd5f1] dark:[--ac-soft-line:#7a2f45]",
].join(" ");

const FOCUS = "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--ac-accent)";
const BUTTON = `relative grid h-12 cursor-pointer place-items-center rounded-[16px] border-0 bg-transparent px-5 text-[15px] font-semibold whitespace-nowrap transition-opacity duration-150 ease-out active:scale-[0.97] disabled:cursor-default disabled:opacity-40 [&>*:not([data-surface])]:relative ${FOCUS}`;

/**
 * Each leg of the route is two lines on the same path: a dashed one that's always there, and a
 * solid one that only exists once the request has travelled that leg, so it draws itself in.
 */
// Connectors set pathLength="1" on each line, so dash lengths are fractions of a leg (about 48px), not pixels.
const ROUTE = [
  "relative [&_.rm-connector]:[stroke-width:2] [&_.rm-connector]:[stroke-linecap:round] [&_.rm-connector]:transition-[stroke] [&_.rm-connector]:duration-300",
  "[&_.rm-connector[data-line=road]]:stroke-(--ac-track) [&_.rm-connector[data-line=road]]:[stroke-width:2.5] [&_.rm-connector[data-line=road]]:[stroke-dasharray:0.001_0.12]! [&_.rm-connector[data-line=road]]:[stroke-dashoffset:0]!",
  "[&_.rm-connector[data-line=done]]:stroke-(--ac-accent) [&_.rm-connector[data-line=back]]:stroke-(--ac-back)",
].join(" ");

/**
 * The background of a control, carried between faces by its layoutId: the button you press
 * becomes the next face's button, then the summary. Its label is a separate part, so text never stretches.
 */
interface Faces {
  key: string;
  now: ReadonlySet<string>;
  before: ReadonlySet<string>;
}

const FacesContext = createContext<RefObject<Faces> | null>(null);

function Surface({ id, className, radius }: { id: string; className: string; radius: number }) {
  const faces = useContext(FacesContext)!;
  // A surface that came from the last face takes over from it; one with no origin fades in.
  const arriving = !faces.current.before.has(id);

  return (
    <motion.span
      layoutId={id}
      // Only travel between faces; a field growing as you type just moves it along.
      layoutDependency={faces.current.key}
      data-surface=""
      className={`absolute inset-0 ${className}`}
      layoutCrossfade={false}
      initial={arriving ? { opacity: 0, scale: 0.96 } : false}
      animate={{ opacity: 1, scale: 1, transition: { ...SPRING, delay: arriving ? ARRIVE_AFTER : 0 } }}
      exit="gone"
      variants={{
        // Read when it leaves: hand over at once if the new face has this surface, otherwise shrink away.
        gone: () =>
          faces.current.now.has(id)
            ? { opacity: 0, transition: { duration: 0 } }
            : { opacity: 0, scale: 0.96, transition: { duration: 0.1 * SLOW, ease: "easeOut" } },
      }}
      style={{ borderRadius: radius }}
      aria-hidden="true"
    />
  );
}

const PRIMARY = "ac-primary";
const SECONDARY = "ac-secondary";
const FIELD = "ac-field";
/** The surface of the button you pressed for each answer. */
const SURFACE_OF: Record<Decision, string> = { approved: PRIMARY, changes: SECONDARY };

const shortMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(amount);

type StopState = "done" | "current" | "waiting" | "back";

function Stop({
  person,
  id,
  from,
  travelled,
  line,
  tone,
  state,
  status,
  token,
}: {
  person: Person;
  id: string;
  /** The stop before this one, if any. */
  from?: string;
  /** Whether the request has come along the leg from the previous stop. */
  travelled?: boolean;
  /** How the travelled leg into this stop is drawn. */
  line?: "done" | "back";
  /** How this stop's status reads. */
  tone?: "done" | "back";
  state: StopState;
  status: string;
  /** The request's amount, shown on whoever holds it. It slides to the next holder. */
  token?: string;
}) {
  return (
    <li className="grid justify-items-center gap-[18px] text-center">
      <span className="relative grid size-14 place-items-center">
        {/* Lines leave a little right of the avatar, level with its middle, and stop a little short of the next. */}
        {from && (
          <>
            <span className="absolute inset-y-0 -left-3 w-px" data-rm-link={from} data-rm-line="road" aria-hidden="true" />
            <span
              className="absolute inset-y-0 -left-3 w-px"
              data-rm-link={travelled ? `${from}-done` : undefined}
              data-rm-line={line}
              aria-hidden="true"
            />
          </>
        )}
        <span className="absolute top-[calc(50%-1px)] -right-3 h-px w-px" data-rm-anchor={id} aria-hidden="true" />
        <span className="absolute top-[calc(50%-1px)] -right-3 h-px w-px" data-rm-anchor={`${id}-done`} aria-hidden="true" />

        <span
          data-state={state}
          className="grid size-14 place-items-center rounded-full bg-(--hue) text-[16px] font-semibold text-white transition-[opacity,filter] duration-300 data-[state=waiting]:opacity-35 data-[state=waiting]:grayscale-[0.6]"
          style={{ "--hue": person.hue } as CSSProperties}
          aria-hidden="true"
        >
          {person.initials}
        </span>

        {token && (
          <span className="absolute inset-x-[-20px] -bottom-3 flex justify-center">
            <motion.span
              layoutId="ac-token"
              layout="position"
              className="z-1 inline-flex h-[26px] items-center rounded-full bg-(--ac-accent) px-3 text-[12.5px] font-semibold whitespace-nowrap text-(--ac-on-accent) tabular-nums shadow-[0_0_0_2.5px_var(--ac-surface)]"
            >
              {token}
            </motion.span>
          </span>
        )}

        <AnimatePresence initial={false}>
          {(state === "done" || state === "back") && (
            <motion.span
              key={state}
              data-state={state}
              className="absolute -top-0.5 -right-0.5 grid size-5 place-items-center rounded-full bg-(--ac-accent) text-(--ac-on-accent) shadow-[0_0_0_2.5px_var(--ac-surface)] data-[state=back]:bg-(--ac-back) [&_svg]:size-[11px]"
              initial={{ scale: 0 }}
              animate={{ scale: 1, transition: { ...SPRING, delay: 0.15 } }}
              exit={{ scale: 0, transition: QUICK }}
              aria-hidden="true"
            >
              <HugeiconsIcon icon={state === "back" ? Undo02Icon : Tick02Icon} strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span className="grid gap-1">
        <span className="text-[14.5px] leading-tight font-semibold tracking-[-0.01em]">{person.name}</span>
        <span
          data-tone={tone}
          className="text-[12.5px] leading-tight text-(--ac-muted) data-[tone=back]:font-medium data-[tone=back]:text-(--ac-back) data-[tone=done]:font-medium data-[tone=done]:text-(--ac-ink)"
        >
          <Remold.Text>{status}</Remold.Text>
        </span>
      </span>
    </li>
  );
}

/* Component */

export interface ApprovalChainProps {
  request?: FundsRequest;
  decision: Decision | null;
  note: string;
  onDecide: (decision: Decision, note: string) => void;
  onUndo: () => void;
  /** Which answer is being written. Leave out to let the card manage it. */
  composing?: Decision | null;
  onComposingChange?: (composing: Decision | null) => void;
  draft?: string;
  onDraftChange?: (draft: string) => void;
  /** Leave focus alone, for a scripted demo. */
  autoplaying?: boolean;
}

export function ApprovalChain({
  request = EXAMPLE_REQUEST,
  decision,
  note,
  onDecide,
  onUndo,
  composing: heldComposing,
  onComposingChange,
  draft: heldDraft,
  onDraftChange,
  autoplaying = false,
}: ApprovalChainProps) {
  const [measure, height] = useMeasuredHeight();
  const [ownComposing, setOwnComposing] = useState<Decision | null>(null);
  const [ownDraft, setOwnDraft] = useState("");
  const composing = heldComposing === undefined ? ownComposing : heldComposing;
  const draft = heldDraft === undefined ? ownDraft : heldDraft;
  const field = useRef<HTMLTextAreaElement>(null);

  const setDraft = (next: string) => {
    setOwnDraft(next);
    onDraftChange?.(next);
  };

  const compose = (next: Decision | null) => {
    setOwnComposing(next);
    onComposingChange?.(next);
    if (next === null) setDraft("");
  };

  useEffect(() => {
    if (composing && !autoplaying) field.current?.focus();
  }, [composing, autoplaying]);

  const confirm = () => {
    if (!composing) return;
    if (composing === "changes" && !draft.trim()) return field.current?.focus();
    onDecide(composing, draft.trim());
    compose(null);
  };

  const { requester, approver, next } = request;
  const first = (person: Person) => person.name.split(" ")[0]!;
  const approved = decision === "approved";
  const sentBack = decision === "changes";
  const token = shortMoney(request.amount, request.currency);
  const pill = approved ? `With ${first(next)}` : sentBack ? `Back with ${first(requester)}` : "Needs your approval";

  // Which surfaces the face on screen has, and which the one before had.
  const face = decision ? `decided-${decision}-${note ? "note" : "plain"}` : composing ? `compose-${composing}` : "review";
  const surfaces = decision ? [SURFACE_OF[decision], ...(note ? [FIELD] : [])] : composing ? [FIELD, PRIMARY, SECONDARY] : [PRIMARY, SECONDARY];
  const faces = useRef<Faces>({ key: face, now: new Set(surfaces), before: new Set(surfaces) });
  if (faces.current.key !== face) faces.current = { key: face, now: new Set(surfaces), before: faces.current.now };

  return (
    <MotionConfig transition={SPRING} reducedMotion="user">
      <FacesContext.Provider value={faces}>
      <LayoutGroup>
        <motion.section
          aria-label={`Funds request from ${requester.name}`}
          className={`not-prose w-[min(100%,448px)] overflow-clip rounded-[32px] bg-(--ac-surface) font-sans text-(--ac-ink) ${PALETTE}`}
          initial={false}
          animate={{ height: height ?? "auto" }}
        >
          <div ref={measure} className="grid gap-7 p-6 pt-5">
            <header className="flex items-center justify-between">
              <span className="text-[13.5px] font-medium text-(--ac-muted)">Funds request · {request.submitted}</span>
              <span
                data-decision={decision ?? undefined}
                className="rounded-full bg-(--ac-well) px-3 py-1.5 text-[12.5px] font-semibold whitespace-nowrap transition-[color] duration-300 data-[decision=approved]:bg-(--ac-soft) data-[decision=approved]:text-(--ac-on-soft) data-[decision=changes]:text-(--ac-back)"
                role="status"
              >
                <Remold.Text>{pill}</Remold.Text>
              </span>
            </header>

            <Remold.Connectors shape="straight" end="side" gap={0} className={ROUTE}>
              {/* The request travels: it sits on whoever has it now. */}
              <ol className="m-0 grid list-none grid-cols-3 p-0" aria-label="Approval route">
                <Stop
                  person={requester}
                  id="requester"
                  state={sentBack ? "back" : "done"}
                  status={sentBack ? "Editing" : `Asked ${request.submitted}`}
                  tone={sentBack ? "back" : undefined}
                  token={sentBack ? token : undefined}
                />
                <Stop
                  person={approver}
                  id="approver"
                  from="requester"
                  travelled
                  line={sentBack ? "back" : "done"}
                  tone={approved ? "done" : sentBack ? "back" : undefined}
                  state={approved ? "done" : sentBack ? "back" : "current"}
                  status={approved ? "Approved" : sentBack ? "Sent back" : "Your turn"}
                  token={decision ? undefined : token}
                />
                <Stop
                  person={next}
                  id="next"
                  from="approver"
                  travelled={approved}
                  line="done"
                  state={approved ? "current" : "waiting"}
                  status={approved ? "Reviewing" : next.role}
                  token={approved ? token : undefined}
                />
              </ol>
            </Remold.Connectors>

            <div className="grid justify-items-center gap-2 rounded-[24px] bg-(--ac-well) px-5 py-7 text-center">
              <span className="text-[48px] leading-none font-bold tracking-[-0.04em] tabular-nums">
                {money(request.amount, request.currency)}
              </span>
              <span className="flex items-center gap-1.5 text-[15px] text-(--ac-muted)">
                {request.title}
                <span
                  className="grid size-6 place-items-center rounded-full text-(--ac-muted) [&_svg]:size-3.5"
                  title={request.attachment}
                  role="img"
                  aria-label={`Attached: ${request.attachment}`}
                >
                  <HugeiconsIcon icon={Attachment01Icon} strokeWidth={1.8} />
                </span>
              </span>
            </div>

            <div className="grid">
              <AnimatePresence initial={false} mode="popLayout">
                {decision ? (
                  <motion.div key="decided" className="grid gap-3">
                    <div
                      data-decision={decision}
                      className="relative flex h-12 items-center justify-between gap-3 px-5 text-[15px] font-semibold text-(--ac-on-accent) data-[decision=changes]:text-white dark:data-[decision=changes]:text-[#052e16] [&>*:not([data-surface])]:relative"
                    >
                      <Surface
                        id={SURFACE_OF[decision]}
                        className={approved ? "bg-(--ac-accent)" : "bg-(--ac-back)"}
                        radius={16}
                      />
                      <motion.span className="flex items-center gap-2 [&_svg]:size-4" {...part(0.08)}>
                        <HugeiconsIcon icon={approved ? Tick02Icon : Undo02Icon} strokeWidth={2.4} aria-hidden="true" />
                        {approved ? `Approved · sent to ${first(next)}` : `Sent back to ${first(requester)}`}
                      </motion.span>
                      <motion.button
                        type="button"
                        className={`cursor-pointer rounded-md border-0 bg-transparent p-0 text-[13px] font-semibold text-inherit underline underline-offset-[3px] opacity-80 ${FOCUS}`}
                        onClick={onUndo}
                        {...part(0.12)}
                      >
                        Undo
                      </motion.button>
                    </div>
                    {note && (
                      <p className="relative m-0 px-4 py-3 text-[15px] leading-[1.45] [&>*:not([data-surface])]:relative">
                        <Surface id={FIELD} className="bg-(--ac-well)" radius={16} />
                        <motion.span className="block" {...part(0.06)}>
                          {note}
                        </motion.span>
                      </p>
                    )}
                  </motion.div>
                ) : composing ? (
                  <motion.div key="compose" className="grid gap-3">
                    <span className="grid grid-cols-[auto_1fr] gap-2.5">
                      <button type="button" className={`${BUTTON} text-(--ac-on-soft)`} onClick={() => compose(null)}>
                        <Surface id={composing === "approved" ? SECONDARY : PRIMARY} className="bg-(--ac-soft)" radius={16} />
                        <motion.span {...part(0.03)}>Cancel</motion.span>
                      </button>
                      <button
                        type="button"
                        className={`${BUTTON} ${composing === "approved" ? "text-(--ac-on-accent)" : "text-white dark:text-[#052e16]"}`}
                        disabled={composing === "changes" && !draft.trim()}
                        onClick={confirm}
                      >
                        <Surface
                          id={SURFACE_OF[composing]}
                          className={composing === "approved" ? "bg-(--ac-accent)" : "bg-(--ac-back)"}
                          radius={16}
                        />
                        <motion.span {...part(0.04)}>
                          {composing === "approved"
                            ? `Approve ${money(request.amount, request.currency)}`
                            : `Send back to ${first(requester)}`}
                        </motion.span>
                      </button>
                    </span>
                    <label className="relative grid px-4 pt-3.5 pb-2.5 [&>[data-surface]]:shadow-[inset_0_0_0_1.5px_color-mix(in_oklab,var(--ac-accent)_45%,transparent)] [&>[data-surface]]:transition-[box-shadow] [&>[data-surface]]:duration-150 has-[textarea:focus-visible]:[&>[data-surface]]:shadow-[inset_0_0_0_1.5px_var(--ac-accent)] [&>*:not([data-surface])]:relative">
                      <Surface id={FIELD} className="bg-(--ac-well)" radius={16} />
                      <span className="sr-only">
                        {composing === "approved" ? `Note for ${first(requester)}, optional` : `What should ${first(requester)} change?`}
                      </span>
                      <motion.textarea
                        ref={field}
                        rows={2}
                        value={draft}
                        placeholder={
                          composing === "approved"
                            ? `Add a note for ${first(requester)} (optional)`
                            : `What should ${first(requester)} change?`
                        }
                        className="max-h-[132px] min-h-[46px] w-full resize-none border-0 bg-transparent p-0 font-[inherit] text-[15px] leading-[1.5] text-(--ac-ink) outline-none [field-sizing:content] placeholder:text-(--ac-muted)"
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") compose(null);
                          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                            event.preventDefault();
                            confirm();
                          }
                        }}
                        {...part(0.18)}
                      />
                      <motion.span className="justify-self-end text-[12px] text-(--ac-muted)" aria-hidden="true" {...part(0.22)}>
                        ⌘ Enter to {composing === "approved" ? "approve" : "send back"}
                      </motion.span>
                    </label>
                  </motion.div>
                ) : (
                  <motion.div key="actions" className="grid grid-cols-[auto_1fr] gap-2.5">
                    <button type="button" className={`${BUTTON} text-(--ac-on-soft)`} onClick={() => compose("changes")}>
                      <Surface id={SECONDARY} className="bg-(--ac-soft)" radius={16} />
                      <motion.span {...part(0.06)}>Request changes</motion.span>
                    </button>
                    <button type="button" className={`${BUTTON} text-(--ac-on-accent)`} onClick={() => compose("approved")}>
                      <Surface id={PRIMARY} className="bg-(--ac-accent)" radius={16} />
                      <motion.span {...part(0.08)}>Approve</motion.span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.section>
      </LayoutGroup>
      </FacesContext.Provider>
    </MotionConfig>
  );
}

/* Docs demo */

const APPROVE_NOTE = "Approved, book the earlier sailing.";
const CHANGES_NOTE = "Get a second quote before we commit.";

export function ApprovalChainDemo({ playing }: { playing?: boolean }) {
  const [decision, setDecision] = useState<Decision | null>(null);
  const [note, setNote] = useState("");
  const [composing, setComposing] = useState<Decision | null>(null);
  const [draft, setDraft] = useState("");
  const root = useRef<HTMLDivElement>(null);

  const typeOut = (text: string, every: number) =>
    [...text].map((_, index) => [every, () => setDraft(text.slice(0, index + 1))] as const);

  const decide = (next: Decision, text: string) => () => {
    setDecision(next);
    setNote(text);
    setComposing(null);
    setDraft("");
  };

  const reset = () => {
    setDecision(null);
    setNote("");
    setComposing(null);
    setDraft("");
  };

  const autoplaying = useScript(root, playing, [
    [1400, () => setComposing("approved")],
    ...typeOut(APPROVE_NOTE, 45),
    [800, decide("approved", APPROVE_NOTE)],
    [3200, reset],
    [1400, () => setComposing("changes")],
    ...typeOut(CHANGES_NOTE, 40),
    [800, decide("changes", CHANGES_NOTE)],
    [3200, reset],
  ]);

  return (
    <div ref={root} className="contents">
      <ApprovalChain
        decision={decision}
        note={note}
        onDecide={(next, text) => {
          setDecision(next);
          setNote(text);
        }}
        onUndo={reset}
        composing={composing}
        onComposingChange={setComposing}
        draft={draft}
        onDraftChange={setDraft}
        autoplaying={autoplaying}
      />
    </div>
  );
}
