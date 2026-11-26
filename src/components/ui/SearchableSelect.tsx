import React, { useRef, useEffect, useState, useMemo, useCallback } from "react";
import { ArrowLeft, ChevronDown, ChevronDownCircle, Search, X } from "lucide-react";
import { createPortal } from "react-dom";

export interface SearchableSelectVariant {
  id: string;
  label: string;
  sublabel?: string;
}

export interface SearchableSelectOption {
  id: string;
  label: string;
  /** When >1 variant is provided, clicking the option prompts the user to choose a specific variant (e.g. pack size) inside the modal */
  variants?: SearchableSelectVariant[];
}

interface SearchableSelectProps {
  /** Currently selected option id, or empty string */
  value: string;
  /** The display text shown in the trigger input */
  displayValue: string;
  /** All options to show in the modal (parent should pass the full cached list) */
  options: SearchableSelectOption[];
  /** Placeholder when nothing is selected */
  placeholder?: string;
  /** Empty-state label e.g. "No project (optional)" */
  allLabel?: string;
  /** Called when the modal opens — use to trigger backend page fetching */
  onOpen?: () => void;
  /** Called when user types in the search input (local filtering) */
  onSearchChange: (query: string) => void;
  /** Called when user selects an option */
  onSelect: (id: string, label: string) => void;
  /** Called when user clears selection */
  onClear?: () => void;
  /**
   * Called when user presses Enter in the search box.
   * Intended to trigger a backend search when local results are insufficient.
   */
  onEnter?: (query: string) => void;
  /** Whether the backend has more pages available to load */
  hasMoreBackend?: boolean;
  /** Called when user clicks Load more and cached options are exhausted */
  onLoadMore?: () => void;
  /** Whether a backend Load more request is currently in flight */
  isLoadingMore?: boolean;
  /** Whether a backend search request is currently in flight */
  isSearching?: boolean;
  /** Total number of matching rows on the backend (shown in footer as "X of Y shown") */
  totalCount?: number;
  /** Whether the field is required */
  required?: boolean;
  /** Extra class on the trigger wrapper div */
  className?: string;
  /** Height of the trigger input (default h-10) */
  inputHeight?: string;
  /** Text size class (default text-sm) */
  textSize?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Direction prop kept for API compat — modal always centers on screen */
  direction?: "up" | "down";
  /** Font weight class (default 'font-normal') */
  fontWeight?: string;
}

const PAGE_SIZE = 20;

/**
 * SearchableSelect — modal edition.
 *
 * Clicking the trigger opens a centered modal overlay with:
 *   - A search input (local filter as you type, backend search on Enter)
 *   - Up to PAGE_SIZE rows visible at a time
 *   - A "Load more" button that appends the next PAGE_SIZE rows
 *
 * The props interface is identical to the previous inline-dropdown version,
 * so no call-sites need to change.
 */
export function SearchableSelect({
  value,
  displayValue,
  options,
  placeholder = "Search...",
  allLabel,
  onSearchChange,
  onSelect,
  onClear,
  onEnter,
  hasMoreBackend,
  onLoadMore,
  isLoadingMore = false,
  isSearching = false,
  totalCount,
  onOpen,
  required,
  className = "",
  inputHeight = "h-10",
  textSize = "text-sm",
  fontWeight = "font-normal",
  disabled = false,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [didServerSearch, setDidServerSearch] = useState(false);
  const [pendingParent, setPendingParent] = useState<SearchableSelectOption | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);

  // Focus search input when modal opens
  useEffect(() => {
    if (open) {
      setLocalSearch("");
      setVisibleCount(PAGE_SIZE);
      setPendingParent(null);
      onOpen?.();
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [open]);

  // Prevent Radix Dialog's document-level scroll-lock & DismissableLayer from blocking
  // wheel/touch scrolling and clicks inside our portal when opened from inside a <Dialog>.
  useEffect(() => {
    const el = portalRef.current;
    if (!open || !el) return;
    const stopProp = (e: Event) => {
      e.stopPropagation();
    };
    el.addEventListener("pointerdown", stopProp);
    el.addEventListener("focusin", stopProp);
    el.addEventListener("focusout", stopProp);
    el.addEventListener("wheel", stopProp, { passive: true });
    el.addEventListener("touchmove", stopProp, { passive: true });
    return () => {
      el.removeEventListener("pointerdown", stopProp);
      el.removeEventListener("focusin", stopProp);
      el.removeEventListener("focusout", stopProp);
      el.removeEventListener("wheel", stopProp);
      el.removeEventListener("touchmove", stopProp);
    };
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open]);

  const closeModal = useCallback(() => {
    setOpen(false);
    setLocalSearch("");
    setVisibleCount(PAGE_SIZE);
    setPendingParent(null);
    if (didServerSearch) {
      setDidServerSearch(false);
      onEnter?.("");
    }
  }, [didServerSearch, onEnter]);

  // Local filter: matches any option whose label contains the search term
  const filteredOptions = useMemo(() => {
    if (!localSearch.trim()) return options;
    const q = localSearch.toLowerCase();
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, localSearch]);

  const visibleOptions = filteredOptions.slice(0, visibleCount);
  const hasLocalMore = visibleCount < filteredOptions.length;
  const hasMore = hasLocalMore || Boolean(hasMoreBackend);

  const handleSelect = (opt: SearchableSelectOption) => {
    if (opt.variants && opt.variants.length > 1) {
      setPendingParent(opt);
      return;
    }
    const finalId = opt.variants && opt.variants.length === 1 ? opt.variants[0].id : opt.id;
    onSelect(finalId, opt.label);
    onSearchChange(opt.label);
    closeModal();
  };

  const handleSelectVariant = (variant: SearchableSelectVariant) => {
    if (!pendingParent) return;
    onSelect(variant.id, pendingParent.label);
    onSearchChange(pendingParent.label);
    closeModal();
  };

  const handleAllOption = () => {
    onSelect("", allLabel || "");
    onSearchChange(allLabel || "");
    closeModal();
  };

  const handleClearTrigger = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClear?.();
    onSearchChange("");
    closeModal();
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLocalSearch(val);
    setVisibleCount(PAGE_SIZE); // Reset pagination on new search
    // Let parent know so it can update its own state if needed
    onSearchChange(val);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      setDidServerSearch(Boolean(localSearch.trim()));
      onEnter?.(localSearch);
    }
  };

  // ── Trigger button ──────────────────────────────────────────────────────────
  const trigger = (
    <div
      className={`relative ${className}`}
    >
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen(true)}
        className={`
          flex items-center w-full ${inputHeight} ${textSize} ${fontWeight}
          rounded-md border border-slate-200 dark:border-zinc-800
          bg-white dark:bg-zinc-950
          px-3 pr-9
          text-left
          text-slate-900 dark:text-slate-100
          placeholder:text-muted-foreground
          focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2
          disabled:cursor-not-allowed disabled:opacity-50
          transition-colors hover:border-primary/60
          ${!displayValue ? "text-muted-foreground" : ""}
        `}
      >
        <span className="truncate flex-1">
          {displayValue || placeholder}
        </span>
      </button>

      {/* Clear button */}
      {value && onClear && !disabled && (
        <button
          type="button"
          onMouseDown={handleClearTrigger}
          className="absolute right-7 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 transition-colors z-10"
          tabIndex={-1}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      {/* Chevron */}
      <span className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
        <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </span>
    </div>
  );

  // ── Modal overlay (rendered via portal so z-index is never clipped) ─────────
  const modal = open
    ? createPortal(
        <div
          ref={portalRef}
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 pointer-events-auto"
          onMouseDown={(e) => {
            // Close when clicking the backdrop
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-[2px]" onClick={closeModal} />

          {/* Modal card */}
          <div
            className="relative z-10 w-full max-w-sm bg-white dark:bg-zinc-950 rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-800 flex flex-col overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {pendingParent ? (
              <>
                {/* Step 2: Pack size / variant picker */}
                <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => setPendingParent(null)}
                    className="p-1 -ml-1 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-500 hover:text-slate-700 transition-colors"
                    title="Back to list"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Choose Pack Size
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {pendingParent.label}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeModal}
                    className="p-0.5 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 transition-colors ml-1"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div
                  className="overflow-y-auto overscroll-contain max-h-[55vh] divide-y divide-slate-100 dark:divide-zinc-900"
                  onWheel={(e) => e.stopPropagation()}
                  onTouchMove={(e) => e.stopPropagation()}
                >
                  {pendingParent.variants!.map((v) => (
                    <div
                      key={v.id}
                      onMouseDown={(e) => { e.preventDefault(); handleSelectVariant(v); }}
                      className={`
                        px-4 py-3 cursor-pointer flex items-center justify-between gap-2 text-sm font-medium transition-colors
                        hover:bg-slate-50 dark:hover:bg-zinc-900
                        ${v.id === value
                          ? "bg-primary/5 text-primary font-semibold"
                          : "text-slate-800 dark:text-slate-200"}
                      `}
                    >
                      <span>{v.label}</span>
                      {v.sublabel && (
                        <span className="text-xs text-muted-foreground font-mono">{v.sublabel}</span>
                      )}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
            {/* Header / Search bar */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100 dark:border-zinc-800">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={localSearch}
                onChange={handleSearchChange}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-muted-foreground outline-none"
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalSearch("");
                    setVisibleCount(PAGE_SIZE);
                    onSearchChange("");
                    if (didServerSearch) {
                      setDidServerSearch(false);
                      onEnter?.("");
                    }
                  }}
                  className="p-0.5 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={closeModal}
                className="p-0.5 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 transition-colors ml-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Options list */}
            <div
              className="overflow-y-auto overscroll-contain max-h-[55vh]"
              onWheel={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.stopPropagation()}
            >
              {/* "All / none" option */}
              {allLabel !== undefined && (
                <div
                  onMouseDown={(e) => { e.preventDefault(); handleAllOption(); }}
                  className="px-4 py-2.5 text-sm text-muted-foreground italic cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-900 transition-colors"
                >
                  {allLabel}
                </div>
              )}

              {visibleOptions.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-muted-foreground italic">
                  {isSearching
                    ? "Searching..."
                    : localSearch
                      ? <>No local matches. Press <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-xs font-mono">Enter</kbd> to search server.</>
                      : "No options available."}
                </div>
              ) : (
                visibleOptions.map((opt) => (
                  <div
                    key={opt.id}
                    onMouseDown={(e) => { e.preventDefault(); handleSelect(opt); }}
                    className={`
                      px-4 py-2.5 cursor-pointer text-sm font-medium transition-colors
                      hover:bg-slate-50 dark:hover:bg-zinc-900
                      ${opt.id === value
                        ? "bg-primary/5 text-primary font-semibold"
                        : "text-slate-800 dark:text-slate-200"}
                    `}
                  >
                    {opt.label}
                  </div>
                ))
              )}
            </div>

            {/* Footer: load more + count */}
            <div className="border-t border-slate-100 dark:border-zinc-800 px-4 py-2 flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                {(() => {
                  const total = localSearch.trim()
                    ? filteredOptions.length
                    : (totalCount !== undefined ? Math.max(totalCount, filteredOptions.length) : filteredOptions.length);
                  const plus = !localSearch.trim() && totalCount === undefined && hasMoreBackend ? "+" : "";
                  return `${visibleOptions.length} of ${total}${plus} shown`;
                })()}
              </span>
              <button
                type="button"
                disabled={!hasMore || isLoadingMore}
                onMouseDown={(e) => {
                  e.preventDefault();
                  if (!hasMore || isLoadingMore) return;
                  setVisibleCount((n) => n + PAGE_SIZE);
                  if (!hasLocalMore && hasMoreBackend) {
                    onLoadMore?.();
                  }
                }}
                className={`flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded transition-colors
                  ${hasMore && !isLoadingMore
                    ? "text-primary hover:text-primary/80 hover:bg-primary/5 cursor-pointer"
                    : "text-muted-foreground/40 cursor-not-allowed"
                  }`}
                title={hasMore ? "Load next 20" : "All results shown"}
              >
                <ChevronDownCircle className="h-3.5 w-3.5" />
                {isLoadingMore ? "Loading..." : "Load more"}
              </button>
            </div>
              </>
            )}
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      {trigger}
      {modal}
    </>
  );
}
