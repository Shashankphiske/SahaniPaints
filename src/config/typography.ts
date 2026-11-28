/**
 * Centralized Typography Configuration
 *
 * Single source of truth for fixed font sizes, weights, and line heights
 * across the entire Paints frontend. Update values here (and matching CSS
 * variables in `src/index.css`) to adjust typography site-wide.
 */
export const TYPOGRAPHY = {
  /** Top-level page titles (e.g., "Paints Dashboard", "Projects", "Reports") — 24px */
  pageTitle: "text-page-title font-display font-bold tracking-tight text-foreground",

  /** Major section / widget headings (e.g., "Active Tasks", "Weekly Cash Flow Overview") — 18px */
  sectionHeading: "text-section-heading font-display font-bold tracking-tight text-foreground",

  /** Card titles, modal titles, tab sub-headers, and subsection headings — 15px */
  subHeading: "text-sub-heading font-display font-semibold tracking-tight text-foreground",

  /** Standard body copy, table cell values, descriptions, and form inputs — 14px */
  content: "text-content font-normal text-foreground",

  /** Muted secondary content / descriptions — 14px */
  mutedContent: "text-content text-muted-foreground",

  /** Form field labels, table column headers, and filter labels — 12px */
  label: "text-label font-medium text-muted-foreground",

  /** Badges, timestamps, helper text, and compact metadata — 11px */
  caption: "text-caption font-medium text-muted-foreground",

  /** KPI / metric numbers and financial totals — 22px tabular */
  statValue: "text-stat font-bold tabular-nums tracking-tight text-foreground",

  /** Table header text — 12px */
  tableHeader: "text-label font-semibold text-muted-foreground",

  /** Table cell text — 14px */
  tableCell: "text-content text-foreground",
} as const;

export type TypographyKey = keyof typeof TYPOGRAPHY;
