export interface InfinitePage<T> {
  records: T[];
  nextCursor: { lastId: string; lastCreatedAt: string } | null;
  total?: number;
}

export interface InfiniteCacheData<T> {
  pages: InfinitePage<T>[];
  pageParams: any[];
}

export function prependInfinite<T extends { id: string | number }>(
  old: InfiniteCacheData<T> | undefined,
  record: T
): InfiniteCacheData<T> | undefined {
  if (!old?.pages?.length) return old;
  const exists = old.pages.some((p) => (p.records ?? []).some((r) => r.id === record.id));
  if (exists) return old;
  const pages = [...old.pages];
  pages[0] = {
    ...pages[0],
    records: [record, ...(pages[0].records ?? [])],
    ...(typeof pages[0].total === "number" ? { total: pages[0].total + 1 } : {}),
  };
  return { ...old, pages };
}

export function upsertInfinite<T extends { id: string | number }>(
  old: InfiniteCacheData<T> | undefined,
  records: T[]
): InfiniteCacheData<T> | undefined {
  if (!old?.pages?.length) return old;
  const ids = new Set(records.map((r) => r.id));
  const pages = old.pages.map((p) => ({
    ...p,
    records: (p.records ?? []).filter((r) => !ids.has(r.id)),
  }));
  pages[0] = {
    ...pages[0],
    records: [...records, ...(pages[0].records ?? [])],
  };
  return { ...old, pages };
}

export function updateInfinite<T extends { id: string | number }>(
  old: InfiniteCacheData<T> | undefined,
  id: string | number,
  patch: Partial<T>
): InfiniteCacheData<T> | undefined {
  if (!old?.pages) return old;
  return {
    ...old,
    pages: old.pages.map((p) => ({
      ...p,
      records: (p.records ?? []).map((r) => (r.id === id ? { ...r, ...patch } : r)),
    })),
  };
}

export function removeInfinite<T extends { id: string | number }>(
  old: InfiniteCacheData<T> | undefined,
  id: string | number
): InfiniteCacheData<T> | undefined {
  if (!old?.pages) return old;
  const pages = old.pages.map((p) => ({
    ...p,
    records: (p.records ?? []).filter((r) => r.id !== id),
  }));
  if (typeof pages[0]?.total === "number" && pages[0].total > 0) {
    pages[0] = { ...pages[0], total: pages[0].total - 1 };
  }
  return { ...old, pages };
}
