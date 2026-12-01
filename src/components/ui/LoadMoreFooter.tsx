import { ChevronDownCircle, Loader2 } from "lucide-react";

interface LoadMoreFooterProps {
  loadedCount: number;
  totalCount?: number;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore: () => void;
  itemLabel?: string;
}

export function LoadMoreFooter({
  loadedCount,
  totalCount,
  hasNextPage = false,
  isFetchingNextPage = false,
  onLoadMore,
  itemLabel = "rows",
}: LoadMoreFooterProps) {
  return (
    <div className="border-t border-border px-4 py-2.5 flex items-center justify-between gap-2 bg-muted/20">
      <span className="text-xs text-muted-foreground font-medium">
        {loadedCount} of {totalCount !== undefined ? Math.max(totalCount, loadedCount) : loadedCount} {itemLabel} loaded
      </span>
      <button
        type="button"
        disabled={!hasNextPage || isFetchingNextPage}
        onClick={onLoadMore}
        className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors ${
          hasNextPage && !isFetchingNextPage
            ? "text-primary hover:text-primary/80 hover:bg-primary/10 cursor-pointer"
            : "text-muted-foreground/40 cursor-not-allowed"
        }`}
        title={hasNextPage ? "Load next 20 rows" : "All rows loaded"}
      >
        {isFetchingNextPage ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <ChevronDownCircle className="h-4 w-4" />
        )}
        {isFetchingNextPage ? "Loading..." : "Load more"}
      </button>
    </div>
  );
}
