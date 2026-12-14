"use client";

import { useEffect, useRef } from "react";
import type { HeadingAlias } from "@/shared/markdown/heading-aliases";
import { findHeading, openAncestorDetails } from "./use-active-heading";

export function scrollToDocumentHash(aliases?: HeadingAlias[]): void {
  const hash = window.location.hash;
  if (hash.length < 2) return;
  let slug = hash.slice(1);
  try {
    slug = decodeURIComponent(slug);
  } catch {
    // Use it as written.
  }
  let target = findHeading(slug);
  if (!target) {
    const alias = aliases?.find(([from]) => from === slug);
    if (alias) target = findHeading(alias[1]);
  }
  if (target) {
    openAncestorDetails(target);
    target.scrollIntoView({ block: "start" });
  }
}

/**
 * A linked heading can arrive after browser navigation, behind a loading
 * skeleton. Also handle in-page links to an old slug. Updating aliases on
 * autosave must never scroll the author away from the caret.
 */
export function useScrollToHash(documentKey: string, aliases?: HeadingAlias[]): void {
  const latest = useRef(aliases);
  useEffect(() => { latest.current = aliases; }, [aliases]);
  useEffect(() => {
    const scroll = () => scrollToDocumentHash(latest.current);
    scroll();
    window.addEventListener("hashchange", scroll);
    return () => window.removeEventListener("hashchange", scroll);
  }, [documentKey]);
}
