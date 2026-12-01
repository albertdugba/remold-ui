"use client";

import { useEffect, useRef, useState } from "react";

/* Public API */

export type Side = "send" | "get";
export type SendStatus = "idle" | "sending" | "sent";

/** A fee of `share` of what you send, plus `fixedUsd` US dollars converted into the sending currency. */
export interface FeeModel {
  share: number;
  fixedUsd: number;
}

export interface Transfer {
  from: string;
  to: string;
  rate: number;
  sends: number;
  gets: number;
  fee: number;
}

export interface CurrencyConverterOptions {
  defaultFrom?: string;
  defaultTo?: string;
  defaultAmount?: string;
  fee?: FeeModel;
  /** Called with the quote when Send is pressed. The button shows Sending until it settles. */
  onSend?: (transfer: Transfer) => Promise<void> | void;
}

export const EXAMPLE_FEE: FeeModel = { share: 0.0041, fixedUsd: 0.45 };

/* Currencies */

const currencyNames = new Intl.DisplayNames(["en"], { type: "currency" });

export function currencyName(code: string) {
  return currencyNames.of(code) ?? code;
}

// Most codes start with their country's two letters. A few don't.
const FLAG_REGIONS: Record<string, string> = { ANG: "CW" };
const REGIONAL_INDICATOR_A = 0x1f1e6;

export function currencyFlag(code: string) {
  const region = FLAG_REGIONS[code] ?? code.slice(0, 2);
  const letters = [...region].map((letter) => REGIONAL_INDICATOR_A + letter.charCodeAt(0) - 65);

  return String.fromCodePoint(...letters);
}

function decimalsOf(code: string) {
  const options = new Intl.NumberFormat("en-US", { style: "currency", currency: code }).resolvedOptions();

  return options.maximumFractionDigits ?? 2;
}

export function formatAmount(value: number, code: string) {
  const decimals = decimalsOf(code);

  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** The amount as someone would type it: no grouping, no trailing zeros. */
function plainAmount(value: number, code: string) {
  return String(Number(value.toFixed(decimalsOf(code))));
}

/** Keeps digits and one decimal point, with no more decimals than the currency uses. */
export function cleanAmount(typed: string, code: string) {
  const [whole = "", ...rest] = typed.replace(/[^\d.]/g, "").split(".");
  const decimals = decimalsOf(code);

  if (rest.length && decimals) return `${whole.slice(0, 9)}.${rest.join("").slice(0, decimals)}`;

  return whole.slice(0, 9);
}

/* Rates */

const RATES_URL = "https://open.er-api.com/v6/latest/USD";

interface Rates {
  perUsd: Record<string, number>;
  updated: Date;
}

// One request shared by every converter on the page.
let ratesRequest: Promise<Rates> | null = null;

function fetchRates(): Promise<Rates> {
  return fetch(RATES_URL)
    .then((response) => response.json())
    .then((body) => ({
      perUsd: body.rates,
      updated: new Date(body.time_last_update_utc),
    }));
}

function useRates() {
  const [rates, setRates] = useState<Rates | null>(null);
  const [failed, setFailed] = useState(false);

  const load = () => {
    setFailed(false);
    ratesRequest ??= fetchRates();

    ratesRequest.then(setRates, () => {
      ratesRequest = null;
      setFailed(true);
    });
  };

  useEffect(load, []);

  return { rates, failed, retry: load };
}

/* Pricing */

/**
 * Works out both sides of a transfer from the side the person typed in.
 * The fee is taken from what you send, so fixing what they get solves for the send amount.
 */
export function quoteTransfer(amount: number, fixed: Side, rate: number, fee: { share: number; fixed: number }) {
  if (!amount) return { sends: 0, gets: 0, fee: 0 };

  const sends = fixed === "send" ? amount : (amount / rate + fee.fixed) / (1 - fee.share);
  const charged = sends * fee.share + fee.fixed;
  const gets = fixed === "get" ? amount : Math.max(0, sends - charged) * rate;

  return { sends, gets, fee: charged };
}

/* State */

const QUOTE_AFTER = 600;
const SENT_FOR = 2400;

const pretendSend = () => new Promise<void>((resolve) => setTimeout(resolve, 1100));

export function useCurrencyConverter({
  defaultFrom = "GBP",
  defaultTo = "USD",
  defaultAmount = "1000",
  fee = EXAMPLE_FEE,
  onSend = pretendSend,
}: CurrencyConverterOptions = {}) {
  const { rates, failed, retry } = useRates();

  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [fixed, setFixed] = useState<Side>("send");
  const [draft, setDraft] = useState(defaultAmount);
  const [quoted, setQuoted] = useState(defaultAmount);
  const [status, setStatus] = useState<SendStatus>("idle");

  const [picking, setPicking] = useState<Side | null>(null);
  const [query, setQuery] = useState("");
  const sentTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Quote once typing settles, not on every key.
  useEffect(() => {
    if (draft === quoted) return;

    const timer = setTimeout(() => setQuoted(draft), QUOTE_AFTER);

    return () => clearTimeout(timer);
  }, [draft, quoted]);

  useEffect(() => () => clearTimeout(sentTimer.current), []);

  const codeOf = (side: Side) => (side === "send" ? from : to);

  let transfer: Transfer | null = null;
  if (rates) {
    const rate = rates.perUsd[to]! / rates.perUsd[from]!;
    const fixedFee = fee.fixedUsd * rates.perUsd[from]!;
    const quote = quoteTransfer(Number(quoted) || 0, fixed, rate, { share: fee.share, fixed: fixedFee });

    transfer = { from, to, rate, ...quote };
  }

  const currencies = rates
    ? Object.keys(rates.perUsd)
        .filter((code) => !code.startsWith("X"))
        .sort()
    : [from, to];

  const type = (side: Side, typed: string) => {
    setFixed(side);
    setDraft(cleanAmount(typed, codeOf(side)));
  };

  const edit = (side: Side) => {
    if (side === fixed || !transfer) return;

    const value = side === "send" ? transfer.sends : transfer.gets;
    const next = value ? plainAmount(value, codeOf(side)) : "";

    setFixed(side);
    setDraft(next);
    setQuoted(next);
  };

  const commit = () => setQuoted(draft);

  const open = (side: Side) => {
    setQuery("");
    setPicking(side);
  };

  const close = () => setPicking(null);

  const swap = () => {
    setFrom(to);
    setTo(from);
  };

  const pick = (code: string) => {
    if (picking === null) return;

    if (code === codeOf(picking === "send" ? "get" : "send")) swap();
    else if (picking === "send") setFrom(code);
    else setTo(code);

    close();
  };

  const send = async () => {
    if (status !== "idle" || !transfer?.sends) return;

    setStatus("sending");

    try {
      await onSend(transfer);
      setStatus("sent");
      sentTimer.current = setTimeout(() => setStatus("idle"), SENT_FOR);
    } catch {
      setStatus("idle");
    }
  };

  const reset = () => {
    setFrom(defaultFrom);
    setTo(defaultTo);
    setFixed("send");
    setDraft(defaultAmount);
    setQuoted(defaultAmount);
  };

  return {
    // What's showing
    from,
    to,
    fixed,
    draft,
    pending: draft !== quoted,
    transfer,
    status,

    // The currency list
    picking,
    query,
    currencies,

    // Rates
    ratesUpdated: rates?.updated ?? null,
    ratesFailed: failed,
    retryRates: retry,

    // Actions
    type,
    edit,
    commit,
    open,
    close,
    pick,
    swap,
    send,
    reset,
    search: setQuery,
  };
}

export type CurrencyConverterState = ReturnType<typeof useCurrencyConverter>;
