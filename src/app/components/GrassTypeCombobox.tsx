import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronsUpDown, Search } from "lucide-react";
import { TURF_GROUPS, listTurfgrasses, searchTurfgrasses, turfLabel, type Turfgrass } from "../lib/turfgrass";

interface Props {
  value: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
}

/**
 * Searchable turf picker. Matches common names, cultivar names, and
 * scientific names. Grouped cool-season / warm-season / mixed.
 */
export function GrassTypeCombobox({ value, onChange, ariaLabel = "Grass type" }: Props) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);

  const results = useMemo(() => {
    const found = searchTurfgrasses(query);
    return TURF_GROUPS.flatMap(group => found.filter(turf => turf.group === group.id));
  }, [query]);
  const selected = listTurfgrasses().find(turf => turf.id === value) ?? null;
  const buttonLabel = selected?.label ?? (value?.trim() ? value : "Search turfgrasses");

  useEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceBelow = window.innerHeight - rect.bottom - 8;
      const spaceAbove = rect.top - 8;
      const openUp = spaceBelow < 280 && spaceAbove > spaceBelow;
      const maxHeight = Math.max(160, Math.min(360, openUp ? spaceAbove : spaceBelow));
      setBox({
        top: openUp ? rect.top - maxHeight - 4 : rect.bottom + 4,
        left: rect.left,
        width: Math.max(rect.width, 280),
        maxHeight,
      });
    };
    place();
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(false);
    };
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    document.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setActive(0);
      const timer = window.setTimeout(() => inputRef.current?.focus(), 0);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [open, query]);

  useEffect(() => {
    const node = listRef.current?.querySelector<HTMLElement>("[data-active='true']");
    node?.scrollIntoView({ block: "nearest" });
  }, [active, open, results.length]);

  const choose = (turf: Turfgrass) => {
    onChange(turf.id);
    setOpen(false);
    setQuery("");
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!open) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive(index => Math.min(index + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive(index => Math.max(index - 1, 0));
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(Math.max(results.length - 1, 0));
    } else if (event.key === "Enter" && results[active]) {
      event.preventDefault();
      choose(results[active]);
    }
  };

  let optionIndex = -1;

  return (
    <div ref={rootRef} className="relative" onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(current => !current)}
        className="w-full min-h-11 mt-1 px-3 py-2 rounded-lg border border-border bg-background text-sm text-left flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-green-700/30"
      >
        <span className="flex-1 min-w-0">
          <span className="block truncate">{buttonLabel}</span>
          {selected && (
            <span className="block truncate text-[11px] text-muted-foreground">{selected.scientificName}</span>
          )}
          {!selected && value?.trim() && (
            <span className="block text-[11px] text-amber-700">Not in the turf list — search to replace it. The old name is kept until you do.</span>
          )}
        </span>
        <ChevronsUpDown size={14} className="shrink-0 text-muted-foreground" />
      </button>

      {open && box && createPortal(
        <div
          ref={panelRef}
          className="fixed z-[80] flex min-w-[16rem] flex-col rounded-lg border border-border bg-popover shadow-lg"
          style={{ top: box.top, left: box.left, width: box.width, maxHeight: box.maxHeight }}
        >
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search size={14} className="text-muted-foreground shrink-0" />
            <input
              ref={inputRef}
              value={query}
              onChange={event => { setQuery(event.target.value); setActive(0); }}
              placeholder="Common, cultivar, or scientific name"
              aria-label="Filter turfgrasses"
              aria-autocomplete="list"
              aria-controls={listId}
              className="w-full min-h-11 bg-transparent text-base sm:text-sm outline-none"
            />
          </div>
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            className="min-h-0 flex-1 overflow-y-auto py-1"
          >
            {results.length === 0 && (
              <p className="px-3 py-3 text-sm text-muted-foreground">No turf matches “{query}”.</p>
            )}
            {TURF_GROUPS.map(group => {
              const items = results.filter(turf => turf.group === group.id);
              if (items.length === 0) return null;
              return (
                <div key={group.id} role="group" aria-label={group.label}>
                  <div className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                    {group.label}
                  </div>
                  {items.map(turf => {
                    optionIndex += 1;
                    const index = optionIndex;
                    const isSelected = turf.id === value;
                    const isActive = index === active;
                    return (
                      <button
                        key={turf.id}
                        type="button"
                        role="option"
                        id={`${listId}-${turf.id}`}
                        aria-selected={isSelected}
                        data-active={isActive ? "true" : "false"}
                        onMouseEnter={() => setActive(index)}
                        onClick={() => choose(turf)}
                        className={`w-full min-h-11 px-3 py-2 text-left flex items-start gap-2 text-sm ${isActive ? "bg-muted" : ""}`}
                      >
                        <Check size={14} className={`mt-0.5 shrink-0 ${isSelected ? "opacity-100" : "opacity-0"}`} />
                        <span className="min-w-0">
                          <span className="block">{turf.label}</span>
                          <span className="block text-[11px] text-muted-foreground">{turf.scientificName}{turf.cultivar ? ` · ${turf.cultivar}` : ""}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>,
        document.body,
      )}
      <span className="sr-only">{turfLabel(value)}</span>
    </div>
  );
}
