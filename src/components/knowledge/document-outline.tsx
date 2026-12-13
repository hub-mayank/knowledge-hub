"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, ChevronsUpDown, Ellipsis, Pencil, Search, Undo2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { OUTLINE_CHANGED, sendOutlineCommand, type Section } from "./outline-commands";
import type { OutlineEntry } from "@/shared/markdown/outline";
import { findHeading, openAncestorDetails } from "./use-active-heading";

/** One step of indent per outline level. Geometry that depends on data, so it is a style rather than a class. */
function indent(level: number): { paddingLeft: string } {
  return { paddingLeft: `${0.75 + level * 0.625}rem` };
}

function reduceMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type Jump = { scroll: number; href: string; pane: HTMLElement | null };

function SectionActions({ section, sections }: { section: Section; sections: Section[] }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const siblings = open ? sections.filter(item => item.group && item.group === section.group) : [];
  const index = siblings.indexOf(section);
  const row = "flex w-full items-center gap-2 rounded-md px-2 py-1 text-body-sm text-kh-text hover:bg-kh-bg-hover disabled:opacity-40 kh-focus-ring";
  function finish() {
    trigger.current?.focus();
    setEditing(false);
    setOpen(false);
  }
  return (
    <div className={open ? "contents" : ""} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) { setOpen(false); setEditing(false); }
    }} onKeyDown={event => {
      if (event.key === "Escape" && open && !event.nativeEvent.isComposing) {
        event.preventDefault();
        event.stopPropagation();
        finish();
      }
    }}>
      <button type="button" ref={trigger} aria-label={`Section actions for ${section.text}`} aria-expanded={open}
        onClick={() => { setOpen(!open); setEditing(false); }}
        className="flex size-6 shrink-0 items-center justify-center rounded-md text-kh-text-muted hover:bg-kh-bg-hover focus-visible:opacity-100 pointer-fine:opacity-0 group-hover/section:opacity-100 aria-expanded:opacity-100 kh-focus-ring">
        <Ellipsis className="size-4" />
      </button>
      {open && <div role="group" aria-label="Section actions" className="mb-1 w-full rounded-md border border-kh-border bg-kh-bg p-1 shadow-sm">
        {editing ? <Input autoFocus size="sm" aria-label="Rename heading" defaultValue={section.text}
          onFocus={event => event.target.select()}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              sendOutlineCommand({ kind: "rename", section, text: event.currentTarget.value });
              finish();
            }
          }} /> : <button type="button" className={row} disabled={!section.rename} onClick={() => setEditing(true)}>
          <Pencil className="size-3.5" /> Rename heading
        </button>}
        <button type="button" className={row} disabled={!section.canFold} onClick={() => {
          finish();
          sendOutlineCommand({ kind: "fold", section });
        }}>
          <ChevronsUpDown className="size-3.5" /> {section.folded ? "Expand section" : "Fold section"}
        </button>
        <button type="button" className={row} disabled={index <= 0} onClick={() => {
          finish();
          sendOutlineCommand({ kind: "move", from: section, to: siblings[index - 1] });
        }}>
          <ArrowUp className="size-3.5" /> Move section up
        </button>
        <button type="button" className={row} disabled={index < 0 || index === siblings.length - 1} onClick={() => {
          finish();
          sendOutlineCommand({ kind: "move", from: section, to: siblings[index + 1] });
        }}>
          <ArrowDown className="size-3.5" /> Move section down
        </button>
      </div>}
    </div>
  );
}

export function OutlineList({
  entries,
  activeSlug,
  onNavigate,
}: {
  entries: readonly OutlineEntry[];
  activeSlug: string | null;
  onNavigate?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState(false);
  const [back, setBack] = useState<Jump | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [drag, setDrag] = useState<Section | null>(null);
  const [over, setOver] = useState("");
  useEffect(() => {
    const inspect = () => {
      const current: Section[] = [];
      sendOutlineCommand({ kind: "inspect", sections: current });
      setSections(current);
    };
    inspect();
    document.addEventListener(OUTLINE_CHANGED, inspect);
    return () => document.removeEventListener(OUTLINE_CHANGED, inspect);
  }, [entries]);
  const shown = entries.filter(entry => entry.text.toLowerCase().includes(query.trim().toLowerCase()));
  const current = shown.findIndex(entry => entry.slug === activeSlug);
  function jump(entry: OutlineEntry) {
    const target = findHeading(entry.slug);
    if (!target) return;
    const pane = target.closest<HTMLElement>(".kh-document-pane");
    setBack({ href: location.href, pane, scroll: pane?.scrollTop ?? window.scrollY });
    sendOutlineCommand({ kind: "reveal", slug: entry.slug });
    openAncestorDetails(target);
    target.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
    window.history.replaceState(window.history.state, "", `#${encodeURIComponent(entry.slug)}`);
    onNavigate?.();
  }
  function step(direction: number) {
    if (shown.length) jump(shown[(Math.max(current, direction === 1 ? -1 : 0) + direction + shown.length) % shown.length]);
  }
  const icon = "inline-flex size-7 items-center justify-center rounded-md hover:bg-kh-bg-hover disabled:opacity-40 kh-focus-ring";
  return (
    <>
      <div className="mb-1 flex items-center gap-0.5 text-kh-text-muted">
        <button type="button" className={icon} aria-label="Search headings" title="Search headings" aria-expanded={search}
          onClick={() => { setSearch(!search); setQuery(""); }}><Search className="size-3.5" /></button>
        <button type="button" className={icon} aria-label="Previous heading" title="Previous heading" disabled={!shown.length} onClick={() => step(-1)}><ArrowUp className="size-3.5" /></button>
        <button type="button" className={icon} aria-label="Next heading" title="Next heading" disabled={!shown.length} onClick={() => step(1)}><ArrowDown className="size-3.5" /></button>
        <button type="button" className={icon} aria-label="Back to reading position" title="Back to reading position" disabled={!back}
          onClick={() => {
            if (!back || (back.pane && !back.pane.isConnected) || new URL(back.href).pathname !== location.pathname) return;
            (back.pane ?? window).scrollTo({ top: back.scroll });
            window.history.replaceState(window.history.state, "", back.href);
            setBack(null);
          }}><Undo2 className="size-3.5" /></button>
      </div>
      {search && <Input size="sm" type="search" autoFocus aria-label="Find heading" placeholder="Find heading…" value={query}
        className="mb-2"
        onChange={event => setQuery(event.target.value)} onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") { event.stopPropagation(); setSearch(false); setQuery(""); }
          if (event.key === "Enter" && shown.length) { event.preventDefault(); jump(shown[0]); }
        }} />}
      {!shown.length && <p className="text-caption text-kh-text-muted">No matching headings</p>}
      <ol className="border-l border-kh-border">
        {shown.map(entry => {
          const active = entry.slug === activeSlug;
          const section = sections.find(s => s.slug === entry.slug && s.text === entry.text);
          const accepts = drag && section && drag.group && drag.group === section.group && drag.slug !== section.slug;
          return (
            <li key={entry.slug} className={`group/section relative flex flex-wrap items-start rounded-r-md ${over === entry.slug ? "bg-kh-bg-hover" : ""}`}
              draggable={!!section?.group}
              onDragStart={event => {
                if (!section?.group) return;
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("application/x-kh-section", section.slug);
                setDrag(section);
              }}
              onDragOver={event => { if (accepts) { event.preventDefault(); setOver(entry.slug); } }}
              onDragLeave={() => setOver("")}
              onDragEnd={() => { setOver(""); setDrag(null); }}
              onDrop={event => {
                if (!accepts || event.dataTransfer.getData("application/x-kh-section") !== drag.slug) return;
                event.preventDefault();
                setDrag(null);
                setOver("");
                sendOutlineCommand({ kind: "move", from: drag, to: section });
              }}>
              <a href={`#${encodeURIComponent(entry.slug)}`} data-outline-link="" draggable={false}
                aria-current={active ? "location" : undefined}
                onClick={event => {
                  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  jump(entry);
                }}
                className={`-ml-px block min-w-0 flex-1 rounded-r-md border-l py-1 pr-1 text-body-sm transition-colors kh-focus-ring ${active
                  ? "border-kh-primary font-medium text-kh-selected-text"
                  : "border-transparent text-kh-text-muted hover:text-kh-text"}`}>
                <span className="line-clamp-2 break-words" style={indent(entry.level)} title={entry.text}>
                  {section?.folded && <ChevronRight className="inline size-3.5" />}{entry.text}
                </span>
              </a>
              {section && <SectionActions section={section} sections={sections} />}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/**
 * The document's outline. Three placements show the same list — a rail beside
 * the content, a disclosure above it, a tab in the inspector — and the pane's
 * width (a container query in globals.css), not the viewport, decides which of
 * the first two appears, because the sidebars and the inspector take a
 * variable share of the viewport.
 */
export function OutlineRail({ entries, activeSlug }: { entries: readonly OutlineEntry[]; activeSlug: string | null }) {
  const rail = useRef<HTMLElement>(null);
  // A long outline scrolls inside the rail, so the heading being read can sit out of view. Only the rail's own
  // scroll moves: scrollIntoView would also move the page.
  useEffect(() => {
    const box = rail.current;
    const link = box?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !link) return;
    const above = link.getBoundingClientRect().top - box.getBoundingClientRect().top;
    const below = link.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom;
    if (above < 0) box.scrollTop += above;
    else if (below > 0) box.scrollTop += below;
  }, [activeSlug]);
  if (entries.length === 0) return null;
  return (
    // Stuck clear of the document's breadcrumb, which a wide screen pins to the top of the pane (48px).
    <aside
      ref={rail}
      aria-label="On this page"
      className="kh-scroll-hover sticky top-8 max-h-[calc(100vh-8rem)] supports-[max-height:100dvh]:max-h-[calc(100dvh-8rem)] overflow-y-auto overscroll-contain py-6 pr-4"
    >
      <h2 className="mb-2 text-caption text-kh-text-muted">On this page</h2>
      <OutlineList entries={entries} activeSlug={activeSlug} />
    </aside>
  );
}

export function OutlineDisclosure({ entries, activeSlug, bare = false }: { entries: readonly OutlineEntry[]; activeSlug: string | null; /** Inside the reading column already (under the page's own title), so it brings no column of its own. */ bare?: boolean }) {
  if (entries.length === 0) return null;
  return (
    <div className={`kh-outline-inline ${bare ? "mt-2" : "kh-reading-column"}`}>
      {/* As wide as the text under it, not the column: tables and code may take the column, prose does not (reader-measure spec §1). */}
      <details className="mb-2 max-w-measure rounded-md border border-kh-border bg-kh-bg-subtle px-3 py-2">
        <summary className="cursor-pointer rounded-md text-body-sm font-medium text-kh-text-secondary kh-focus-ring">
          On this page
        </summary>
        <nav aria-label="On this page" className="mt-2">
          <OutlineList entries={entries} activeSlug={activeSlug} />
        </nav>
      </details>
    </div>
  );
}
