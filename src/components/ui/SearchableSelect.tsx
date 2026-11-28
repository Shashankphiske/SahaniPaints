import React, { useRef, useEffect, useState, useMemo, useCallback } from "react";
import { ArrowLeft, ChevronDown, Loader2, Plus, Search, X } from "lucide-react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./dialog";
import { MasterForm } from "../masters/MasterForm";
import { apiRequest } from "@/lib/api";
import { broadcast } from "@/lib/realtime";
import { toast } from "@/hooks/use-toast";

export type CreatableMasterResource =
  | "customers"
  | "brands"
  | "users"
  | "tasks"
  | "inquiries"
  | "interiors"
  | "sales-associates"
  | "products"
  | "colors"
  | "labours"
  | "areas"
  | "contractors";

const RESOURCE_CREATE_LABELS: Record<CreatableMasterResource, string> = {
  customers: "Customer",
  brands: "Brand",
  users: "User",
  tasks: "Task",
  inquiries: "Inquiry",
  interiors: "Interior Designer",
  "sales-associates": "Sales Associate",
  products: "Product",
  colors: "Color",
  labours: "Labour",
  areas: "Room Area",
  contractors: "Contractor",
};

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
  /** Kept for API compatibility */
  onEnter?: (query: string) => void;
  /** Whether the backend has more pages available to load */
  hasMoreBackend?: boolean;
  /** Called when cached options still have backend pages to drain */
  onLoadMore?: () => void;
  /** Whether a backend Load more request is currently in flight */
  isLoadingMore?: boolean;
  /** Whether a backend search request is currently in flight */
  isSearching?: boolean;
  /** Total number of matching rows on the backend */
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
  /** Master resource to open in an inline Create dialog when no match is found */
  createResource?: CreatableMasterResource;
  /** Custom display label for the Add option (e.g. "Supervisor", "Product") */
  createLabel?: string;
  /** Extra default fields pre-filled into MasterForm when adding new record */
  createInitialData?: Record<string, any>;
  /** Optional hook called with the full created record (overrides default onSelect when supplied) */
  onCreated?: (item: any) => void;
  /** Optional custom handler instead of the built-in MasterForm modal */
  onCreateNew?: (query: string) => void;
}

/**
 * SearchableSelect — modal edition.
 *
 * Clicking the trigger opens a centered modal overlay with:
 *   - All cached options loaded (auto-fetching remaining pages if any exist)
 *   - Instant local search across the full cached dataset
 *   - Option to add a new record via the resource's MasterForm card when not found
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
  hasMoreBackend,
  onLoadMore,
  isLoadingMore = false,
  isSearching = false,
  totalCount,
  onOpen,
  className = "",
  inputHeight = "h-10",
  textSize = "text-sm",
  fontWeight = "font-normal",
  disabled = false,
  createResource,
  createLabel,
  createInitialData,
  onCreated,
  onCreateNew,
}: SearchableSelectProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [pendingParent, setPendingParent] = useState<SearchableSelectOption | null>(null);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [pendingCreateQuery, setPendingCreateQuery] = useState("");
  const [creatingRecord, setCreatingRecord] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);

  // Focus search input when modal opens
  useEffect(() => {
    if (open) {
      setLocalSearch("");
      setPendingParent(null);
      onOpen?.();
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [open]);

  // If the parent passed a paginated source that still has more backend pages,
  // automatically drain all remaining pages into cache while the modal is open.
  useEffect(() => {
    if (open && hasMoreBackend && !isLoadingMore) {
      onLoadMore?.();
    }
  }, [open, hasMoreBackend, isLoadingMore, onLoadMore]);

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

  const closeModal = useCallback(() => {
    setOpen(false);
    setLocalSearch("");
    setPendingParent(null);
  }, []);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, closeModal]);

  // Local filter: searches across all cached options (and variant labels/sublabels)
  const filteredOptions = useMemo(() => {
    const q = localSearch.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        Boolean(o.variants?.some((v) => v.label.toLowerCase().includes(q) || v.sublabel?.toLowerCase().includes(q)))
    );
  }, [options, localSearch]);

  const trimmedQuery = localSearch.trim();
  const resolvedCreateLabel =
    createLabel || (createResource ? RESOURCE_CREATE_LABELS[createResource] : "Item");

  const hasExactMatch = useMemo(() => {
    if (!trimmedQuery) return false;
    const q = trimmedQuery.toLowerCase();
    return options.some((o) => {
      const cleanLabel = o.label.replace(/\s*\(.*?sizes?\)$/i, "").trim().toLowerCase();
      return o.label.toLowerCase() === q || cleanLabel === q;
    });
  }, [options, trimmedQuery]);

  const canCreate = Boolean(createResource || onCreateNew) && Boolean(trimmedQuery) && !hasExactMatch;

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
    onSearchChange(val);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
    }
  };

  const handleTriggerCreate = () => {
    if (!trimmedQuery) return;
    const queryToCreate = trimmedQuery;
    closeModal();
    if (onCreateNew) {
      onCreateNew(queryToCreate);
      return;
    }
    if (createResource) {
      setPendingCreateQuery(queryToCreate);
      setCreateDialogOpen(true);
    }
  };

  const handleCreateMasterSubmit = async (formData: Record<string, any>) => {
    if (!createResource || creatingRecord) return;
    const apiResource = createResource === "sales-associates" ? "users" : createResource;
    setCreatingRecord(true);
    try {
      const createdRes = await apiRequest.create<any>(apiResource, formData);
      const cleanForm = Object.fromEntries(
        Object.entries(formData).filter(([k]) => !k.startsWith("_"))
      );
      const fullCreated: Record<string, any> = {
        ...cleanForm,
        ...(createdRes || {}),
        ...(apiResource === "products" && formData._brandName
          ? { brand: { id: formData.brandId, name: formData._brandName } }
          : {}),
      };

      const queries = queryClient.getQueriesData<any>({ queryKey: [`${apiResource}_infinite`] });
      queries.forEach(([queryKey]) => {
        queryClient.setQueryData<any>(queryKey, (old: any) => {
          if (!old?.pages?.length) return old;
          const firstRecords = old.pages[0]?.records ?? [];
          if (firstRecords.some((r: any) => r.id === fullCreated.id)) return old;
          const pages = [...old.pages];
          pages[0] = { ...pages[0], records: [fullCreated, ...firstRecords] };
          return { ...old, pages };
        });
      });
      queryClient.invalidateQueries({ queryKey: [`${apiResource}_infinite`] });
      broadcast(apiResource, { action: "CREATE", resource: apiResource, data: fullCreated });

      const displayLabel = fullCreated.name || fullCreated.username || fullCreated.title || pendingCreateQuery;
      toast({
        title: `${resolvedCreateLabel} Added`,
        description: `"${displayLabel}" has been created and selected.`,
      });

      setCreateDialogOpen(false);
      setPendingCreateQuery("");

      if (onCreated) {
        onCreated(fullCreated);
      } else if (fullCreated.id) {
        onSelect(fullCreated.id, displayLabel);
        onSearchChange(displayLabel);
      }
    } catch (err: any) {
      toast({
        title: `Failed to create ${resolvedCreateLabel}`,
        description: err?.message || "Something went wrong.",
        variant: "destructive",
      });
    } finally {
      setCreatingRecord(false);
    }
  };

  // ── Trigger button ──────────────────────────────────────────────────────────
  const trigger = (
    <div className={`relative ${className}`}>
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
                        onSearchChange("");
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

                  {filteredOptions.length === 0 ? (
                    <div className="px-4 py-5 text-center space-y-3">
                      <p className="text-xs text-muted-foreground italic">
                        {isSearching || isLoadingMore || hasMoreBackend
                          ? "Loading options..."
                          : trimmedQuery
                            ? `No matching results found for "${trimmedQuery}".`
                            : "No options available."}
                      </p>
                      {canCreate && !(isSearching || isLoadingMore) && (
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleTriggerCreate();
                          }}
                          className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            Add &ldquo;{trimmedQuery}&rdquo; as new {resolvedCreateLabel}
                          </span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <>
                      {filteredOptions.map((opt) => (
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
                      ))}

                      {canCreate && (
                        <div className="border-t border-slate-100 dark:border-zinc-800 p-2">
                          <button
                            type="button"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              handleTriggerCreate();
                            }}
                            className="w-full flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary/5 hover:bg-primary/10 text-primary text-xs font-bold transition-colors text-left cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">
                              Add &ldquo;{trimmedQuery}&rdquo; as new {resolvedCreateLabel}
                            </span>
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Footer: cached count */}
                <div className="border-t border-slate-100 dark:border-zinc-800 px-4 py-2 flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {(() => {
                      const total = totalCount !== undefined ? Math.max(totalCount, options.length) : options.length;
                      return trimmedQuery
                        ? `${filteredOptions.length} of ${total} matching`
                        : `${filteredOptions.length} of ${total} loaded`;
                    })()}
                  </span>
                  {(isLoadingMore || hasMoreBackend) && (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Loading all...
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        </div>,
        document.body
      )
    : null;

  const createModal =
    createDialogOpen && createResource ? (
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New {resolvedCreateLabel}</DialogTitle>
            <DialogDescription>
              Create a new {resolvedCreateLabel.toLowerCase()} record and select it automatically.
            </DialogDescription>
          </DialogHeader>
          <div className={creatingRecord ? "opacity-60 pointer-events-none" : ""}>
            <MasterForm
              resource={createResource}
              initialData={{
                ...(createResource === "users" || createResource === "sales-associates"
                  ? { username: pendingCreateQuery }
                  : { name: pendingCreateQuery }),
                ...createInitialData,
              }}
              editing={false}
              onSubmit={handleCreateMasterSubmit}
              onCancel={() => {
                setCreateDialogOpen(false);
                setPendingCreateQuery("");
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    ) : null;

  return (
    <>
      {trigger}
      {modal}
      {createModal}
    </>
  );
}
