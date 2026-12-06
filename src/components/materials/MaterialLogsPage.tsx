import { Fragment, useState, useEffect, useMemo, useRef } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useMasterData } from "@/hooks/use-master-data";
import { TYPOGRAPHY } from "@/config/typography";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { LoadMoreFooter } from "@/components/ui/LoadMoreFooter";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Calendar,
  Building,
  PackagePlus,
  X,
  Plus,
  Minus,
  Loader2,
  Pencil,
  Trash2,
  Package,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  SlidersHorizontal,
  ArrowLeft,
  CheckCircle2,
  Search,
  Check,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import type { Project, Product, ProjectMaterialLog } from "@/types/master";
import { supabase } from "@/lib/realtime";

const getProductSizeInLitres = (sizeStr?: string): number => {
  if (!sizeStr) return 1;
  const normalized = sizeStr.toLowerCase().trim();
  if (normalized.endsWith("ml")) {
    const val = parseFloat(normalized);
    return isNaN(val) ? 1 : val / 1000;
  }
  if (normalized.endsWith("ltr") || normalized.endsWith("l") || normalized.endsWith("lt")) {
    const val = parseFloat(normalized);
    return isNaN(val) ? 1 : val;
  }
  const val = parseFloat(normalized);
  return isNaN(val) ? 1 : val;
};

interface QueuedMaterial {
  queueId: string;
  product: Product;
  quantity: number;
  allocatedArea: number;
  unit: string;
}

interface ProjectLogSummary {
  projectId: string;
  projectName: string;
  totalItems: number;
  totalValue?: number;
  latestDate?: string;
}

interface DateLogSummary {
  date: string;
  projectId: string;
  projectName: string;
  totalItems: number;
  totalValue?: number;
}

export default function MaterialLogsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const projectsQuery = useMasterData<Project>("projects");
  const allProductsQuery = useMasterData<Product>("products");
  const projectsData = projectsQuery.data;
  const allProductsData = allProductsQuery.data;

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const projectsList = useMemo(() => (Array.isArray(projectsData) ? projectsData : []), [projectsData]);
  const allProducts = useMemo(() => (Array.isArray(allProductsData) ? allProductsData : []), [allProductsData]);

  // Main navigation modes:
  // Level 1: project ledger (default), Level 2: selectedProjectView (dates), Level 3: selectedDetailGroup (date items), or Add Mode
  const [isAddMode, setIsAddMode] = useState(false);
  const [selectedProjectView, setSelectedProjectView] = useState<ProjectLogSummary | null>(null);
  const [selectedDetailGroup, setSelectedDetailGroup] = useState<DateLogSummary | null>(null);

  // Form Fields State
  const [currentDate, setCurrentDate] = useState(() => {
    return new Date().toISOString().split("T")[0];
  });
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [projectSelectDisplay, setProjectSelectDisplay] = useState("");
  const [fullSelectedProject, setFullSelectedProject] = useState<Project | null>(null);
  const [fetchingProject, setFetchingProject] = useState(false);

  // Staged materials queue before submitting
  const [tempSelectedMaterials, setTempSelectedMaterials] = useState<QueuedMaterial[]>([]);
  const [submittingLogs, setSubmittingLogs] = useState(false);

  // Product searchable dropdown & variation selection states for adding materials
  const [selectedProductName, setSelectedProductName] = useState("");
  const [productSelectDisplay, setProductSelectDisplay] = useState("");
  const [selectedVariationId, setSelectedVariationId] = useState("");

  const availableVariations = useMemo(() => {
    if (!selectedProductName) return [];
    return allProducts.filter(
      (p) => p.name?.toLowerCase().trim() === selectedProductName.toLowerCase().trim()
    );
  }, [allProducts, selectedProductName]);

  // Search fields
  const [siteSearch, setSiteSearch] = useState("");
  const [detailProductSearch, setDetailProductSearch] = useState("");

  // Edit log entry dialog state
  const [editingLog, setEditingLog] = useState<ProjectMaterialLog | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editProductName, setEditProductName] = useState("");
  const [editProductDisplay, setEditProductDisplay] = useState("");
  const [editProductId, setEditProductId] = useState("");
  const [editQuantity, setEditQuantity] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const editVariations = useMemo(() => {
    if (!editProductName) return [];
    return allProducts.filter(
      (p) => p.name?.toLowerCase().trim() === editProductName.toLowerCase().trim()
    );
  }, [allProducts, editProductName]);

  // Filters state for ledger table
  const [showFilterCard, setShowFilterCard] = useState(false);
  const [filterSearch, setFilterSearch] = useState("");
  const [filterProjectId, setFilterProjectId] = useState("");
  const [filterProjectDisplay, setFilterProjectDisplay] = useState("");
  const [filterDate, setFilterDate] = useState("");

  // Fetch full project details when selecting a site to get allocated products
  const fetchFullProjectDetails = async (projectId: string) => {
    setFetchingProject(true);
    try {
      const full = await apiRequest.execute<Project>(`/projects/${projectId}`);
      setFullSelectedProject(full);
    } catch (err: any) {
      toast({
        title: "Error fetching project details",
        description: err.message || "Failed to load project details.",
        variant: "destructive",
      });
    } finally {
      setFetchingProject(false);
    }
  };

  // Products available in the dropdown (unique product names, site-allocated products appear first)
  const productOptions = useMemo(() => {
    // Group all products by name
    const grouped = new Map<string, { product: Product; prods: Product[]; sizes: string[]; isAllocated: boolean }>();

    // Set of product names allocated to the selected project
    const allocatedProductNames = new Set(
      (fullSelectedProject?.projectProducts || [])
        .map((pp: any) => pp?.product?.name?.toLowerCase().trim())
        .filter(Boolean)
    );

    allProducts.forEach((p) => {
      const nameKey = (p.name || "").trim().toLowerCase();
      if (!nameKey) return;
      if (!grouped.has(nameKey)) {
        grouped.set(nameKey, {
          product: p,
          prods: [p],
          sizes: [p.size || "1ltr"],
          isAllocated: allocatedProductNames.has(nameKey),
        });
      } else {
        const item = grouped.get(nameKey)!;
        item.prods.push(p);
        if (p.size && !item.sizes.includes(p.size)) {
          item.sizes.push(p.size);
        }
        if (allocatedProductNames.has(nameKey)) {
          item.isAllocated = true;
        }
      }
    });

    const list = Array.from(grouped.values());

    list.sort((a, b) => {
      if (a.isAllocated !== b.isAllocated) return b.isAllocated ? 1 : -1;
      return a.product.name.localeCompare(b.product.name);
    });

    return list.map(({ product: p, prods, sizes, isAllocated }) => {
      const badge = isAllocated ? " (Project)" : "";
      const brandStr = p.brand?.name ? ` [${p.brand.name}]` : "";
      const sizesStr = sizes.length > 1 ? ` • ${sizes.length} pack sizes` : ` • ${sizes[0] || "1ltr"}`;
      return {
        id: p.name,
        label: `${p.name}${brandStr}${badge}${sizesStr}`,
        variants: prods.map((v) => ({
          id: v.id,
          label: v.size || "1ltr",
          sublabel: isAdmin && v.price ? `₹${Number(v.price).toLocaleString("en-IN")}` : undefined,
        })),
      };
    });
  }, [allProducts, fullSelectedProject, isAdmin]);

  // Realtime: keep the React Query cache live for changes from other users
  useEffect(() => {
    const channel = supabase
      .channel("db-material-logs-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "project_material_logs" },
        () => {
          queryClient.invalidateQueries({ queryKey: ["material-logs-projects"] });
          queryClient.invalidateQueries({ queryKey: ["material-logs-dates"] });
          queryClient.invalidateQueries({ queryKey: ["material-logs-items"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);

  // Debounced search strings so server-side grouped/paginated queries stay responsive
  const [debouncedSiteSearch, setDebouncedSiteSearch] = useState("");
  const [debouncedProductFilter, setDebouncedProductFilter] = useState("");
  const [debouncedDetailSearch, setDebouncedDetailSearch] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSiteSearch(siteSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [siteSearch]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedProductFilter(filterSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [filterSearch]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedDetailSearch(detailProductSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [detailProductSearch]);

  // Level 1: Grouped project summaries (paginated)
  const projectSummariesQuery = useInfiniteQuery({
    queryKey: ["material-logs-projects", debouncedSiteSearch, debouncedProductFilter, filterProjectId, filterDate],
    queryFn: ({ pageParam }) =>
      apiRequest.fetchOffsetPaginated<ProjectLogSummary>(
        "project-material-logs/summary/projects",
        pageParam as number,
        {
          limit: 20,
          search: debouncedSiteSearch || undefined,
          productSearch: debouncedProductFilter || undefined,
          projectId: filterProjectId || undefined,
          date: filterDate || undefined,
        }
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
    staleTime: Infinity,
  });

  const projectSummaries = useMemo(
    () => projectSummariesQuery.data?.pages.flatMap((p) => p.records ?? []) ?? [],
    [projectSummariesQuery.data?.pages]
  );
  const totalProjectsCount = projectSummariesQuery.data?.pages?.[0]?.total;
  const loadingProjects = projectSummariesQuery.isLoading;

  // Level 2: Grouped date summaries for selected project (paginated)
  const dateSummariesQuery = useInfiniteQuery({
    queryKey: ["material-logs-dates", selectedProjectView?.projectId, filterDate, debouncedProductFilter],
    enabled: Boolean(selectedProjectView && !selectedDetailGroup && !isAddMode),
    queryFn: ({ pageParam }) =>
      apiRequest.fetchOffsetPaginated<DateLogSummary>(
        "project-material-logs/summary/dates",
        pageParam as number,
        {
          projectId: selectedProjectView!.projectId,
          limit: 20,
          date: filterDate || undefined,
          productSearch: debouncedProductFilter || undefined,
        }
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextOffset ?? undefined,
    staleTime: Infinity,
  });

  const dateSummaries = useMemo(
    () => dateSummariesQuery.data?.pages.flatMap((p) => p.records ?? []) ?? [],
    [dateSummariesQuery.data?.pages]
  );
  const totalDatesCount = dateSummariesQuery.data?.pages?.[0]?.total;
  const loadingDates = dateSummariesQuery.isLoading;

  // Level 3: Individual items for selected (projectId, date) (paginated)
  const detailItemsQuery = useInfiniteQuery({
    queryKey: ["material-logs-items", selectedDetailGroup?.projectId, selectedDetailGroup?.date, debouncedDetailSearch],
    enabled: Boolean(selectedDetailGroup && !isAddMode),
    queryFn: ({ pageParam }) =>
      apiRequest.fetchPaginated<ProjectMaterialLog>(
        "project-material-logs",
        pageParam as any,
        {
          limit: 20,
          projectId: selectedDetailGroup!.projectId,
          date: selectedDetailGroup!.date,
          ...(debouncedDetailSearch ? { search: debouncedDetailSearch } : {}),
        }
      ),
    initialPageParam: null as { lastId: string; lastCreatedAt: string } | null,
    getNextPageParam: (lastPage) =>
      lastPage?.nextCursor && lastPage.records?.length > 0 ? lastPage.nextCursor : null,
    staleTime: Infinity,
  });

  const detailItems = useMemo(
    () => detailItemsQuery.data?.pages.flatMap((p) => p.records ?? []) ?? [],
    [detailItemsQuery.data?.pages]
  );
  const totalDetailItemsCount = detailItemsQuery.data?.pages?.[0]?.total;
  const loadingDetailItems = detailItemsQuery.isLoading;

  const [expandedMaterialIds, setExpandedMaterialIds] = useState<Record<string, boolean>>({});

  // Combine multiple logs of the same product on the same date for frontend display (keep separate in backend)
  const groupedDetailItems = useMemo(() => {
    const map = new Map<
      string,
      {
        productId: string;
        product: Product | ProjectMaterialLog["product"];
        unitPrice: number;
        totalQuantity: number;
        totalPrice: number;
        records: ProjectMaterialLog[];
      }
    >();

    detailItems.forEach((r) => {
      const prod = r.product || allProducts.find((p) => p.id === r.productId);
      const key = r.productId || r.id;
      const unitPrice = Number(prod?.price || 0);
      const qty = Number(r.quantity || 0);
      const lineTotal = qty * unitPrice;

      if (!map.has(key)) {
        map.set(key, {
          productId: key,
          product: prod,
          unitPrice,
          totalQuantity: qty,
          totalPrice: lineTotal,
          records: [r],
        });
      } else {
        const existing = map.get(key)!;
        existing.totalQuantity += qty;
        existing.totalPrice += lineTotal;
        existing.records.push(r);
        if (!existing.product && prod) existing.product = prod;
        if (existing.unitPrice === 0 && unitPrice > 0) existing.unitPrice = unitPrice;
      }
    });

    return Array.from(map.values());
  }, [detailItems, allProducts]);

  // Add a product to the staging queue (or increment if already queued)
  const handleQueueProduct = (product: Product & { allocatedArea?: number; unit?: string }) => {
    if (!selectedProject) {
      toast({
        title: "Site required",
        description: "Please choose a project site first.",
        variant: "destructive",
      });
      return;
    }

    setTempSelectedMaterials((prev) => {
      const existing = prev.find((item) => item.product?.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product?.id === product.id
            ? { ...item, quantity: Number((item.quantity + 1).toFixed(2)) }
            : item
        );
      }
      return [
        ...prev,
        {
          queueId: Math.random().toString(36).substring(2, 9),
          product,
          quantity: 1,
          allocatedArea: product.allocatedArea || 0,
          unit: product.unit || "sq.ft",
        },
      ];
    });

    toast({
      title: "Added to Log",
      description: `${product.name} (${product.size || "1ltr"}) staged for logging.`,
    });
  };

  const handleRemoveFromQueue = (queueId: string) => {
    setTempSelectedMaterials((prev) => prev.filter((item) => item.queueId !== queueId));
  };

  const handleUpdateQueueQuantity = (queueId: string, quantity: number) => {
    setTempSelectedMaterials((prev) =>
      prev.map((item) => (item.queueId === queueId ? { ...item, quantity } : item))
    );
  };

  // Check if any queued item has quantity <= 0 or is invalid
  const hasInvalidQuantity = useMemo(() => {
    return (
      tempSelectedMaterials.length === 0 ||
      tempSelectedMaterials.some(
        (item) => Number(item.quantity) <= 0 || isNaN(Number(item.quantity))
      )
    );
  }, [tempSelectedMaterials]);

  // Save queued materials to database
  const handleSaveLogs = async (keepOpen = false) => {
    const activeProject = selectedProject;
    if (!activeProject || tempSelectedMaterials.length === 0) {
      toast({
        title: "Cannot save",
        description: "Please select a site and add at least one material to log.",
        variant: "destructive",
      });
      return;
    }

    if (tempSelectedMaterials.some((item) => Number(item.quantity) <= 0 || isNaN(Number(item.quantity)))) {
      toast({
        title: "Invalid quantity",
        description: "All quantities must be greater than 0 to save.",
        variant: "destructive",
      });
      return;
    }

    setSubmittingLogs(true);
    let successCount = 0;
    const newRecords: ProjectMaterialLog[] = [];
    const activeDate = currentDate;

    for (const item of tempSelectedMaterials) {
      try {
        const payload = {
          date: new Date(activeDate).toISOString(),
          projectId: activeProject.id,
          productId: item.product.id,
          quantity: item.quantity,
        };

        const result = await apiRequest.create<ProjectMaterialLog>("project-material-logs", payload as any);

        const fullRecord: ProjectMaterialLog = {
          ...payload,
          ...result,
          project: { name: activeProject.name },
          product: {
            name: item.product.name,
            price: Number(item.product.price),
            size: item.product.size,
          },
        };
        newRecords.push(fullRecord);
        successCount++;
      } catch (err: any) {
        toast({
          title: `Failed to log ${item.product.name}`,
          description: err.message || "An error occurred.",
          variant: "destructive",
        });
      }
    }

    if (successCount > 0) {
      queryClient.invalidateQueries({ queryKey: ["material-logs-projects"] });
      queryClient.invalidateQueries({ queryKey: ["material-logs-dates"] });
      queryClient.invalidateQueries({ queryKey: ["material-logs-items"] });
      const addedValue = newRecords.reduce(
        (sum, r) => sum + Number(r.quantity || 0) * Number(r.product?.price || 0),
        0
      );
      if (selectedProjectView && selectedProjectView.projectId === activeProject.id) {
        setSelectedProjectView((prev) =>
          prev
            ? {
                ...prev,
                totalItems: prev.totalItems + successCount,
                ...(prev.totalValue !== undefined ? { totalValue: prev.totalValue + addedValue } : {}),
              }
            : prev
        );
      }
      if (
        selectedDetailGroup &&
        selectedDetailGroup.projectId === activeProject.id &&
        selectedDetailGroup.date === activeDate
      ) {
        setSelectedDetailGroup((prev) =>
          prev
            ? {
                ...prev,
                totalItems: prev.totalItems + successCount,
                ...(prev.totalValue !== undefined ? { totalValue: prev.totalValue + addedValue } : {}),
              }
            : prev
        );
      }
      toast({
        title: "Materials logged successfully",
        description: `Successfully logged ${successCount} material(s) for "${activeProject.name}".`,
      });
      setTempSelectedMaterials([]);
      if (!keepOpen) {
        setIsAddMode(false);
      }
    }
    setSubmittingLogs(false);
  };

  // Delete one or more logged entries (used for single entries or combined same-date product rows)
  const handleDeleteLogs = async (records: ProjectMaterialLog[], productName: string) => {
    if (records.length === 0) return;
    const msg =
      records.length > 1
        ? `Are you sure you want to delete all ${records.length} log entries for ${productName} on this date?`
        : `Are you sure you want to delete the log for ${productName}?`;
    if (!confirm(msg)) return;

    try {
      await Promise.all(records.map((rec) => apiRequest.delete("project-material-logs", rec.id)));
      const deletedIds = new Set(records.map((rec) => rec.id));
      const removedValue = records.reduce((sum, rec) => {
        const prod = rec.product || allProducts.find((p) => p.id === rec.productId);
        return sum + Number(rec.quantity || 0) * Number(prod?.price || 0);
      }, 0);

      queryClient.setQueryData<any>(
        ["material-logs-items", selectedDetailGroup?.projectId, selectedDetailGroup?.date, debouncedDetailSearch],
        (old: any) => {
          if (!old?.pages) return old;
          return {
            ...old,
            pages: old.pages.map((p: any) => {
              const prevRecords = p.records ?? [];
              const nextRecords = prevRecords.filter((item: ProjectMaterialLog) => !deletedIds.has(item.id));
              const removedCount = prevRecords.length - nextRecords.length;
              return {
                ...p,
                records: nextRecords,
                ...(typeof p.total === "number" ? { total: Math.max(0, p.total - removedCount) } : {}),
              };
            }),
          };
        }
      );

      setSelectedDetailGroup((prev) =>
        prev
          ? {
              ...prev,
              totalItems: Math.max(0, prev.totalItems - records.length),
              ...(prev.totalValue !== undefined ? { totalValue: Math.max(0, prev.totalValue - removedValue) } : {}),
            }
          : prev
      );
      setSelectedProjectView((prev) =>
        prev
          ? {
              ...prev,
              totalItems: Math.max(0, prev.totalItems - records.length),
              ...(prev.totalValue !== undefined ? { totalValue: Math.max(0, prev.totalValue - removedValue) } : {}),
            }
          : prev
      );

      queryClient.invalidateQueries({ queryKey: ["material-logs-projects"] });
      queryClient.invalidateQueries({ queryKey: ["material-logs-dates"] });
      queryClient.invalidateQueries({ queryKey: ["material-logs-items"] });

      toast({
        title: records.length > 1 ? "Logs deleted" : "Log deleted",
        description:
          records.length > 1
            ? `Successfully deleted ${records.length} material logs for "${productName}".`
            : `Successfully deleted material log for "${productName}".`,
      });
    } catch (err: any) {
      toast({
        title: "Delete failed",
        description: err.message || "Could not delete log.",
        variant: "destructive",
      });
    }
  };

  const openEditLogModal = (entry: ProjectMaterialLog) => {
    const prod = entry.product || allProducts.find((p) => p.id === entry.productId);
    const prodName = prod?.name || "";
    const entryDateStr = entry.date
      ? new Date(entry.date).toISOString().split("T")[0]
      : selectedDetailGroup?.date || new Date().toISOString().split("T")[0];
    setEditingLog(entry);
    setEditDate(entryDateStr);
    setEditProductName(prodName);
    setEditProductDisplay(prodName);
    setEditProductId(entry.productId);
    setEditQuantity(String(Number(entry.quantity || 1)));
  };

  const handleUpdateLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLog) return;

    const numericQty = Number(editQuantity);
    if (!editProductId) {
      toast({
        title: "Product required",
        description: "Please select a product and pack size.",
        variant: "destructive",
      });
      return;
    }
    if (isNaN(numericQty) || numericQty <= 0) {
      toast({
        title: "Invalid quantity",
        description: "Please enter a positive pack quantity.",
        variant: "destructive",
      });
      return;
    }

    setSavingEdit(true);
    try {
      const updated = await apiRequest.update<ProjectMaterialLog>(
        "project-material-logs",
        editingLog.id,
        {
          productId: editProductId,
          quantity: numericQty,
          date: editDate,
        }
      );

      const oldProd = editingLog.product || allProducts.find((p) => p.id === editingLog.productId);
      const newProd = (updated as any)?.product || allProducts.find((p) => p.id === editProductId);
      const oldValue = Number(editingLog.quantity || 0) * Number(oldProd?.price || 0);
      const newValue = numericQty * Number(newProd?.price || 0);
      const valueDiff = newValue - oldValue;
      const movedToOtherDate = Boolean(selectedDetailGroup && editDate !== selectedDetailGroup.date);

      queryClient.setQueryData<any>(
        ["material-logs-items", selectedDetailGroup?.projectId, selectedDetailGroup?.date, debouncedDetailSearch],
        (old: any) => {
          if (!old?.pages) return old;
          return {
            ...old,
            pages: old.pages.map((p: any) => {
              const prevRecords = p.records ?? [];
              const nextRecords = movedToOtherDate
                ? prevRecords.filter((item: ProjectMaterialLog) => item.id !== editingLog.id)
                : prevRecords.map((item: ProjectMaterialLog) =>
                    item.id === editingLog.id ? { ...item, ...updated } : item
                  );
              const removedCount = prevRecords.length - nextRecords.length;
              return {
                ...p,
                records: nextRecords,
                ...(typeof p.total === "number" ? { total: Math.max(0, p.total - removedCount) } : {}),
              };
            }),
          };
        }
      );

      setSelectedDetailGroup((prev) =>
        prev
          ? {
              ...prev,
              totalItems: movedToOtherDate ? Math.max(0, prev.totalItems - 1) : prev.totalItems,
              ...(prev.totalValue !== undefined
                ? {
                    totalValue: Math.max(
                      0,
                      prev.totalValue + (movedToOtherDate ? -oldValue : valueDiff)
                    ),
                  }
                : {}),
            }
          : prev
      );
      setSelectedProjectView((prev) =>
        prev
          ? {
              ...prev,
              ...(prev.totalValue !== undefined
                ? { totalValue: Math.max(0, prev.totalValue + valueDiff) }
                : {}),
            }
          : prev
      );

      queryClient.invalidateQueries({ queryKey: ["material-logs-projects"] });
      queryClient.invalidateQueries({ queryKey: ["material-logs-dates"] });
      queryClient.invalidateQueries({ queryKey: ["material-logs-items"] });

      toast({
        title: "Material log updated",
        description: `Updated log for "${newProd?.name || "Product"}".`,
      });
      setEditingLog(null);
    } catch (err: any) {
      toast({
        title: "Update failed",
        description: err.message || "Could not update material log.",
        variant: "destructive",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return "—";
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  const formatLoggedDateTime = (dateVal?: string | Date | null) => {
    if (!dateVal) return "—";
    try {
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) return "—";
      const datePart = d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      const timePart = d.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      });
      return `${datePart}, ${timePart}`;
    } catch {
      return "—";
    }
  };

  const handleOpenProjectView = (proj: ProjectLogSummary) => {
    setSelectedProjectView(proj);
    setSelectedDetailGroup(null);
    setDetailProductSearch("");
    const matchProj = projectsList.find((p) => p.id === proj.projectId);
    if (matchProj) {
      setSelectedProject(matchProj);
      setProjectSelectDisplay(matchProj.name);
      fetchFullProjectDetails(matchProj.id);
    }
  };

  const handleOpenDateView = (d: DateLogSummary) => {
    setSelectedDetailGroup(d);
    setDetailProductSearch("");
    const matchProj = projectsList.find((p) => p.id === d.projectId);
    if (matchProj) {
      setSelectedProject(matchProj);
      setProjectSelectDisplay(matchProj.name);
      fetchFullProjectDetails(matchProj.id);
    }
  };

  const handleBackToProjects = () => {
    setSelectedProjectView(null);
    setSelectedDetailGroup(null);
    setDetailProductSearch("");
    setIsAddMode(false);
    setTempSelectedMaterials([]);
  };

  const handleBackToDates = () => {
    setSelectedDetailGroup(null);
    setDetailProductSearch("");
    setIsAddMode(false);
    setTempSelectedMaterials([]);
  };

  // Total quantity staged in current queue
  const totalStagedQuantity = useMemo(() => {
    return tempSelectedMaterials.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  }, [tempSelectedMaterials]);

  // Total estimated amount staged in current queue
  const totalStagedAmount = useMemo(() => {
    return tempSelectedMaterials.reduce(
      (sum, item) => sum + (Number(item.quantity) || 0) * Number(item.product?.price || 0),
      0
    );
  }, [tempSelectedMaterials]);

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* ─────────────────────────────────────────────────────────────
          MODE 1: DIRECT ADD MATERIAL USAGE PAGE / CARD
      ───────────────────────────────────────────────────────────── */}
      {isAddMode && (
        <div className="space-y-6 max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-zinc-800/80 pb-4">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setIsAddMode(false);
                  setTempSelectedMaterials([]);
                  setSelectedProductName("");
                  setSelectedVariationId("");
                  setProductSelectDisplay("");
                }}
                className="h-9 px-3 gap-1.5 font-semibold text-xs rounded-xl"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Ledger
              </Button>
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 font-display flex items-center gap-2">
                  <PackagePlus className="h-6 w-6 text-primary" />
                  Log Material Usage
                </h2>
                <p className="text-xs text-muted-foreground font-medium">
                  Record paints and materials consumed on site directly
                </p>
              </div>
            </div>

            {selectedProject && (
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20 font-bold px-3 py-1 text-xs rounded-full">
                  <Building className="h-3 w-3 mr-1 inline" />
                  {selectedProject.name}
                </Badge>
                <Badge variant="secondary" className="font-semibold text-xs px-3 py-1 rounded-full">
                  <Calendar className="h-3 w-3 mr-1 inline" />
                  {formatDate(currentDate)}
                </Badge>
              </div>
            )}
          </div>

          {/* Unified Card for Logging Material Usage */}
          <Card className="border border-slate-200/80 bg-white dark:bg-zinc-950 shadow-md rounded-2xl overflow-visible">
            <CardHeader className="py-4 px-6 border-b bg-slate-50/50 dark:bg-zinc-900/20">
              <CardTitle className="text-sm font-extrabold tracking-tight flex items-center gap-2 text-slate-800 dark:text-slate-100">
                <ClipboardList className="h-4 w-4 text-primary" />
                Material Usage Details
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6 overflow-visible">
              {/* Step 1: Work Date & Project Site */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Work Date */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-primary" />
                    Work Date *
                  </label>
                  <Input
                    type="date"
                    value={currentDate}
                    onChange={(e) => setCurrentDate(e.target.value)}
                    className="font-medium h-10 pl-3"
                  />
                </div>

                {/* Project Site Selector */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <Building className="h-3.5 w-3.5 text-primary" />
                    Project Site *
                  </label>
                  <SearchableSelect
                    value={selectedProject?.id || ""}
                    displayValue={projectSelectDisplay}
                    options={projectsList.map((p) => ({ id: p.id, label: p.name }))}
                    placeholder="Search project site..."
                    allLabel="Select a project site"
                    onSearchChange={setProjectSelectDisplay}
                    onSelect={(id, label) => {
                      const match = projectsList.find((p) => p.id === id);
                      if (match) {
                        setSelectedProject(match);
                        setProjectSelectDisplay(label);
                        fetchFullProjectDetails(id);
                      }
                    }}
                    onClear={() => {
                      setSelectedProject(null);
                      setProjectSelectDisplay("");
                      setFullSelectedProject(null);
                      setTempSelectedMaterials([]);
                      setSelectedProductName("");
                      setSelectedVariationId("");
                      setProductSelectDisplay("");
                    }}
                    onEnter={(val) => projectsQuery.forceServerSearch(val)}
                    hasMoreBackend={projectsQuery.hasNextPage}
                    onLoadMore={projectsQuery.fetchNextPage}
                    isLoadingMore={projectsQuery.isFetchingNextPage}
                    isSearching={projectsQuery.isServerSearching}
                    totalCount={projectsQuery.totalCount}
                    inputHeight="h-10"
                    textSize="text-sm font-medium"
                  />
                </div>
              </div>

              {/* Step 2: Product / Material Searchable Dropdown & Pack Size */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                <label className="text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Package className="h-3.5 w-3.5 text-primary" />
                    Product / Material *
                  </span>
                  {selectedProject && (
                    <span className="text-[11px] text-muted-foreground font-normal">
                      (Search product, then select pack size)
                    </span>
                  )}
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                  <div className="flex-1">
                    <SearchableSelect
                      value={selectedProductName}
                      displayValue={productSelectDisplay}
                      options={productOptions}
                      placeholder={
                        !selectedProject
                          ? "Select a project site first..."
                          : "Search product from catalog by name or brand..."
                      }
                      disabled={!selectedProject}
                      createResource="products"
                      onCreated={(chosen) => {
                        setSelectedProductName(chosen.name);
                        setProductSelectDisplay(chosen.name);
                        setSelectedVariationId(chosen.id);
                      }}
                      onSearchChange={setProductSelectDisplay}
                      onSelect={(selectedId) => {
                        const chosen = allProducts.find((p) => p.id === selectedId);
                        if (chosen) {
                          setSelectedProductName(chosen.name);
                          setProductSelectDisplay(chosen.name);
                          setSelectedVariationId(chosen.id);
                        } else {
                          setSelectedProductName(selectedId);
                          setProductSelectDisplay(selectedId);
                          const variations = allProducts.filter(
                            (p) => p.name?.toLowerCase().trim() === selectedId.toLowerCase().trim()
                          );
                          setSelectedVariationId(variations[0]?.id || "");
                        }
                      }}
                      onClear={() => {
                        setSelectedProductName("");
                        setSelectedVariationId("");
                        setProductSelectDisplay("");
                      }}
                      onEnter={(val) => allProductsQuery.forceServerSearch(val)}
                      hasMoreBackend={allProductsQuery.hasNextPage}
                      onLoadMore={allProductsQuery.fetchNextPage}
                      isLoadingMore={allProductsQuery.isFetchingNextPage}
                      isSearching={allProductsQuery.isServerSearching}
                      totalCount={allProductsQuery.totalCount}
                      inputHeight="h-10"
                      textSize="text-sm font-medium"
                    />
                  </div>

                  {selectedProductName && availableVariations.length > 0 && (
                    <div className="w-full sm:w-64">
                      <select
                        value={selectedVariationId}
                        onChange={(e) => setSelectedVariationId(e.target.value)}
                        className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {availableVariations.map((v) => {
                          const litres = getProductSizeInLitres(v.size);
                          const perLitre = litres > 0 ? Number(v.price) / litres : Number(v.price);
                          return (
                            <option key={v.id} value={v.id}>
                              {v.size || "1ltr"}{isAdmin ? ` — ₹${Number(v.price).toLocaleString("en-IN")} (₹${perLitre.toFixed(2)}/L)` : ""}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  <Button
                    type="button"
                    disabled={!selectedProject || !selectedVariationId}
                    onClick={() => {
                      const selectedProd = allProducts.find((p) => p.id === selectedVariationId);
                      if (selectedProd) {
                        handleQueueProduct(selectedProd);
                      }
                    }}
                    className="h-10 px-4 font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shadow-sm"
                  >
                    <Plus className="h-4 w-4" />
                    Add to Log
                  </Button>
                </div>
              </div>

              {/* Step 3: Staged Materials List */}
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-zinc-800/80">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-700 dark:text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <ClipboardList className="h-3.5 w-3.5 text-emerald-600" />
                    Materials Being Logged ({tempSelectedMaterials.length})
                  </h3>
                  {tempSelectedMaterials.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setTempSelectedMaterials([])}
                      className="text-xs text-muted-foreground hover:text-destructive h-7 px-2"
                    >
                      Clear All
                    </Button>
                  )}
                </div>

                {tempSelectedMaterials.length === 0 ? (
                  <div className="p-8 text-center border border-dashed border-slate-200 dark:border-zinc-800 rounded-xl space-y-2 bg-slate-50/40 dark:bg-zinc-900/20">
                    <PackagePlus className="h-8 w-8 text-muted-foreground/40 mx-auto" />
                    <p className="text-xs font-bold text-foreground">No materials added yet</p>
                    <p className="text-[11px] text-muted-foreground max-w-sm mx-auto">
                      {!selectedProject
                        ? "Select a project site first, then search and choose products from the dropdown above."
                        : "Use the searchable dropdown above to select products from the catalog or site materials to log for this date."}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="divide-y border border-slate-200 dark:border-zinc-800 rounded-xl overflow-hidden bg-white dark:bg-zinc-900 shadow-xs">
                      {tempSelectedMaterials.map(
                        ({ queueId, product: p, quantity }) => {
                          if (!p) return null;
                          const isInvalid = Number(quantity) <= 0 || isNaN(Number(quantity));

                          return (
                            <div
                              key={queueId}
                              className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 dark:hover:bg-zinc-800/30 transition-colors"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="font-bold text-xs text-slate-800 dark:text-slate-100">
                                    {p.name}
                                  </p>
                                  {p.brand?.name && (
                                    <span className="text-[10px] text-muted-foreground font-medium">
                                      ({p.brand.name})
                                    </span>
                                  )}
                                  {p.size && (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300">
                                      {p.size}
                                    </span>
                                  )}
                                  {isAdmin && Number(p.price || 0) > 0 && (
                                    <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800/40 px-1.5 py-0.5 rounded">
                                      ₹{Number(p.price).toLocaleString("en-IN")} / pack
                                    </span>
                                  )}
                                </div>
                                {isAdmin && Number(p.price || 0) > 0 && Number(quantity) > 0 && (
                                  <p className="text-[11px] font-mono text-muted-foreground mt-0.5">
                                    Total: <span className="font-bold text-emerald-600 dark:text-emerald-400">₹{(Number(quantity) * Number(p.price)).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                    <span className="text-[10px] text-muted-foreground ml-2">
                                      ({(Number(quantity) * getProductSizeInLitres(p.size)).toFixed(2)} L)
                                    </span>
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-4 self-end sm:self-center">
                                <div className="flex items-center gap-2">
                                  <label className="text-xs font-semibold text-muted-foreground whitespace-nowrap">
                                    Quantity:
                                  </label>
                                  <div className="flex items-center gap-2">
                                    <Input
                                      type="number"
                                      min="0"
                                      step="any"
                                      showClear={false}
                                      value={quantity === 0 ? "0" : (quantity ?? "")}
                                      onChange={(e) => {
                                        const raw = e.target.value;
                                        handleUpdateQueueQuantity(
                                          queueId,
                                          raw === "" ? 0 : parseFloat(raw)
                                        );
                                      }}
                                      className={`h-8 w-20 text-xs font-bold text-center px-2 ${
                                        isInvalid
                                          ? "border-destructive focus-visible:ring-destructive text-destructive"
                                          : ""
                                      }`}
                                      placeholder="0"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleUpdateQueueQuantity(queueId, 0)}
                                      tabIndex={-1}
                                      className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors rounded-full focus:outline-none ml-1.5"
                                      title="Clear value"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                    {isInvalid && (
                                      <span className="text-[10px] text-destructive font-semibold ml-2 whitespace-nowrap">
                                        Must be &gt; 0
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleRemoveFromQueue(queueId)}
                                  className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/20"
                                  title="Remove from log"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          );
                        }
                      )}
                    </div>

                    {/* Summary Bar */}
                    <div className="p-3.5 bg-slate-50 dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 rounded-xl flex items-center justify-between text-xs">
                      <div className="flex items-center gap-4 flex-wrap">
                        <span className="text-muted-foreground font-medium">
                          Total Products:{" "}
                          <strong className="text-foreground">{tempSelectedMaterials.length}</strong>
                        </span>
                        <span className="text-muted-foreground font-medium">
                          Total Quantity:{" "}
                          <strong className="text-foreground font-mono">{totalStagedQuantity} Packs</strong>
                        </span>
                        {isAdmin && totalStagedAmount > 0 && (
                          <span className="text-muted-foreground font-medium">
                            Total Value:{" "}
                            <strong className="text-emerald-600 dark:text-emerald-400 font-mono">
                              ₹{totalStagedAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </strong>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-2 flex flex-col sm:flex-row gap-3">
                      <Button
                        type="button"
                        onClick={() => handleSaveLogs(false)}
                        disabled={submittingLogs || hasInvalidQuantity}
                        className="flex-1 font-bold h-10 shadow-md"
                      >
                        {submittingLogs ? "Saving..." : "Save"}
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        disabled={submittingLogs || hasInvalidQuantity}
                        onClick={() => handleSaveLogs(true)}
                        className="sm:w-auto font-semibold h-10 px-4"
                      >
                        Save & Log Another Site
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setTempSelectedMaterials([]);
                          setIsAddMode(false);
                          setSelectedProductName("");
                          setSelectedVariationId("");
                          setProductSelectDisplay("");
                        }}
                        className="sm:w-auto text-xs text-muted-foreground h-10 px-4"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODE 2A: PROJECT SUMMARY LEDGER VIEW (LEVEL 1)
      ───────────────────────────────────────────────────────────── */}
      {!isAddMode && !selectedProjectView && !selectedDetailGroup && (
        <>
          {/* PAGE HEADER */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-6 w-6 text-primary" />
              <h2 className="text-2xl font-extrabold tracking-tight text-slate-800 dark:text-slate-100 font-display">
                Material Usage Logs
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Quick Search for Project Site */}
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search project site..."
                  value={siteSearch}
                  onChange={(e) => setSiteSearch(e.target.value)}
                  className="pl-9 pr-8 h-9 text-xs bg-white dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 rounded-lg shadow-sm font-medium"
                />
                {siteSearch && (
                  <button
                    type="button"
                    onClick={() => setSiteSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded transition-colors"
                    title="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <Button
                variant={showFilterCard ? "default" : "outline"}
                onClick={() => setShowFilterCard(!showFilterCard)}
                className="font-medium flex items-center gap-1.5 shadow-sm h-9 text-xs"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Filters
                {filterSearch || filterDate || filterProjectId ? (
                  <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-primary text-primary-foreground rounded-full font-medium">
                    !
                  </span>
                ) : null}
              </Button>

              <Button
                onClick={() => {
                  setIsAddMode(true);
                  setSelectedDetailGroup(null);
                }}
                className="font-medium flex items-center gap-1.5 shadow-sm h-9 text-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                Log Material Usage
              </Button>
            </div>
          </div>

          {/* FILTER CONTROLS FOR TABLE LISTINGS */}
          {showFilterCard && (
            <Card className="border border-slate-200/60 bg-white dark:bg-zinc-950 shadow-sm rounded-2xl">
              <CardHeader className="py-4 border-b border-slate-100 dark:border-zinc-900 flex flex-row items-center gap-2">
                <SlidersHorizontal size={14} className="text-primary" />
                <CardTitle className="text-xs font-extrabold uppercase text-slate-600 dark:text-zinc-400 tracking-wider">
                  Filter Ledger Records
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5 flex flex-wrap gap-4 items-end">
                <div className="space-y-1 w-full sm:w-56">
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase">Search Product</label>
                  <Input
                    placeholder="Filter by product name..."
                    value={filterSearch}
                    onChange={(e) => setFilterSearch(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1 w-full sm:w-48">
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase">Project Site</label>
                  <SearchableSelect
                    value={filterProjectId}
                    displayValue={filterProjectDisplay}
                    options={projectsList.map((p) => ({ id: p.id, label: p.name }))}
                    placeholder="All Projects"
                    allLabel="All Projects"
                    onSearchChange={setFilterProjectDisplay}
                    onSelect={(id, label) => {
                      setFilterProjectId(id);
                      setFilterProjectDisplay(id ? label : "");
                    }}
                    onClear={() => {
                      setFilterProjectId("");
                      setFilterProjectDisplay("");
                    }}
                    onEnter={(val) => projectsQuery.forceServerSearch(val)}
                    hasMoreBackend={projectsQuery.hasNextPage}
                    onLoadMore={projectsQuery.fetchNextPage}
                    isLoadingMore={projectsQuery.isFetchingNextPage}
                    isSearching={projectsQuery.isServerSearching}
                    totalCount={projectsQuery.totalCount}
                    inputHeight="h-9"
                    textSize="text-xs"
                  />
                </div>
                <div className="space-y-1 w-full sm:w-40">
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase">Log Date</label>
                  <Input
                    type="date"
                    value={filterDate}
                    onChange={(e) => setFilterDate(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setFilterSearch("");
                    setFilterProjectId("");
                    setFilterProjectDisplay("");
                    setFilterDate("");
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground font-semibold h-9 ml-auto"
                >
                  Clear Filters
                </Button>
              </CardContent>
            </Card>
          )}

          {/* GROUPED BY PROJECT SUMMARY TABLE */}
          <div className="space-y-6">
            {loadingProjects ? (
              <div className="flex flex-col items-center justify-center py-20 bg-white/40 dark:bg-zinc-950/40 rounded-2xl border border-slate-200 dark:border-zinc-800">
                <Loader2 className="h-8 w-8 animate-spin text-primary mb-3" />
                <p className="text-sm font-semibold text-slate-500 animate-pulse">
                  Fetching material usage summary...
                </p>
              </div>
            ) : (
              <div className="w-full overflow-x-auto no-scrollbar bg-card border border-border rounded-xl shadow-sm-soft">
                <table className="w-full min-w-max text-sm">
                  <thead>
                    <tr className="border-b bg-muted/50 transition-colors">
                      <th className="h-12 px-4 text-left font-medium text-muted-foreground select-none">Project Name</th>
                      <th className="h-12 px-4 text-center font-medium text-muted-foreground select-none">Total Items Logged</th>
                      {isAdmin && <th className="h-12 px-4 text-right font-medium text-muted-foreground select-none">Total Value</th>}
                      <th className="h-12 px-4 text-center font-medium text-muted-foreground select-none">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {projectSummaries.length === 0 ? (
                      <tr>
                        <td colSpan={isAdmin ? 4 : 3} className="h-28 text-center text-muted-foreground align-middle">
                          <div className="flex flex-col items-center justify-center space-y-1.5">
                            {siteSearch ? (
                              <>
                                <p className="text-sm font-semibold">
                                  No project sites matching "{siteSearch}"
                                </p>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setSiteSearch("")}
                                  className="text-xs text-primary font-bold h-7"
                                >
                                  Clear Search
                                </Button>
                              </>
                            ) : filterSearch || filterProjectId || filterDate ? (
                              <>
                                <p className="text-sm font-semibold">
                                  No material logs match active filters.
                                </p>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setFilterSearch("");
                                    setFilterProjectId("");
                                    setFilterProjectDisplay("");
                                    setFilterDate("");
                                  }}
                                  className="text-xs text-primary font-bold h-7"
                                >
                                  Reset Filters
                                </Button>
                              </>
                            ) : (
                              <p className="text-sm font-semibold">
                                No material logs found. Click "Log Material Usage" above to start logging.
                              </p>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      projectSummaries.map((p) => {
                        const totalVal = Number(p.totalValue || 0);
                        return (
                          <tr
                            key={p.projectId}
                            className="border-b transition-colors hover:bg-muted/30 cursor-pointer"
                            onClick={() => handleOpenProjectView(p)}
                          >
                            <td className="p-4 align-middle font-bold text-foreground">
                              {p.projectName}
                            </td>
                            <td className="p-4 align-middle text-center">
                              <Badge
                                variant="secondary"
                                className="bg-slate-100 dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 font-semibold text-xs px-2.5 py-0.5 rounded-full border border-slate-200/20"
                              >
                                {p.totalItems} {p.totalItems === 1 ? "Item" : "Items"}
                              </Badge>
                            </td>
                            {isAdmin && (
                              <td className="p-4 align-middle text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                {totalVal > 0
                                  ? `₹${totalVal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                                  : "—"}
                              </td>
                            )}
                            <td className="p-4 align-middle text-center" onClick={(e) => e.stopPropagation()}>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleOpenProjectView(p)}
                                className="font-bold text-xs text-primary hover:text-primary hover:bg-primary/5 rounded-lg inline-flex items-center gap-1"
                              >
                                View Dates
                                <ChevronRight className="h-3.5 w-3.5" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
                <LoadMoreFooter
                  loadedCount={projectSummaries.length}
                  totalCount={totalProjectsCount}
                  hasNextPage={projectSummariesQuery.hasNextPage}
                  isFetchingNextPage={projectSummariesQuery.isFetchingNextPage}
                  onLoadMore={() => projectSummariesQuery.fetchNextPage()}
                  itemLabel="projects"
                />
              </div>
            )}
          </div>
        </>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODE 2B: PROJECT DATES SUMMARY VIEW (LEVEL 2)
      ───────────────────────────────────────────────────────────── */}
      {!isAddMode && selectedProjectView && !selectedDetailGroup && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/60 dark:border-zinc-800/60 pb-4">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={handleBackToProjects}
                className="h-9 w-9 p-0 rounded-xl"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className={TYPOGRAPHY.pageTitle}>
                  {selectedProjectView.projectName}
                </h1>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Date-wise Material Usage Summary
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="outline" className="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50 font-bold px-3 py-1 text-xs rounded-full">
                {selectedProjectView.totalItems} Total Items
              </Badge>
              {isAdmin && Number(selectedProjectView.totalValue || 0) > 0 && (
                <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20 font-bold px-3 py-1 text-xs rounded-full">
                  Total Value: ₹{Number(selectedProjectView.totalValue).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </Badge>
              )}
              <Button
                size="sm"
                className="font-bold h-8 ml-1"
                onClick={() => {
                  const matchProj = projectsList.find((p) => p.id === selectedProjectView.projectId);
                  if (matchProj) {
                    setSelectedProject(matchProj);
                    setProjectSelectDisplay(matchProj.name);
                    fetchFullProjectDetails(matchProj.id);
                  }
                  setIsAddMode(true);
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Log Material Usage
              </Button>
            </div>
          </div>

          {loadingDates ? (
            <div className="flex flex-col items-center justify-center py-20 bg-white/40 dark:bg-zinc-950/40 rounded-2xl border border-slate-200 dark:border-zinc-800">
              <Loader2 className="h-8 w-8 animate-spin text-primary mb-3" />
              <p className="text-sm font-semibold text-slate-500 animate-pulse">
                Fetching logged dates...
              </p>
            </div>
          ) : (
            <div className="w-full overflow-x-auto no-scrollbar bg-card border border-border rounded-xl shadow-sm-soft">
              <table className="w-full min-w-max text-sm">
                <thead>
                  <tr className="border-b bg-muted/50 transition-colors">
                    <th className="h-12 px-4 text-left font-medium text-muted-foreground select-none">Date</th>
                    <th className="h-12 px-4 text-center font-medium text-muted-foreground select-none">Items Logged</th>
                    {isAdmin && <th className="h-12 px-4 text-right font-medium text-muted-foreground select-none">Total Value</th>}
                    <th className="h-12 px-4 text-center font-medium text-muted-foreground select-none">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {dateSummaries.length === 0 ? (
                    <tr>
                      <td colSpan={isAdmin ? 4 : 3} className="h-24 text-center text-muted-foreground align-middle">
                        No material usage logs found for this project.
                      </td>
                    </tr>
                  ) : (
                    dateSummaries.map((d) => {
                      const totalVal = Number(d.totalValue || 0);
                      return (
                        <tr
                          key={`${d.date}_${d.projectId}`}
                          className="border-b transition-colors hover:bg-muted/30 cursor-pointer"
                          onClick={() => handleOpenDateView(d)}
                        >
                          <td className="p-4 align-middle font-semibold text-foreground">
                            {formatDate(d.date)}
                          </td>
                          <td className="p-4 align-middle text-center">
                            <Badge
                              variant="secondary"
                              className="bg-slate-100 dark:bg-zinc-900 text-slate-700 dark:text-zinc-300 font-semibold text-xs px-2.5 py-0.5 rounded-full border border-slate-200/20"
                            >
                              {d.totalItems} {d.totalItems === 1 ? "Item" : "Items"}
                            </Badge>
                          </td>
                          {isAdmin && (
                            <td className="p-4 align-middle text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {totalVal > 0
                                ? `₹${totalVal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                                : "—"}
                            </td>
                          )}
                          <td className="p-4 align-middle text-center" onClick={(e) => e.stopPropagation()}>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleOpenDateView(d)}
                              className="font-bold text-xs text-primary hover:text-primary hover:bg-primary/5 rounded-lg inline-flex items-center gap-1"
                            >
                              View Sheet
                              <ChevronRight className="h-3.5 w-3.5" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
              <LoadMoreFooter
                loadedCount={dateSummaries.length}
                totalCount={totalDatesCount}
                hasNextPage={dateSummariesQuery.hasNextPage}
                isFetchingNextPage={dateSummariesQuery.isFetchingNextPage}
                onLoadMore={() => dateSummariesQuery.fetchNextPage()}
                itemLabel="dates"
              />
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODE 3: DETAILED VIEW MODE (LEVEL 3 - DATE ITEMS PAGINATED)
      ───────────────────────────────────────────────────────────── */}
      {selectedDetailGroup && !isAddMode && (
        <div className="space-y-6">
          {/* Back Button and Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/60 dark:border-zinc-800/60 pb-4">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={handleBackToDates}
                className="h-9 w-9 p-0 rounded-xl"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h1 className={TYPOGRAPHY.pageTitle}>
                  {selectedDetailGroup.projectName}
                </h1>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Material Usage Sheet for {formatDate(selectedDetailGroup.date)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="outline" className="bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/50 font-bold px-3 py-1 text-xs rounded-full">
                {totalDetailItemsCount ?? selectedDetailGroup.totalItems} Items Logged
              </Badge>
              {isAdmin && Number(selectedDetailGroup.totalValue || 0) > 0 && (
                <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20 font-bold px-3 py-1 text-xs rounded-full">
                  Total Value: ₹{Number(selectedDetailGroup.totalValue).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </Badge>
              )}
              <Button
                size="sm"
                className="font-bold h-8 ml-2"
                onClick={() => {
                  setCurrentDate(selectedDetailGroup.date);
                  const matchProj =
                    projectsList.find((p) => p.id === selectedDetailGroup.projectId) ||
                    selectedProject;
                  if (matchProj) {
                    setSelectedProject(matchProj);
                    setProjectSelectDisplay(matchProj.name);
                    fetchFullProjectDetails(matchProj.id);
                  }
                  setIsAddMode(true);
                  setSelectedDetailGroup(null);
                }}
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Log More Materials
              </Button>
            </div>
          </div>

          <div className="w-full">
            {/* Logged Materials List */}
            <Card className="border border-slate-200/80 dark:border-zinc-800/80 shadow-md bg-white dark:bg-zinc-950 rounded-2xl overflow-hidden">
              <CardHeader className="p-4 sm:p-5 border-b border-slate-100 dark:border-zinc-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <CardTitle className="text-sm font-bold flex items-center gap-2 text-slate-800 dark:text-slate-200">
                  <ClipboardList className="h-4 w-4 text-emerald-500" />
                  Logged Materials ({groupedDetailItems.length}
                  {groupedDetailItems.length !== detailItems.length ? ` • ${detailItems.length} entries` : ""}
                  {totalDetailItemsCount !== undefined && totalDetailItemsCount !== detailItems.length ? ` / ${totalDetailItemsCount}` : ""})
                </CardTitle>

                {/* Product Search Field */}
                <div className="relative w-full sm:w-72">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search products in this sheet..."
                    value={detailProductSearch}
                    onChange={(e) => setDetailProductSearch(e.target.value)}
                    className="pl-8 pr-7 h-9 text-xs bg-slate-50 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 rounded-lg font-medium"
                  />
                  {detailProductSearch && (
                    <button
                      type="button"
                      onClick={() => setDetailProductSearch("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded transition-colors"
                      title="Clear product search"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {loadingDetailItems ? (
                  <div className="p-16 text-center text-muted-foreground flex flex-col items-center justify-center space-y-3">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="text-sm font-semibold">Loading material items...</p>
                  </div>
                ) : detailItems.length === 0 ? (
                  detailProductSearch ? (
                    <div className="p-12 text-center text-muted-foreground flex flex-col items-center justify-center space-y-2">
                      <Search className="h-8 w-8 opacity-30" />
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                        No products found matching "{detailProductSearch}"
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDetailProductSearch("")}
                        className="text-xs text-primary font-bold h-7"
                      >
                        Clear Product Search
                      </Button>
                    </div>
                  ) : (
                    <div className="p-16 text-center text-muted-foreground flex flex-col items-center justify-center space-y-3">
                      <Package className="h-10 w-10 opacity-30 animate-pulse" />
                      <p className="text-sm font-semibold">No materials logged for this site yet.</p>
                      <p className="text-xs opacity-70">Click "Log More Materials" above to add paint products.</p>
                    </div>
                  )
                ) : (
                  <div className="w-full overflow-x-auto no-scrollbar">
                    <table className="w-full min-w-max text-sm">
                      <thead>
                        <tr className="border-b bg-muted/50 transition-colors">
                          <th className="h-12 px-4 text-left font-medium text-muted-foreground select-none">
                            Product Name
                          </th>
                          {isAdmin && (
                            <th className="h-12 px-4 text-right font-medium text-muted-foreground select-none">
                              Price / Unit
                            </th>
                          )}
                          <th className="h-12 px-4 text-center font-medium text-muted-foreground select-none">
                            Pack Quantity
                          </th>
                          {isAdmin && (
                            <th className="h-12 px-4 text-right font-medium text-muted-foreground select-none">
                              Total Price
                            </th>
                          )}
                          <th className="h-12 px-4 text-left font-medium text-muted-foreground select-none">
                            Logged On
                          </th>
                          <th className="h-12 px-4 text-center font-medium text-muted-foreground select-none">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {groupedDetailItems.map((group) => {
                          const prod = group.product;
                          const unitPrice = group.unitPrice;
                          const totalPrice = group.totalPrice;
                          const hasMultiple = group.records.length > 1;
                          const isExpanded = Boolean(expandedMaterialIds[group.productId]);
                          const colCount = 4 + (isAdmin ? 2 : 0);
                          const latestEntry = group.records.reduce<ProjectMaterialLog | undefined>((latest, cur) => {
                            if (!latest) return cur;
                            const latestTs = new Date(latest.createdAt || latest.date || 0).getTime();
                            const curTs = new Date(cur.createdAt || cur.date || 0).getTime();
                            return curTs >= latestTs ? cur : latest;
                          }, group.records[0]);

                          return (
                            <Fragment key={group.productId}>
                              <tr className="border-b transition-colors hover:bg-muted/30">
                                <td className="p-4 align-middle font-bold text-slate-800 dark:text-slate-200">
                                  <div className="flex items-center flex-wrap gap-2">
                                    <span>{prod?.name || "Product"}</span>
                                    {prod?.size && (
                                      <span className="text-xs font-semibold text-muted-foreground font-mono">
                                        ({prod.size})
                                      </span>
                                    )}
                                    {hasMultiple && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedMaterialIds((prev) => ({
                                            ...prev,
                                            [group.productId]: !prev[group.productId],
                                          }))
                                        }
                                        className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                                        title="Click to inspect individual log entries"
                                      >
                                        <span>{group.records.length} logs</span>
                                        <ChevronDown className={`h-3 w-3 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                                      </button>
                                    )}
                                  </div>
                                </td>
                                {isAdmin && (
                                  <td className="p-4 align-middle text-right font-mono text-slate-700 dark:text-slate-300">
                                    {unitPrice > 0 ? `₹${unitPrice.toLocaleString("en-IN")}` : "—"}
                                  </td>
                                )}
                                <td className="p-4 align-middle text-center font-semibold">
                                  {Number(group.totalQuantity)} Pack{Number(group.totalQuantity) !== 1 ? "s" : ""}
                                </td>
                                {isAdmin && (
                                  <td className="p-4 align-middle text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                    {totalPrice > 0
                                      ? `₹${totalPrice.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                                      : "—"}
                                  </td>
                                )}
                                <td className="p-4 align-middle text-xs font-mono text-muted-foreground whitespace-nowrap">
                                  {formatLoggedDateTime(latestEntry?.createdAt || latestEntry?.date)}
                                </td>
                                <td className="p-4 align-middle text-center">
                                  <div className="inline-flex items-center justify-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (hasMultiple) {
                                          setExpandedMaterialIds((prev) => ({
                                            ...prev,
                                            [group.productId]: true,
                                          }));
                                        } else if (group.records[0]) {
                                          openEditLogModal(group.records[0]);
                                        }
                                      }}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-primary/10 transition-all"
                                      title={hasMultiple ? "Expand to edit individual entries" : "Edit Log"}
                                    >
                                      <Pencil className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteLogs(group.records, prod?.name || "Product")}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all"
                                      title={hasMultiple ? `Delete all ${group.records.length} logs` : "Delete Log"}
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                              {hasMultiple && isExpanded && (
                                <tr key={`${group.productId}-details`} className="border-b bg-muted/20">
                                  <td colSpan={colCount} className="px-6 py-2.5">
                                    <div className="space-y-1.5">
                                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                        Individual Log Entries ({group.records.length})
                                      </p>
                                      <div className="divide-y divide-border/60 rounded-lg border border-border/60 bg-background">
                                        {group.records.map((entry, idx) => {
                                          const entryQty = Number(entry.quantity || 0);
                                          const entryTotal = entryQty * unitPrice;
                                          return (
                                            <div key={entry.id} className="flex items-center justify-between gap-3 px-3 py-1.5 text-xs">
                                              <span className="text-muted-foreground font-mono">
                                                Entry #{idx + 1}
                                                {entry.createdAt || entry.date
                                                  ? ` • ${formatLoggedDateTime(entry.createdAt || entry.date)}`
                                                  : ""}
                                              </span>
                                              <div className="flex items-center gap-4">
                                                <span className="font-semibold">
                                                  {entryQty} Pack{entryQty !== 1 ? "s" : ""}
                                                </span>
                                                {isAdmin && (
                                                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                                    {entryTotal > 0
                                                      ? `₹${entryTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                                                      : "—"}
                                                  </span>
                                                )}
                                                <div className="inline-flex items-center gap-1">
                                                  <button
                                                    type="button"
                                                    onClick={() => openEditLogModal(entry)}
                                                    className="p-1 rounded text-slate-400 hover:text-primary hover:bg-primary/10 transition-all"
                                                    title="Edit this entry"
                                                  >
                                                    <Pencil className="h-3.5 w-3.5" />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    onClick={() => handleDeleteLogs([entry], prod?.name || "Product")}
                                                    className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all"
                                                    title="Delete this entry"
                                                  >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                  </button>
                                                </div>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                    <LoadMoreFooter
                      loadedCount={detailItems.length}
                      totalCount={totalDetailItemsCount}
                      hasNextPage={detailItemsQuery.hasNextPage}
                      isFetchingNextPage={detailItemsQuery.isFetchingNextPage}
                      onLoadMore={() => detailItemsQuery.fetchNextPage()}
                      itemLabel="items"
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Edit Material Log Entry Dialog */}
      <Dialog open={!!editingLog} onOpenChange={(open) => !open && setEditingLog(null)}>
        <DialogContent className="max-w-md overflow-visible">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Pencil className="h-4 w-4 text-primary" />
              Edit Material Log
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleUpdateLog} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Log Date *
              </label>
              <Input
                type="date"
                required
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 relative overflow-visible">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Product *
              </label>
              <SearchableSelect
                value={editProductName}
                displayValue={editProductDisplay}
                options={productOptions}
                placeholder="Select paint product..."
                onSearchChange={setEditProductDisplay}
                onSelect={(name, _label, variantId) => {
                  setEditProductName(name);
                  setEditProductDisplay(name);
                  if (variantId) {
                    setEditProductId(variantId);
                  } else {
                    const matched = allProducts.filter(
                      (p) => p.name?.toLowerCase().trim() === name.toLowerCase().trim()
                    );
                    setEditProductId(matched[0]?.id || "");
                  }
                }}
                onClear={() => {
                  setEditProductName("");
                  setEditProductDisplay("");
                  setEditProductId("");
                }}
                onEnter={(val) => allProductsQuery.forceServerSearch(val)}
                hasMoreBackend={allProductsQuery.hasNextPage}
                onLoadMore={allProductsQuery.fetchNextPage}
                isLoadingMore={allProductsQuery.isFetchingNextPage}
                isSearching={allProductsQuery.isServerSearching}
                totalCount={allProductsQuery.totalCount}
              />
            </div>

            {editVariations.length > 1 && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                  Pack Size *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {editVariations.map((v) => {
                    const active = editProductId === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setEditProductId(v.id)}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                          active
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background hover:bg-muted border-border"
                        }`}
                      >
                        {v.size || "1ltr"}
                        {isAdmin && v.price ? ` (₹${Number(v.price).toLocaleString("en-IN")})` : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Quantity (Packs) *
              </label>
              <Input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={editQuantity}
                onChange={(e) => setEditQuantity(e.target.value)}
                className="font-bold"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingLog(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                Save Changes
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
