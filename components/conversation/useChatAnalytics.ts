"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { analyticsAllowed, changeAnalyticsConsent, CONSENT_KEY, flushAnalytics, resetAnalyticsMemory, track } from "../../lib/analytics/client";
import type { EventMeta, EventName, Product } from "../../lib/analytics/events";

type Booking = { id: string; product: Product; search: string; stage: NonNullable<EventMeta["stage"]> };
type SearchIds = Partial<Record<Product, string>>;

export function useChatAnalytics(conversation: string, root: React.RefObject<HTMLDivElement | null>) {
  const [enabled, setEnabled] = useState(false);
  const [searchIds, setSearchIds] = useState<SearchIds>({});
  const booking = useRef<Booking | null>(null);

  useEffect(() => {
    const sync = () => setEnabled(analyticsAllowed());
    sync();
    const storage = (event: StorageEvent) => {
      if (event.key !== CONSENT_KEY && event.key !== null) return;
      if (!analyticsAllowed()) resetAnalyticsMemory();
      sync();
    };
    window.addEventListener(CONSENT_KEY, sync);
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener(CONSENT_KEY, sync);
      window.removeEventListener("storage", storage);
    };
  }, []);
  useEffect(() => {
    if (!enabled) {
      booking.current = null;
      setSearchIds({});
      return;
    }
    track(conversation, "conversation_started");
    const flush = () => void flushAnalytics();
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [conversation, enabled]);

  useEffect(() => {
    const container = root.current;
    if (!enabled || !container || typeof IntersectionObserver === "undefined") return;
    const observed = new Set<Element>();
    const intersection = new IntersectionObserver(entries => {
      if (document.visibilityState !== "visible") return;
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !(target instanceof HTMLElement)) continue;
        const { mylzSearch: search, mylzProduct, mylzOption: option, mylzCount: count, mylzNonstop, mylzCabin, mylzStars } = target.dataset;
        if (!search || mylzProduct !== "flight" && mylzProduct !== "hotel") continue;
        const product = mylzProduct;
        if (count !== undefined) track(conversation, "search_results_displayed", { product, count: Number(count) }, { search, once: search });
        if (option) {
          // Card exposure also establishes that this search's results reached the viewport.
          track(conversation, "search_results_displayed", { product }, { search, once: search });
          track(conversation, "result_card_viewed", { product, option, ...(mylzNonstop ? { nonstop: mylzNonstop === "true" } : {}), ...(mylzCabin ? { cabin: mylzCabin } : {}), ...(mylzStars ? { stars: Number(mylzStars) } : {}) }, { search, once: search + "/" + option });
        }
      }
    }, { threshold: 0.15 });
    let frame = 0;
    const scan = () => {
      frame = 0;
      for (const element of observed) {
        if (container.contains(element)) continue;
        observed.delete(element);
        intersection.unobserve(element);
      }
      for (const element of container.querySelectorAll("[data-mylz-search]")) {
        if (observed.has(element)) continue;
        observed.add(element);
        intersection.observe(element);
      }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(scan); };
    const mutations = new MutationObserver(changes => {
      for (const change of changes) {
        if (change.type !== "attributes" || !(change.target instanceof Element)) continue;
        intersection.unobserve(change.target);
        observed.delete(change.target);
      }
      schedule();
    });
    mutations.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-mylz-search", "data-mylz-count"] });
    const refresh = () => {
      intersection.disconnect();
      observed.clear();
      schedule();
    };
    document.addEventListener("visibilitychange", refresh);
    scan();
    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      intersection.disconnect();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [conversation, enabled, root]);

  const record = useCallback((name: EventName, meta?: EventMeta, search?: string, once?: string, learn?: boolean) => {
    track(conversation, name, meta, { search, once, learn });
  }, [conversation]);

  const startSearch = useCallback((product: Product, destination: string, budget: Partial<EventMeta>, amendment: boolean) => {
    if (!analyticsAllowed()) return;
    const search = crypto.randomUUID();
    record("intent_identified", { intent: product });
    record("destination_searched", { product, destination, ...budget }, search);
    record(product === "flight" ? "flight_search_performed" : "hotel_search_performed", { product, destination, ...budget }, search);
    if (amendment) record("criteria_modified", { product, destination }, search);
    return search;
  }, [record]);

  const showSearch = useCallback((product: Product, search?: string) => {
    setSearchIds(ids => ({ ...ids, [product]: search }));
  }, []);

  function option(name: "option_selected" | "result_card_viewed", product: Product, optionId: string, nonstop?: boolean, offeredChoice?: boolean) {
    const search = searchIds[product];
    if (!search || !/^[fs]\d{1,4}$/.test(optionId)) return;
    record("search_results_displayed", { product }, search, search);
    track(conversation, name, { product, option: optionId, ...(nonstop === undefined ? {} : { nonstop }) },
      { search, once: search + "/" + optionId, offeredChoice });
  }

  function beginBooking(product: Product) {
    const search = searchIds[product];
    if (!search || !analyticsAllowed()) return;
    if (booking.current?.product === product && booking.current.search === search) return;
    endBooking("booking_abandoned", "edited");
    const attempt: Booking = { id: crypto.randomUUID(), product, search, stage: "review" };
    booking.current = attempt;
    track(conversation, "booking_initiated", { product, stage: "review" }, { search, booking: attempt.id });
  }

  function bookingStage(stage: Booking["stage"]) {
    const active = booking.current;
    if (!active || active.stage === stage) return;
    active.stage = stage;
    track(conversation, "booking_stage_viewed", { product: active.product, stage }, { search: active.search, booking: active.id });
  }

  function endBooking(name: "booking_completed" | "booking_abandoned" | "booking_error", reason?: EventMeta["reason"]) {
    const active = booking.current;
    if (!active) return;
    if (name !== "booking_error") booking.current = null;
    track(conversation, name, { product: active.product, stage: name === "booking_completed" ? "confirmation" : active.stage, ...(reason ? { reason } : {}) },
      { search: active.search, booking: active.id, once: name === "booking_error" ? undefined : active.id });
  }

  return { enabled, searchIds, record, startSearch, showSearch, option, beginBooking, bookingStage, endBooking, changeConsent: changeAnalyticsConsent };
}
