"use client";

import { SlidersHorizontal } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { MenuCheckboxItem, MenuContent, MenuRoot, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import type { useFocusMode } from "./use-focus-mode";

export function FocusSettings({ focus, writingTools }: { writingTools: boolean; focus: ReturnType<typeof useFocusMode> }) {
  return (
    <MenuRoot>
      <MenuTrigger aria-label="Focus settings" title="Focus settings" className={buttonClasses({ variant: "ghost", icon: true, className: "max-lg:size-11" })}>
        <SlidersHorizontal className="size-4" aria-hidden="true" />
      </MenuTrigger>
      <MenuContent align="end" className="w-64 max-h-[var(--available-height)] overflow-y-auto">
        <MenuCheckboxItem closeOnClick={false} checked={focus.remember} onCheckedChange={focus.setRemember}>
          Remember mode for this note
        </MenuCheckboxItem>
        <MenuSeparator />
        <MenuCheckboxItem closeOnClick={false} checked={focus.narrow} onCheckedChange={focus.setNarrow}>
          Narrow column
        </MenuCheckboxItem>
        <MenuCheckboxItem closeOnClick={false} checked={focus.relaxed} onCheckedChange={focus.setRelaxed}>
          Relaxed spacing
        </MenuCheckboxItem>
        <MenuCheckboxItem closeOnClick={false} checked={focus.pinned} onCheckedChange={focus.setPinned}>
          Always show toolbar
        </MenuCheckboxItem>
        {writingTools && <>
          <MenuSeparator />
          <MenuCheckboxItem closeOnClick={false} checked={focus.spotlight} onCheckedChange={focus.setSpotlight}>
            Paragraph spotlight
          </MenuCheckboxItem>
          <MenuCheckboxItem closeOnClick={false} checked={focus.typewriter} onCheckedChange={focus.setTypewriter}>
            Typewriter scrolling
          </MenuCheckboxItem>
        </>}
      </MenuContent>
    </MenuRoot>
  );
}
