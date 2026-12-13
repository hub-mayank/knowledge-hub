"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { FOCUS_MODE_SHORTCUT } from "@/components/actions/action-registry";
import { isBoolean, usePersistedJson } from "@/components/shell/use-persisted-state";
import { matchesShortcut } from "@/lib/shortcut-keys";

// Use the visible caret when possible. Reading without a selection follows the
// first visible block instead, even if reflow changed every preceding line.
function readingAnchor(pane: HTMLElement) {
  const { top, bottom } = pane.getBoundingClientRect();
  const selection = window.getSelection();
  if (selection?.focusNode && pane.contains(selection.focusNode)) {
    const caret = document.createRange();
    caret.setStart(selection.focusNode, selection.focusOffset);
    caret.collapse(true);
    const box = caret.getBoundingClientRect();
    if (box.height && box.top >= top + 48 && box.bottom < bottom) return caret;
  }
  for (const block of pane.querySelectorAll("article :is(p,h1,h2,h3,h4,h5,h6,pre,table)")) {
    const box = block.getBoundingClientRect();
    if (box.height && box.bottom > top + 48 && box.top < bottom) return block;
  }
}

export function useFocusMode(ref: RefObject<HTMLDivElement | null>, documentId: string) {
  const [font, setFont] = usePersistedJson("kh.focus.font", "Default", (v): v is string => v === "Default" || v === "Serif" || v === "Mono");
  const [size, setSize] = usePersistedJson("kh.focus.size", "Normal", (v): v is string => v === "Small" || v === "Normal" || v === "Large");
  const [progress, setProgress] = usePersistedJson("kh.focus.progress", false, isBoolean);
  const [spotlight, setSpotlight] = usePersistedJson("kh.focus.spotlight", false, isBoolean);
  const [typewriter, setTypewriter] = usePersistedJson("kh.focus.typewriter", false, isBoolean);
  const [narrow, setNarrow] = usePersistedJson("kh.focus.narrow", false, isBoolean);
  const [relaxed, setRelaxed] = usePersistedJson("kh.focus.relaxed", false, isBoolean);
  const [pinned, setPinned] = usePersistedJson("kh.focus.pinned", false, isBoolean);
  // null opts out. A remembered false means the reader deliberately left focus mode.
  const [saved, save, ready] = usePersistedJson<boolean | null>(
    "kh.focus.note." + documentId, null, isBoolean,
  );
  useLayoutEffect(() => {
    if (ready) document.documentElement.removeAttribute("data-initial-focus");
    return () => { document.documentElement.removeAttribute("data-initial-focus"); };
  }, [ready]);
  const [session, setSession] = useState<{ id: string; active: boolean }>();
  const active = session?.id === documentId ? session.active : ready && saved === true;
  const remember = ready && saved !== null;
  const setRemember = (enabled: boolean) => {
    setSession({ id: documentId, active });
    save(enabled ? active : null);
  };
  const restore = useRef<(() => void) | null>(null);
  const previousField = useRef<HTMLElement | null>(null);
  const prepareLayout = useCallback(() => {
    const pane = ref.current;
    if (!pane) return;
    const anchor = readingAnchor(pane);
    const y = anchor?.getBoundingClientRect().top;
    const column = pane.querySelector<HTMLElement>(".kh-document-toolbar");
    const left = column?.getBoundingClientRect().left;
    const field = previousField.current;
    pane.setAttribute("data-focus-switch", "");
    restore.current = () => {
      if (pane.scrollTop && anchor && y !== undefined) pane.scrollTop += anchor.getBoundingClientRect().top - y;
      if (column && left !== undefined && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const dx = left - column.getBoundingClientRect().left;
        if (dx) pane.querySelectorAll<HTMLElement>(".kh-reading-column").forEach(node => {
          node.animate([{ translate: dx + "px 0" }, { translate: "0 0" }], { duration: 150, easing: "ease-out" });
        });
      }
      pane.removeAttribute("data-focus-switch");
      // Menus and the command palette return focus as they close.
      if (field && !window.matchMedia("(pointer: coarse)").matches) requestAnimationFrame(() => {
        if (field.isConnected && !document.querySelector(':is([role="menu"],[role="dialog"]):not([data-ending-style])')) field.focus({ preventScroll: true });
      });
    };
  }, [ref]);
  const toggle = useCallback(() => {
    prepareLayout();
    setSession({ id: documentId, active: !active });
    if (remember) save(!active);
  }, [active, documentId, prepareLayout, remember, save]);
  useLayoutEffect(() => {
    restore.current?.();
    restore.current = null;
  }, [active, narrow, relaxed, font, size]);
  useEffect(() => {
    const remember = (event?: PointerEvent) => {
      if (event?.target instanceof Element && event.target.closest('[role="menu"],[role="dialog"]')) return;
      const field = document.activeElement;
      previousField.current = field instanceof HTMLElement && ref.current?.contains(field) &&
        field.matches('.ProseMirror, textarea') ? field : null;
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229) return;
      if (event.target instanceof Element && event.target.closest('[role="dialog"],[role="alertdialog"],[role="menu"],[role="combobox"]')) return;
      const escape = active && event.key === "Escape" && !event.altKey && !event.ctrlKey && !event.shiftKey && !event.metaKey;
      if (!escape && !matchesShortcut(event, FOCUS_MODE_SHORTCUT)) return;
      remember();
      event.preventDefault();
      toggle();
    };
    const beforePalette = (event: KeyboardEvent) => {
      if (matchesShortcut(event, "Meta+K Control+K")) remember();
    };
    window.addEventListener("pointerdown", remember, true);
    window.addEventListener("keydown", beforePalette, true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("kh:toggle-focus-mode", toggle);
    return () => {
      window.removeEventListener("pointerdown", remember, true);
      window.removeEventListener("keydown", beforePalette, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("kh:toggle-focus-mode", toggle);
    };
  }, [active, ref, toggle]);
  return {
    progress, setProgress, font, size,
    changeFont(value: string) { if (value !== font) { prepareLayout(); setFont(value); } },
    changeSize(value: string) { if (value !== size) { prepareLayout(); setSize(value); } },
    reset() {
      if (narrow || relaxed || font !== "Default" || size !== "Normal") prepareLayout();
      setFont("Default"); setSize("Normal"); setProgress(false); setPinned(false);
      setNarrow(false); setRelaxed(false); setRemember(false); setSpotlight(false); setTypewriter(false);
    },
    spotlight, setSpotlight, typewriter, setTypewriter,
    active, toggle, remember, setRemember, pinned, setPinned, narrow, relaxed,
    setNarrow(value: boolean) { prepareLayout(); setNarrow(value); },
    setRelaxed(value: boolean) { prepareLayout(); setRelaxed(value); },
  };
}
