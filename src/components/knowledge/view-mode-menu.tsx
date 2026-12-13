"use client";

import { ChevronDown, Eye, Pencil } from "lucide-react";
import { MenuCheckboxItem, MenuContent, MenuItem, MenuRoot, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { buttonClasses } from "@/components/ui/button";

export function ViewModeMenu({ viewing, onChange, mobile, setMobile }: {
  viewing: boolean;
  onChange: (value: boolean) => void;
  mobile: boolean;
  setMobile: (value: boolean) => void;
}) {
  const label = viewing ? "Viewing" : "Editing";
  const Icon = viewing ? Eye : Pencil;
  return <MenuRoot>
    <MenuTrigger aria-label={label + " mode"} className={buttonClasses({variant: "ghost", size: "sm", className: "gap-1 max-sm:px-1"})}>
      <Icon className="size-4" /><span className="hidden sm:inline">{label}</span><ChevronDown className="size-3" />
    </MenuTrigger>
    <MenuContent align="end" className="w-64">
      <MenuItem onClick={() => onChange(false)}><Pencil className="size-4" /> Editing</MenuItem>
      <MenuItem onClick={() => onChange(true)}><Eye className="size-4" /> Viewing</MenuItem>
      <MenuSeparator />
      <MenuCheckboxItem checked={mobile} onCheckedChange={setMobile}>Open in Viewing on phones</MenuCheckboxItem>
    </MenuContent>
  </MenuRoot>;
}
