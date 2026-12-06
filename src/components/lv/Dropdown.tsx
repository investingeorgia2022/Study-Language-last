// Modern dropdown used everywhere instead of the native <select> (which opens the old system dialog on Android).
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type DropdownOption<V extends string> = { value: V; label: string; icon?: ReactNode };

export function Dropdown<V extends string>({ value, onChange, options, label, title, className, icon, triggerContent }: {
  value: V; onChange: (v: V) => void; options: DropdownOption<V>[]; label: string; title?: string; className?: string; icon?: ReactNode; triggerContent?: ReactNode;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as V)}>
      <SelectTrigger aria-label={label} title={title ?? label} className={cn("h-9 w-auto gap-2 rounded-full border-border/60 bg-card/60 px-4 text-sm backdrop-blur-md transition-colors hover:bg-secondary focus:ring-2 focus:ring-ring", className)}>
        {icon}
        {triggerContent ?? <SelectValue />}
      </SelectTrigger>
      <SelectContent className="rounded-2xl border-border/60 bg-popover/95 p-1 shadow-xl backdrop-blur-xl">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value} className="cursor-pointer rounded-xl py-2 text-sm focus:bg-primary/15 focus:text-foreground">
            {o.icon ? <span className="inline-flex items-center gap-2">{o.icon}<span>{o.label}</span></span> : o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
