import { useState, useMemo, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useMasterData } from "../hooks/use-master-data";
import { getResourceChannel } from "../lib/realtime";
import { useAuth } from "../context/AuthContext";
import { TYPOGRAPHY } from "@/config/typography";
import { apiRequest } from "../lib/api";
import type { Project, Customer, Product, Labour, LabourAttendance, LabourPayment, Contractor, ContractorWorkLog, ProjectAreaColor, Area, Color, LowMaterial, Interior } from "../types/master";
import LabourDashboard from "../components/masters/LabourDashboard";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "../components/ui/table";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { toast } from "../hooks/use-toast";
import { SearchableSelect } from "../components/ui/SearchableSelect";
import { LoadMoreFooter } from "../components/ui/LoadMoreFooter";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../components/ui/dialog";
import { MasterForm } from "../components/masters/MasterForm";
import {
  Loader2,
  Plus,
  Trash2,
  Download,
  Check,
  X,
  ArrowLeft,
  IndianRupee,
  Search,
  Calendar,
  FolderOpen,
  AlertTriangle,
  AlertCircle,
  Building,
  TrendingUp,
  Hammer,
  ClipboardCheck,
  PackageCheck,
  PackagePlus,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  LayoutGrid,
  List,
  SlidersHorizontal,
  ClipboardList,
  User,
  UserCheck,
  Ruler,
  Package,
  Paintbrush,
  MapPin,
  CheckCircle2,
  Edit,
  Pencil,
  Award,
} from "lucide-react";
import TasksPage from "./TasksPage";
import { parseRequestItems } from "../components/materials/MaterialRequestsPage";

// Format currency
function fmt(n: any) {
  return (Number(n) || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  });
}

// Format date helper: "dd MMM yyyy"
const formatDate = (dateStr: any) => {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
};

const getProductSizeInLitres = (sizeStr?: string): number => {
  if (!sizeStr) return 1;
  const normalized = sizeStr.toLowerCase().trim();
  if (normalized.endsWith("ml")) {
    const val = parseFloat(normalized);
    return isNaN(val) ? 1 : val / 1000;
  }
  if (normalized.endsWith("ltr")) {
    const val = parseFloat(normalized);
    return isNaN(val) ? 1 : val;
  }
  const val = parseFloat(normalized);
  return isNaN(val) ? 1 : val;
};

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-950/30 dark:text-yellow-400",
  ACTIVE: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400",
  GOODS_PENDING: "bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-950/30 dark:text-orange-400",
  GOODS_COMPLETE: "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/30 dark:text-indigo-400",
  TAILOR_PENDING: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950/30 dark:text-purple-400",
  TAILOR_COMPLETE: "bg-pink-100 text-pink-800 border-pink-200 dark:bg-pink-950/30 dark:text-pink-400",
  COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400",
  DEFAULTER: "bg-red-100 text-red-800 border-red-200 dark:bg-red-950/30 dark:text-red-400",
};

interface PaintProductRow {
  productId: string;
  area: number | string;
  unit: "sq.ft" | "rn.ft" | string;
  rate: number | string;
  litresUsed?: number | null;
  _search?: string;
}

const createEmptyProductRow = (): PaintProductRow => ({
  productId: "",
  area: "",
  unit: "sq.ft",
  rate: "",
  _search: "",
});

export default function ProjectsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const projectIdParam = searchParams.get("projectId") || searchParams.get("id");
  const [viewingProject, setViewingProject] = useState<Project | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");

  // Search & Filter listing state
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [startDateFilter, setStartDateFilter] = useState("");
  const [endDateFilter, setEndDateFilter] = useState("");

  const projectParams = useMemo(() => {
    const params: Record<string, any> = {};
    if (startDateFilter) params.startDate = startDateFilter;
    if (endDateFilter) params.endDate = endDateFilter;
    return params;
  }, [startDateFilter, endDateFilter]);

  // Load projects, customers, products, and users (for supervisors)
  const projectsData = useMasterData<Project>("projects", true, projectParams, true);
  const customersData = useMasterData<Customer>("customers", true);
  const productsData = useMasterData<Product>("products", true);
  const usersData = useMasterData<any>("users", true);
  const contractorsData = useMasterData<Contractor>("contractors", true);
  const interiorsData = useMasterData<Interior>("interiors", true);

  const projects = useMemo(() => {
    return Array.isArray(projectsData.data) ? projectsData.data : [];
  }, [projectsData.data]);

  const interiors = useMemo(() => {
    return Array.isArray(interiorsData.data) ? interiorsData.data : [];
  }, [interiorsData.data]);

  const customers = useMemo(() => {
    return Array.isArray(customersData.data) ? customersData.data : [];
  }, [customersData.data]);

  const products = useMemo(() => {
    return Array.isArray(productsData.data) ? productsData.data : [];
  }, [productsData.data]);

  const supervisors = useMemo(() => {
    return Array.isArray(usersData.data) ? usersData.data.filter((u: any) => u.role === "SUPERVISOR") : [];
  }, [usersData.data]);

  const contractors = useMemo(() => {
    return Array.isArray(contractorsData.data) ? contractorsData.data : [];
  }, [contractorsData.data]);

  // Project detail fetcher for single project detail tabs
  const [fullProject, setFullProject] = useState<any | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const fetchFullProjectDetails = async (id: string) => {
    setLoadingDetails(true);
    try {
      const res = await apiRequest.execute<any>(`/projects/${id}`);
      setFullProject(res);
    } catch (err: any) {
      toast({
        title: "Error fetching project details",
        description: err.message || "Something went wrong.",
        variant: "destructive",
      });
    } finally {
      setLoadingDetails(false);
    }
  };

  useEffect(() => {
    if (viewingProject) {
      fetchFullProjectDetails(viewingProject.id);
    } else {
      setFullProject(null);
    }
  }, [viewingProject]);

  useEffect(() => {
    if (projectIdParam && projects.length > 0) {
      const match = projects.find((p) => p.id === projectIdParam);
      if (match) {
        setViewingProject(match);
      }
    }
  }, [projectIdParam, projects]);

  // Real-time synchronization of project payments and ledger records
  useEffect(() => {
    // 1. Project Payments Real-time listener
    const paymentsChannel = getResourceChannel("project-payments");
    paymentsChannel.on("broadcast", { event: "sync" }, ({ payload }: any) => {
      if (payload?.resource === "project-payments" && payload.data) {
        const payment = payload.data;
        const pId = payment.projectId;
        const isIncoming = payment.type !== "OUTGOING";
        const amt = Number(payment.amount || 0);

        // Update list/card query cache of projects
        queryClient.setQueriesData<any>({ queryKey: ["projects_infinite"] }, (old: any) => {
          if (!old) return old;
          return {
            ...old,
            pages: old.pages.map((page: any) => ({
              ...page,
              records: (page.records || []).map((p: any) => {
                if (p.id !== pId) return p;
                const prevPaid = Number(p.paid || 0);
                let newPaid = prevPaid;
                if (payload.action === "CREATE") {
                  newPaid = prevPaid + (isIncoming ? amt : -amt);
                } else if (payload.action === "DELETE") {
                  newPaid = Math.max(0, prevPaid - (isIncoming ? amt : -amt));
                }
                return { ...p, paid: newPaid };
              })
            }))
          };
        });

        // Update detailed view state if it's the current viewing project
        setFullProject((prev: any) => {
          if (!prev || prev.id !== pId) return prev;
          const currentPayments = prev.projectPayments || [];
          
          if (payload.action === "CREATE") {
            if (currentPayments.some((p: any) => p.id === payment.id)) return prev;
            return {
              ...prev,
              paid: Number(prev.paid || 0) + (isIncoming ? amt : -amt),
              projectPayments: [payment, ...currentPayments]
            };
          } else if (payload.action === "DELETE") {
            return {
              ...prev,
              paid: Math.max(0, Number(prev.paid || 0) - (isIncoming ? amt : -amt)),
              projectPayments: currentPayments.filter((p: any) => p.id !== payment.id)
            };
          }
          return prev;
        });
      }
    });

    // 2. Contractor Work Logs listener
    const contractorLogsChannel = getResourceChannel("contractor-work-logs");
    contractorLogsChannel.on("broadcast", { event: "sync" }, ({ payload }: any) => {
      if (payload?.resource === "contractor-work-logs" && payload.data) {
        const log = payload.data;
        const pId = log.projectId;

        setFullProject((prev: any) => {
          if (!prev || prev.id !== pId) return prev;
          const currentLogs = prev.contractorWorkLogs || [];

          if (payload.action === "CREATE") {
            if (currentLogs.some((l: any) => l.id === log.id)) return prev;
            const contractorInfo = contractors.find((c) => c.id === log.contractorId);
            const populatedLog = {
              ...log,
              contractor: contractorInfo ? { name: contractorInfo.name } : null
            };
            return {
              ...prev,
              contractorWorkLogs: [populatedLog, ...currentLogs]
            };
          } else if (payload.action === "DELETE") {
            return {
              ...prev,
              contractorWorkLogs: currentLogs.filter((l: any) => l.id !== log.id)
            };
          }
          return prev;
        });
      }
    });

    // 3. Labour Attendance listener
    const attendanceChannel = getResourceChannel("labour-attendance");
    attendanceChannel.on("broadcast", { event: "sync" }, ({ payload }: any) => {
      if (payload?.resource === "labour-attendance" && payload.data) {
        const att = payload.data;
        const pId = att.projectId;

        setFullProject((prev: any) => {
          if (!prev || prev.id !== pId) return prev;
          const currentAttendance = prev.attendance || [];

          if (payload.action === "CREATE") {
            if (currentAttendance.some((a: any) => a.id === att.id)) return prev;
            return {
              ...prev,
              attendance: [att, ...currentAttendance]
            };
          } else if (payload.action === "DELETE") {
            return {
              ...prev,
              attendance: currentAttendance.filter((a: any) => a.id !== att.id)
            };
          }
          return prev;
        });
      }
    });

    // 4. Material Logs listener
    const materialLogsChannel = getResourceChannel("project-material-logs");
    materialLogsChannel.on("broadcast", { event: "sync" }, ({ payload }: any) => {
      if (payload?.resource === "project-material-logs" && payload.data) {
        const mat = payload.data;
        const pId = mat.projectId;

        setFullProject((prev: any) => {
          if (!prev || prev.id !== pId) return prev;
          const currentMaterials = prev.materialLogs || [];

          if (payload.action === "CREATE") {
            if (currentMaterials.some((m: any) => m.id === mat.id)) return prev;
            return {
              ...prev,
              materialLogs: mat.productId ? [mat, ...currentMaterials] : currentMaterials
            };
          } else if (payload.action === "DELETE") {
            return {
              ...prev,
              materialLogs: currentMaterials.filter((m: any) => m.id !== mat.id)
            };
          }
          return prev;
        });
      }
    });

    // 5. Projects list/details general channel listener
    const projectsChannel = getResourceChannel("projects");
    projectsChannel.on("broadcast", { event: "sync" }, ({ payload }: any) => {
      if (payload?.resource === "projects" && payload.data) {
        const proj = payload.data;
        if (payload.action === "UPDATE") {
          setFullProject((prev: any) => {
            if (!prev || prev.id !== proj.id) return prev;
            return {
              ...prev,
              ...proj
            };
          });
        } else if (payload.action === "DELETE") {
          setFullProject((prev: any) => {
            if (prev && prev.id === proj.id) {
              setViewingProject(null);
              setSearchParams({});
              return null;
            }
            return prev;
          });
        }
      }
    });

    // Subscribe to all channels
    paymentsChannel.subscribe();
    contractorLogsChannel.subscribe();
    attendanceChannel.subscribe();
    materialLogsChannel.subscribe();
    projectsChannel.subscribe();

    return () => {
      // Clean up subscriptions
    };
  }, [queryClient, contractors]);

  // List filtering logic

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      const matchesSearch =
        !searchQuery ||
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.customer?.name?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = !statusFilter || p.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [projects, searchQuery, statusFilter]);

  // Delete project handler
  const handleDeleteProject = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this project?")) {
      projectsData.remove(id);
      toast({
        title: "Project Deleted",
        description: "The project has been successfully deleted.",
      });
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Bar */}
      {!isCreating && !viewingProject && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
          <div>
            <h1 className={`${TYPOGRAPHY.pageTitle} flex items-center gap-2`}>
              <FolderOpen className="h-7 w-7 text-primary" />
              Paints Projects
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={showFilters ? "default" : "outline"}
              onClick={() => setShowFilters(!showFilters)}
              className="font-medium flex items-center gap-1.5 shadow-sm"
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
              {(searchQuery || statusFilter || startDateFilter || endDateFilter) ? (
                <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-primary text-primary-foreground rounded-full font-medium">
                  !
                </span>
              ) : null}
            </Button>

            <Button onClick={() => setIsCreating(true)} className="font-medium flex items-center gap-1.5 shadow-sm">
              <Plus className="h-4.5 w-4.5" />
              Add Project
            </Button>
          </div>
        </div>
      )}

      {/* List View */}
      {!isCreating && !viewingProject && (
        <Card className="border border-slate-200/80 dark:border-zinc-800/80 shadow-md">
          {showFilters && (
            <CardHeader className="p-5 pb-3 border-b border-border/60">
              <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative w-full md:w-80">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Search by project or customer..."
                    className="pl-9"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                  <div className="flex items-center gap-1.5 w-full sm:w-auto">
                    <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">From:</span>
                    <Input
                      type="date"
                      value={startDateFilter}
                      onChange={(e) => setStartDateFilter(e.target.value)}
                      className="h-10 w-full sm:w-36 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 w-full sm:w-auto">
                    <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">To:</span>
                    <Input
                      type="date"
                      value={endDateFilter}
                      onChange={(e) => setEndDateFilter(e.target.value)}
                      className="h-10 w-full sm:w-36 text-xs"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="flex h-10 w-full md:w-44 rounded-lg border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="">All Statuses</option>
                    <option value="PENDING">Pending</option>
                    <option value="ACTIVE">Active</option>
                    <option value="GOODS_PENDING">Goods Pending</option>
                    <option value="GOODS_COMPLETE">Goods Complete</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="DEFAULTER">Defaulter</option>
                  </select>
                </div>
              </div>
            </CardHeader>
          )}

          <div className="px-5 pt-3 flex justify-end">
            <div className="flex items-center border border-border/80 rounded-lg p-0.5 bg-muted/40">
              <Button
                type="button"
                variant={viewMode === "cards" ? "default" : "ghost"}
                size="sm"
                className="h-7 px-2 text-xs font-bold"
                onClick={() => setViewMode("cards")}
                title="Grid Cards View"
              >
                <LayoutGrid className="h-3.5 w-3.5 mr-1" /> Cards
              </Button>
              <Button
                type="button"
                variant={viewMode === "table" ? "default" : "ghost"}
                size="sm"
                className="h-7 px-2 text-xs font-bold"
                onClick={() => setViewMode("table")}
                title="Table List View"
              >
                <List className="h-3.5 w-3.5 mr-1" /> Table
              </Button>
            </div>
          </div>
            <CardContent className="p-4 pt-2">
              {projectsData.isLoading ? (
                <div className="flex flex-col items-center justify-center py-20">
                  <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
                  <span className="text-sm font-semibold text-muted-foreground">Loading projects...</span>
                </div>
              ) : filteredProjects.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground space-y-2">
                  <FolderOpen className="h-12 w-12 mx-auto text-slate-300" />
                  <h3 className="font-bold text-slate-700 dark:text-slate-300">No Projects Found</h3>
                  <p className="text-sm max-w-sm mx-auto">Create a new painting contract to start managing material selection and attendance ledger.</p>
                </div>
              ) : (
                <>
                  {viewMode === "cards" ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {filteredProjects.map((project) => {
                    const finalTotal = Number(project.agreedPrice ?? project.totalAmount ?? 0);
                    const originalTotal = Number(project.totalAmount ?? 0);
                    const hasDiscount = Boolean(
                      (project.discount && Number(project.discount) > 0) ||
                      (project.agreedPrice != null && originalTotal > 0 && Number(project.agreedPrice) < originalTotal)
                    );
                    const paid = Number(project.paid || 0);
                    const due = Math.max(0, finalTotal - paid);

                    return (
                      <Card
                        key={project.id}
                        onClick={() => setViewingProject(project)}
                        className="group relative overflow-hidden cursor-pointer border border-border/80 bg-card hover:bg-slate-50/60 dark:hover:bg-zinc-900/60 hover:border-primary/50 hover:shadow-md transition-all duration-200 flex flex-col justify-between rounded-xl"
                      >
                        <CardContent className="p-4 space-y-3 flex flex-col justify-between h-full">
                          {/* Title & Status */}
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="font-bold text-sm text-foreground group-hover:text-primary transition-colors line-clamp-1 flex-1" title={project.name}>
                                {project.name}
                              </h4>
                              <Badge
                                variant="outline"
                                className={`${STATUS_STYLES[project.status] || "bg-muted text-muted-foreground"} text-[9px] uppercase font-bold px-1.5 py-0.5 rounded-md border shrink-0`}
                              >
                                {project.status}
                              </Badge>
                            </div>

                            {/* Customer & Date */}
                            <div className="flex items-center justify-between text-xs text-muted-foreground gap-2 pt-0.5">
                              <span className="truncate text-[11px] font-medium flex items-center" title={project.customer?.name}>
                                <User className="h-3 w-3 mr-1 text-slate-400" />
                                {project.customer?.name || "No Customer"}
                              </span>
                              <span className="text-[11px] font-mono shrink-0 flex items-center">
                                <Calendar className="h-3 w-3 mr-1 text-slate-400" />
                                {formatDate(project.projectDate)}
                              </span>
                            </div>

                            {/* Supervisor Status */}
                            <div className="flex items-center justify-between text-xs text-muted-foreground gap-2 pt-1 border-t border-slate-100 dark:border-zinc-900/40">
                              <span className="truncate text-[11px] font-medium flex items-center">
                                <UserCheck className="h-3 w-3 mr-1 text-slate-400" />
                                Supervisor: &nbsp;
                                {project.supervisor?.username ? (
                                  <span className="text-primary font-bold">{project.supervisor.username}</span>
                                ) : (
                                  <span className="text-red-500 font-semibold bg-red-50 dark:bg-red-950/20 px-1.5 py-0.5 rounded border border-red-200 dark:border-red-900/50">No Supervisor</span>
                                )}
                              </span>
                            </div>

                            {/* Interior Designer */}
                            {project.interior?.name && (
                              <div className="flex items-center justify-between text-xs text-muted-foreground gap-2 pt-1 border-t border-slate-100 dark:border-zinc-900/40">
                                <span className="truncate text-[11px] font-medium flex items-center">
                                  <Award className="h-3 w-3 mr-1 text-primary" />
                                  Designer: &nbsp;
                                  <span className="text-primary font-bold">{project.interior.name}</span>
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Vertical Financial Pills with Simple Light Colors */}
                          {isAdmin && (
                          <div className="flex flex-col gap-1.5 text-xs">
                            <div className="flex items-center justify-between p-1.5 px-3 rounded-lg bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-800/40 min-w-0">
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300 uppercase tracking-tight">Total</span>
                                {hasDiscount && (
                                  <span className="text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/80 px-1 py-0.5 rounded leading-none">
                                    Discounted
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-col items-end text-right min-w-0">
                                {hasDiscount && (
                                  <span className="text-[10px] line-through text-slate-400 font-medium leading-none mb-0.5">
                                    ₹{fmt(originalTotal)}
                                  </span>
                                )}
                                <span className="text-xs font-bold text-blue-900 dark:text-blue-200 leading-tight">
                                  ₹{fmt(finalTotal)}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center justify-between p-1.5 px-3 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/40 min-w-0">
                              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-tight shrink-0">Received</span>
                              <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                                ₹{fmt(paid)}
                              </span>
                            </div>
                            <div className={`flex items-center justify-between p-1.5 px-3 rounded-lg border min-w-0 ${
                              due > 0
                                ? "bg-rose-50/80 dark:bg-rose-950/40 border-rose-200/60 dark:border-rose-800/40"
                                : "bg-slate-50 dark:bg-zinc-900 border-slate-200/60 dark:border-zinc-800/40"
                            }`}>
                              <span className={`text-[10px] font-bold uppercase tracking-tight shrink-0 ${due > 0 ? "text-rose-700 dark:text-rose-300" : "text-slate-500"}`}>Due</span>
                              <span className={`text-xs font-bold ${due > 0 ? "text-rose-900 dark:text-rose-200" : "text-slate-700 dark:text-slate-300"}`}>
                                ₹{fmt(due)}
                              </span>
                            </div>
                          </div>
                          )}

                          {/* Actions */}
                          <div className="flex items-center justify-between pt-1 border-t border-border/40">
                            <span className="text-[11px] font-bold text-primary group-hover:underline">
                              View Project →
                            </span>

                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                onClick={() => handleDeleteProject(project.id)}
                                title="Delete Project"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Project Name</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Deadline Date</TableHead>
                        <TableHead>Supervisor</TableHead>
                        <TableHead>Interior Designer</TableHead>
                        {isAdmin && <TableHead>Total Charges</TableHead>}
                        {isAdmin && <TableHead>Agreed Price</TableHead>}
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredProjects.map((project) => (
                        <TableRow
                          key={project.id}
                          className="hover:bg-slate-50/50 dark:hover:bg-zinc-900/40 cursor-pointer"
                        >
                          <TableCell
                            className="font-semibold text-slate-900 dark:text-slate-100"
                            onClick={() => setViewingProject(project)}
                          >
                            {project.name}
                          </TableCell>
                          <TableCell onClick={() => setViewingProject(project)}>
                            {project.customer?.name || "—"}
                          </TableCell>
                          <TableCell onClick={() => setViewingProject(project)}>
                            {formatDate(project.projectDate)}
                          </TableCell>
                          <TableCell onClick={() => setViewingProject(project)}>
                            {project.supervisor?.username ? (
                              <span className="font-semibold text-indigo-600 dark:text-indigo-400">{project.supervisor.username}</span>
                            ) : (
                              <span className="text-xs font-semibold px-2 py-0.5 bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 rounded-full border border-red-100">No Supervisor</span>
                            )}
                          </TableCell>
                          <TableCell onClick={() => setViewingProject(project)}>
                            {project.interior?.name ? (
                              <span className="font-semibold text-primary flex items-center gap-1 text-xs">
                                <Award className="h-3.5 w-3.5" />
                                {project.interior.name}
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          {isAdmin && (
                            <TableCell onClick={() => setViewingProject(project)}>
                              ₹{fmt(project.totalAmount)}
                            </TableCell>
                          )}
                          {isAdmin && (
                            <TableCell onClick={() => setViewingProject(project)}>
                              ₹{fmt(project.agreedPrice || project.totalAmount)}
                            </TableCell>
                          )}
                          <TableCell onClick={() => setViewingProject(project)}>
                            <Badge
                              variant="outline"
                              className={`${STATUS_STYLES[project.status]} border font-semibold px-2 py-0.5 rounded-full`}
                            >
                              {project.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                                onClick={() => handleDeleteProject(project.id)}
                                title="Delete Project"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
                  <div className="mt-4 rounded-xl border border-border overflow-hidden">
                    <LoadMoreFooter
                      loadedCount={projects.length}
                      totalCount={projectsData.totalCount}
                      hasNextPage={projectsData.hasNextPage}
                      isFetchingNextPage={projectsData.isFetchingNextPage}
                      onLoadMore={() => projectsData.fetchNextPage()}
                      itemLabel="projects"
                    />
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        )}

        {/* Add Project Form View */}
        {isCreating && (
          <CreateProjectForm
            customers={customers}
            products={products}
            productsFetchNextPage={productsData.fetchNextPage}
            productsHasNextPage={productsData.hasNextPage}
            productsIsFetchingNextPage={productsData.isFetchingNextPage}
            productsIsSearching={productsData.isServerSearching}
            productsTotalCount={productsData.totalCount}
            customersFetchNextPage={customersData.fetchNextPage}
            customersHasNextPage={customersData.hasNextPage}
            customersIsFetchingNextPage={customersData.isFetchingNextPage}
            customersIsSearching={customersData.isServerSearching}
            customersTotalCount={customersData.totalCount}
            interiorsFetchNextPage={interiorsData.fetchNextPage}
            interiorsHasNextPage={interiorsData.hasNextPage}
            interiorsIsFetchingNextPage={interiorsData.isFetchingNextPage}
            interiorsIsSearching={interiorsData.isServerSearching}
            interiorsTotalCount={interiorsData.totalCount}
            supervisors={supervisors}
            interiors={interiors}
            onCancel={() => setIsCreating(false)}
            onCreateCustomer={customersData.createAsync}
            onSave={async (projectPayload) => {
              try {
                await projectsData.createAsync(projectPayload);
                setIsCreating(false);
                toast({
                  title: "Project Added",
                  description: "New paint project has been successfully created.",
                });
              } catch (err: any) {
                toast({
                  title: "Failed to Add Project",
                  description: err.message || "An error occurred.",
                  variant: "destructive",
                });
              }
            }}
            onSearchCustomers={(query) => customersData.forceServerSearch(query)}
            onSearchProducts={(query) => productsData.forceServerSearch(query)}
            onSearchInteriors={(query) => interiorsData.forceServerSearch(query)}
          />
        )}

        {/* View / Edit Project Detail Tabs Panel */}
        {viewingProject && (
          <ProjectDetailView
            project={viewingProject}
            fullProject={fullProject}
            loadingDetails={loadingDetails}
            products={products}
            productsFetchNextPage={productsData.fetchNextPage}
            productsHasNextPage={productsData.hasNextPage}
            productsIsFetchingNextPage={productsData.isFetchingNextPage}
            productsIsSearching={productsData.isServerSearching}
            productsTotalCount={productsData.totalCount}
            customers={customers}
            customersFetchNextPage={customersData.fetchNextPage}
            customersHasNextPage={customersData.hasNextPage}
            customersIsFetchingNextPage={customersData.isFetchingNextPage}
            customersIsSearching={customersData.isServerSearching}
            customersTotalCount={customersData.totalCount}
            supervisors={supervisors}
            interiors={interiors}
            interiorsFetchNextPage={interiorsData.fetchNextPage}
            interiorsHasNextPage={interiorsData.hasNextPage}
            interiorsIsFetchingNextPage={interiorsData.isFetchingNextPage}
            interiorsIsSearching={interiorsData.isServerSearching}
            interiorsTotalCount={interiorsData.totalCount}
            setFullProject={setFullProject}
            updateAllCaches={projectsData.updateAllCaches}
            onCreateCustomer={customersData.createAsync}
            onBack={() => {
              setViewingProject(null);
              setSearchParams({}); // Clear query parameters
              projectsData.forceServerSearch(""); // Refresh cache list
            }}
            onRefresh={() => {
              fetchFullProjectDetails(viewingProject.id);
              queryClient.invalidateQueries({ queryKey: ["projects_infinite"] });
            }}
            onSearchCustomers={(query) => customersData.forceServerSearch(query)}
            onSearchProducts={(query) => productsData.forceServerSearch(query)}
            onSearchInteriors={(query) => interiorsData.forceServerSearch(query)}
          />
        )}
      </div>
    );
  }

/* ──────────────────────────────────────────────────────── */
/* ── CREATE PROJECT FORM COMPONENT ─────────────────────── */
/* ──────────────────────────────────────────────────────── */
interface CreateProjectFormProps {
  customers: Customer[];
  products: Product[];
  productsFetchNextPage?: () => void;
  productsHasNextPage?: boolean;
  productsIsFetchingNextPage?: boolean;
  productsIsSearching?: boolean;
  productsTotalCount?: number;
  customersFetchNextPage?: () => void;
  customersHasNextPage?: boolean;
  customersIsFetchingNextPage?: boolean;
  customersIsSearching?: boolean;
  customersTotalCount?: number;
  interiorsFetchNextPage?: () => void;
  interiorsHasNextPage?: boolean;
  interiorsIsFetchingNextPage?: boolean;
  interiorsIsSearching?: boolean;
  interiorsTotalCount?: number;
  supervisors: any[];
  interiors: Interior[];
  onCancel: () => void;
  onCreateCustomer: (data: Partial<Customer>) => Promise<any>;
  onSave: (payload: any) => Promise<void>;
  onSearchCustomers?: (query: string) => void;
  onSearchProducts?: (query: string) => void;
  onSearchInteriors?: (query: string) => void;
}

function CreateProjectForm({
  customers,
  products,
  productsFetchNextPage,
  productsHasNextPage,
  productsIsFetchingNextPage,
  productsIsSearching,
  productsTotalCount,
  customersFetchNextPage,
  customersHasNextPage,
  customersIsFetchingNextPage,
  customersIsSearching,
  customersTotalCount,
  interiorsFetchNextPage,
  interiorsHasNextPage,
  interiorsIsFetchingNextPage,
  interiorsIsSearching,
  interiorsTotalCount,
  supervisors,
  interiors,
  onCancel,
  onCreateCustomer,
  onSave,
  onSearchCustomers,
  onSearchProducts,
  onSearchInteriors,
}: CreateProjectFormProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  // Form fields
  const [name, setName] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [customerDisplay, setCustomerDisplay] = useState("");
  const [supervisorId, setSupervisorId] = useState("");
  const [supervisorDisplay, setSupervisorDisplay] = useState("");
  const [interiorId, setInteriorId] = useState("");
  const [interiorDisplay, setInteriorDisplay] = useState("");
  const [projectDate, setProjectDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [status, setStatus] = useState<any>("PENDING");
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);

  // Selected products rows
  const [rows, setRows] = useState<PaintProductRow[]>([
    createEmptyProductRow(),
  ]);

  // Tax and Discount
  const [taxRate, setTaxRate] = useState<number | "">("");
  const [discount, setDiscount] = useState<number | "">("");
  const [discountType, setDiscountType] = useState<"amount" | "percent">("amount");
  const [showAdvancedPricing, setShowAdvancedPricing] = useState(false);

  const [agreedPrice, setAgreedPrice] = useState<number | "">("");
  const [saving, setSaving] = useState(false);

  const productOptionsMap = useMemo(() => {
    const map = new Map<string, Product[]>();
    products.forEach((p) => {
      const k = (p.name || "").toLowerCase().trim();
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(p);
    });
    return map;
  }, [products]);

  const subtotal = useMemo(() => {
    return rows.reduce((sum, row) => sum + (Number(row.rate || 0) * Number(row.area || 0) || 0), 0);
  }, [rows]);

  const taxAmount = useMemo(() => (subtotal * Number(taxRate || 0)) / 100, [subtotal, taxRate]);

  const discountAmount = useMemo(() => {
    if (discountType === "percent") return (subtotal * Number(discount || 0)) / 100;
    return Number(discount || 0);
  }, [subtotal, discount, discountType]);

  const computedAgreedPrice = useMemo(() => {
    return Math.max(0, subtotal + taxAmount - discountAmount);
  }, [subtotal, taxAmount, discountAmount]);

  const finalPrice = agreedPrice !== "" ? Number(agreedPrice) : computedAgreedPrice;

  const handleAddRow = () => {
    setRows((prev) => [...prev, createEmptyProductRow()]);
  };

  const handleRemoveRow = (index: number) => {
    if (rows.length === 1) {
      setRows([createEmptyProductRow()]);
    } else {
      setRows((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const handleRowChange = (index: number, key: keyof PaintProductRow, value: any) => {
    setRows((prev) => {
      const updated = [...prev];
      const row = { ...updated[index], [key]: value };

      if (key === "productId" || key === "unit") {
        const prod = products.find((p) => p.id === row.productId);
        if (prod) {
          const packSizeL = getProductSizeInLitres(prod.size);
          const perLitrePrice = packSizeL > 0 ? Number(prod.price) / packSizeL : Number(prod.price);
          const coverage = row.unit === "sq.ft" ? Number(prod.coverageSqFt) : Number(prod.coverageRnFt);
          row.rate = coverage && coverage > 0 ? parseFloat((perLitrePrice / coverage).toFixed(2)) : 0;
        } else {
          row.rate = 0;
        }
      }

      updated[index] = row;
      return updated;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      alert("Please fill in the project name.");
      return;
    }
    if (!customerId) {
      alert("Please select a customer.");
      return;
    }

    const filteredRows = rows.filter((r) => r.productId && Number(r.area) > 0);

    // Merge duplicate materials if user selected the same product multiple times
    const mergedMap = new Map<string, PaintProductRow>();
    for (const r of filteredRows) {
      const key = `${r.productId}_${r.unit}`;
      if (mergedMap.has(key)) {
        const existing = mergedMap.get(key)!;
        existing.area = Number((Number(existing.area || 0) + Number(r.area || 0)).toFixed(2));
      } else {
        mergedMap.set(key, { ...r, area: Number(r.area) });
      }
    }
    const finalMergedRows = Array.from(mergedMap.values());

    setSaving(true);
    try {
      const cust = customers.find((c) => c.id === customerId);
      const chosenInterior = interiors.find((i) => i.id === interiorId);
      const payload = {
        name,
        customerId,
        supervisorId: supervisorId || null,
        interiorId: interiorId || null,
        _customerName: cust?.name,
        _supervisorName: supervisors.find((s) => s.id === supervisorId)?.username || null,
        _interiorName: chosenInterior?.name || null,
        projectDate: projectDate ? new Date(projectDate).toISOString() : null,
        status,
        totalAmount: subtotal,
        tax: Number(taxRate || 0),
        discount: Number(discount || 0),
        discountType,
        agreedPrice: finalPrice,
        projectProducts: finalMergedRows.map((r) => ({
          productId: r.productId,
          area: r.area,
          unit: r.unit,
          rate: r.rate,
        })),
      };
      await onSave(payload);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" onClick={onCancel} className="h-9 w-9 p-0 rounded-full border">
          <ArrowLeft className="h-4.5 w-4.5" />
        </Button>
        <div>
          <h2 className={TYPOGRAPHY.sectionHeading}>New Painting Project</h2>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
          {/* LEFT COLUMN — main flow */}
          <div className="space-y-6 min-w-0">
            {/* Step 1: Project details */}
            <section className="bg-white dark:bg-zinc-950 rounded-xl border border-slate-200/80 dark:border-zinc-800/80">
              <div className="px-5 py-3 border-b border-slate-100 dark:border-zinc-900">
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Project Details</h3>
              </div>
              <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1 md:col-span-2">
                  <label className="text-xs font-medium text-muted-foreground block">
                    Project / Site Name <span className="text-red-500 font-bold ml-0.5">*</span>
                  </label>
                  <div className="relative">
                    <Building className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      placeholder="e.g. Sahani Apartment Penthouse"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-muted-foreground block">Customer <span className="text-red-500 font-bold ml-0.5">*</span></label>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-5 w-5 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800"
                      onClick={() => setIsCustomerModalOpen(true)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <SearchableSelect
                    value={customerId}
                    displayValue={customerDisplay}
                    options={customers.map((c) => ({ id: c.id, label: c.name }))}
                    placeholder="Select customer"
                    createResource="customers"
                    onSearchChange={setCustomerDisplay}
                    onSelect={(id, label) => { setCustomerId(id); setCustomerDisplay(label); }}
                    onClear={() => { setCustomerId(""); setCustomerDisplay(""); }}
                    onEnter={(val) => onSearchCustomers?.(val)}
                    hasMoreBackend={customersHasNextPage}
                    onLoadMore={customersFetchNextPage}
                    isLoadingMore={customersIsFetchingNextPage}
                    isSearching={customersIsSearching}
                    totalCount={customersTotalCount}
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground block flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-primary" /> Interior Designer
                  </label>
                  <SearchableSelect
                    value={interiorId}
                    displayValue={interiorDisplay}
                    options={interiors.map((i) => ({ id: i.id, label: i.name }))}
                    placeholder="Select interior designer (optional)"
                    createResource="interiors"
                    onSearchChange={setInteriorDisplay}
                    onSelect={(id, label) => { setInteriorId(id); setInteriorDisplay(label); }}
                    onClear={() => { setInteriorId(""); setInteriorDisplay(""); }}
                    onEnter={(val) => onSearchInteriors?.(val)}
                    hasMoreBackend={interiorsHasNextPage}
                    onLoadMore={interiorsFetchNextPage}
                    isLoadingMore={interiorsIsFetchingNextPage}
                    isSearching={interiorsIsSearching}
                    totalCount={interiorsTotalCount}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground block">Supervisor</label>
                  <SearchableSelect
                    value={supervisorId}
                    displayValue={supervisorDisplay}
                    options={supervisors.map((s) => ({ id: s.id, label: s.username }))}
                    placeholder="Select supervisor"
                    createResource="users"
                    createLabel="Supervisor"
                    createInitialData={{ role: "SUPERVISOR" }}
                    onSearchChange={setSupervisorDisplay}
                    onSelect={(id, label) => { setSupervisorId(id); setSupervisorDisplay(label); }}
                    onClear={() => { setSupervisorId(""); setSupervisorDisplay(""); }}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground block">Deadline Date</label>
                  <Input
                    type="date"
                    value={projectDate}
                    onChange={(e) => setProjectDate(e.target.value)}
                  />
                </div>
              </div>
            </section>

            {/* Step 2: Products */}
            <section className="bg-white dark:bg-zinc-950 rounded-xl border border-slate-200/80 dark:border-zinc-800/80">
              <div className="px-5 py-3 border-b border-slate-100 dark:border-zinc-900 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Products</h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddRow}
                  className="font-medium flex items-center gap-1 text-xs h-8"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add product
                </Button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-zinc-900">
                {rows.map((row, idx) => (
                  <div key={idx} className="p-4 space-y-3">
                    <div className="flex items-start gap-2">
                      <div className="flex-1 space-y-1">
                        <SearchableSelect
                          value={row.productId}
                          displayValue={row._search !== undefined ? row._search : (products.find((p) => p.id === row.productId)?.name || "")}
                          options={(() => {
                            const list: { id: string; label: string; variants: { id: string; label: string; sublabel?: string }[] }[] = [];
                            for (const [, prods] of productOptionsMap.entries()) {
                              const count = prods.length;
                              const label = count > 1 ? `${prods[0].name} (${count} sizes)` : prods[0].name;
                              list.push({
                                id: prods[0].id,
                                label,
                                variants: prods.map((p) => ({
                                  id: p.id,
                                  label: p.size || "Standard",
                                  sublabel: p.price ? `₹${Number(p.price).toLocaleString("en-IN")}/pack` : undefined,
                                })),
                              });
                            }
                            return list;
                          })()}
                          placeholder="Choose product"
                          createResource="products"
                          onCreated={(prod) => {
                            const packSizeL = getProductSizeInLitres(prod.size);
                            const perLitrePrice = packSizeL > 0 ? Number(prod.price) / packSizeL : Number(prod.price);
                            const coverage = row.unit === "sq.ft" ? Number(prod.coverageSqFt) : Number(prod.coverageRnFt);
                            const computedRate = coverage && coverage > 0 ? parseFloat((perLitrePrice / coverage).toFixed(2)) : 0;
                            setRows((prev) =>
                              prev.map((r, i) =>
                                i === idx
                                  ? { ...r, productId: prod.id, _search: prod.name, rate: computedRate }
                                  : r
                              )
                            );
                          }}
                          onSearchChange={(query) => handleRowChange(idx, "_search", query)}
                          onSelect={(id, label) => {
                            const cleanName = label.replace(/\s*\(.*?sizes?\)$/, "").trim();
                            const variations = productOptionsMap.get(cleanName.toLowerCase()) || [];
                            const chosen = variations.length === 1 ? variations[0] : (products.find((p) => p.id === id) || variations[0]);
                            const chosenId = chosen ? chosen.id : id;

                            const otherIdx = rows.findIndex((r, i) => i !== idx && r.productId === chosenId && r.unit === row.unit);
                            if (otherIdx !== -1) {
                              const currArea = Number(row.area || 0);
                              const otherArea = Number(rows[otherIdx].area || 0);
                              const mergedArea = Number((currArea + otherArea).toFixed(2));
                              toast({
                                title: "Material Merged",
                                description: `"${label}" is already added. Merged into existing row (${otherArea > 0 ? `${otherArea} + ${currArea} = ${mergedArea} ${row.unit}` : `${currArea} ${row.unit}`}).`,
                              });
                              const copy = [...rows];
                              copy[otherIdx] = {
                                ...copy[otherIdx],
                                area: mergedArea,
                              };
                              if (copy.length > 1) {
                                copy.splice(idx, 1);
                              } else {
                                copy[idx] = createEmptyProductRow();
                              }
                              setRows(copy);
                              return;
                            }
                            handleRowChange(idx, "productId", chosenId);
                            handleRowChange(idx, "_search", chosen ? chosen.name : cleanName);
                          }}
                          onClear={() => {
                            handleRowChange(idx, "productId", "");
                            handleRowChange(idx, "_search", "");
                          }}
                          onEnter={(val) => onSearchProducts?.(val)}
                          hasMoreBackend={productsHasNextPage}
                          onLoadMore={productsFetchNextPage}
                          isLoadingMore={productsIsFetchingNextPage}
                          isSearching={productsIsSearching}
                          totalCount={productsTotalCount}
                        />
                        {(() => {
                          const currentProd = products.find((p) => p.id === row.productId);
                          const variations = currentProd ? (productOptionsMap.get((currentProd.name || "").toLowerCase().trim()) || []) : [];
                          if (variations.length <= 1) return null;
                          return (
                            <div className="flex items-center gap-1.5 pt-1 text-xs">
                              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Pack:</span>
                              <select
                                value={row.productId}
                                onChange={(e) => handleRowChange(idx, "productId", e.target.value)}
                                className="h-7 rounded-md border border-input bg-background px-2 py-0.5 text-xs font-semibold text-foreground shadow-2xs focus:outline-none focus:ring-1 focus:ring-ring"
                              >
                                {variations.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.size} {isAdmin ? `(₹${v.price}/pack)` : ""}
                                  </option>
                                ))}
                              </select>
                            </div>
                          );
                        })()}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-10 w-10 shrink-0 p-0 text-slate-400 hover:text-red-500 rounded-full"
                        onClick={() => handleRemoveRow(idx)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                      <div className="space-y-1">
                        <label className="text-[11px] text-muted-foreground block">Area</label>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0"
                          value={row.area || ""}
                          onChange={(e) => handleRowChange(idx, "area", Number(e.target.value))}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-muted-foreground block">Unit</label>
                        <select
                          value={row.unit}
                          onChange={(e) => handleRowChange(idx, "unit", e.target.value)}
                          className="flex h-10 w-full rounded-lg border border-input bg-background px-2 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <option value="sq.ft">sq.ft</option>
                          <option value="rn.ft">rn.ft</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] text-muted-foreground block">Rate (₹)</label>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0"
                          value={row.rate || ""}
                          onChange={(e) => handleRowChange(idx, "rate", Number(e.target.value))}
                        />
                      </div>
                    </div>

                    <div className="flex justify-end text-sm">
                      <span className="text-muted-foreground mr-1">Line total:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        ₹{fmt(Number(row.rate || 0) * Number(row.area || 0))}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Step 3: Tax & discount (collapsed by default) */}
            {isAdmin && (
            <section className="bg-white dark:bg-zinc-950 rounded-xl border border-slate-200/80 dark:border-zinc-800/80">
              <button
                type="button"
                onClick={() => setShowAdvancedPricing((v) => !v)}
                className="w-full px-5 py-3 flex items-center justify-between text-left"
              >
                <div>
                  <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Tax & Discount</h3>
                  <p className="text-xs text-muted-foreground">
                    {taxRate || discount
                      ? `Tax ${taxRate}% · Discount ${discountType === "percent" ? `${discount}%` : `₹${fmt(discount)}`}`
                      : "Optional — none applied"}
                  </p>
                </div>
                <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${showAdvancedPricing ? "rotate-180" : ""}`} />
              </button>

              {showAdvancedPricing && (
                <div className="px-5 pb-5 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-100 dark:border-zinc-900 pt-4">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground block">Tax Rate (%)</label>
                    <Input
                      type="number"
                      min="0"
                      max="100"
                      value={taxRate}
                      onChange={(e) => setTaxRate(e.target.value === "" ? "" : Number(e.target.value))}
                      placeholder="0"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-muted-foreground block">Discount</label>
                    <div className="flex gap-1.5">
                      <Input
                        type="number"
                        min="0"
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value === "" ? "" : Number(e.target.value))}
                        placeholder="0"
                        className="flex-1"
                      />
                      <select
                        value={discountType}
                        onChange={(e) => setDiscountType(e.target.value as any)}
                        className="flex h-10 w-16 rounded-lg border border-input bg-background px-2 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <option value="amount">₹</option>
                        <option value="percent">%</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </section>
            )}
          </div>

          {/* RIGHT COLUMN — sticky summary */}
          <div className="lg:sticky lg:top-4 space-y-4">
            {isAdmin && (
            <div className="bg-slate-50/60 dark:bg-zinc-900/40 p-5 rounded-xl border border-slate-200/60 dark:border-zinc-800/50 space-y-4">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Summary</h3>

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Subtotal</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">₹{fmt(subtotal)}</span>
                </div>
                {Number(taxRate || 0) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Tax ({taxRate}%)</span>
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">+ ₹{fmt(taxAmount)}</span>
                  </div>
                )}
                {discountAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Discount</span>
                    <span className="font-medium text-rose-600 dark:text-rose-400">- ₹{fmt(discountAmount)}</span>
                  </div>
                )}
              </div>

              <div className="space-y-1 pt-3 border-t border-slate-200 dark:border-zinc-800">
                <label className="text-xs font-medium text-muted-foreground block">Final Agreed Price</label>
                <div className="relative">
                  <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    type="number"
                    min="0"
                    value={agreedPrice}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAgreedPrice(val === "" ? "" : Number(val));
                    }}
                    className="pl-9 font-semibold"
                    placeholder={`${fmt(computedAgreedPrice)}`}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">Leave blank to use the calculated total.</p>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-zinc-800 flex justify-between items-baseline">
                <span className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Total</span>
                <span className="text-2xl font-bold text-primary flex items-center">
                  <IndianRupee className="h-5 w-5 mr-0.5 shrink-0" />
                  {fmt(finalPrice)}
                </span>
              </div>
            </div>
            )}

            <div className="space-y-2">
              <Button type="submit" disabled={saving} className="w-full font-semibold">
                {saving ? "Creating Project..." : "Add Project"}
              </Button>
              <Button type="button" variant="ghost" onClick={onCancel} className="w-full">
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </form>

      {/* Create customer modal */}
      <Dialog open={isCustomerModalOpen} onOpenChange={setIsCustomerModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add New Customer</DialogTitle>
            <DialogDescription className="sr-only">Add a new customer to the database</DialogDescription>
          </DialogHeader>
          <MasterForm
            resource="customers"
            onSubmit={async (formData) => {
              try {
                const newCustomer = await onCreateCustomer(formData);
                if (newCustomer && newCustomer.id) {
                  setCustomerId(newCustomer.id);
                  setCustomerDisplay(newCustomer.name);
                  toast({
                    title: "Customer Added",
                    description: `${newCustomer.name} has been added successfully.`,
                  });
                }
              } catch (err: any) {
                toast({
                  title: "Failed to Add Customer",
                  description: err.message || "Something went wrong.",
                  variant: "destructive",
                });
              } finally {
                setIsCustomerModalOpen(false);
              }
            }}
            onCancel={() => setIsCustomerModalOpen(false)}
            editing={false}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ──────────────────────────────────────────────────────── */
/* ── PROJECT VIEW / EDIT TABS PANEL ────────────────────── */
/* ──────────────────────────────────────────────────────── */
interface ProjectDetailViewProps {
  project: Project;
  fullProject: any | null;
  loadingDetails: boolean;
  products: Product[];
  productsFetchNextPage?: () => void;
  productsHasNextPage?: boolean;
  productsIsFetchingNextPage?: boolean;
  productsIsSearching?: boolean;
  productsTotalCount?: number;
  customers: Customer[];
  customersFetchNextPage?: () => void;
  customersHasNextPage?: boolean;
  customersIsFetchingNextPage?: boolean;
  customersIsSearching?: boolean;
  customersTotalCount?: number;
  supervisors: any[];
  interiors: Interior[];
  interiorsFetchNextPage?: () => void;
  interiorsHasNextPage?: boolean;
  interiorsIsFetchingNextPage?: boolean;
  interiorsIsSearching?: boolean;
  interiorsTotalCount?: number;
  setFullProject: React.Dispatch<React.SetStateAction<any | null>>;
  updateAllCaches: (updatedItem: any) => void;
  onCreateCustomer: (data: Partial<Customer>) => Promise<any>;
  onBack: () => void;
  onRefresh: () => void;
  onSearchCustomers?: (query: string) => void;
  onSearchProducts?: (query: string) => void;
  onSearchInteriors?: (query: string) => void;
}

function ProjectDetailView({
  project,
  fullProject,
  loadingDetails,
  products,
  productsFetchNextPage,
  productsHasNextPage,
  productsIsFetchingNextPage,
  productsIsSearching,
  productsTotalCount,
  customers,
  customersFetchNextPage,
  customersHasNextPage,
  customersIsFetchingNextPage,
  customersIsSearching,
  customersTotalCount,
  supervisors,
  interiors,
  interiorsFetchNextPage,
  interiorsHasNextPage,
  interiorsIsFetchingNextPage,
  interiorsIsSearching,
  interiorsTotalCount,
  setFullProject,
  updateAllCaches,
  onCreateCustomer,
  onBack,
  onRefresh,
  onSearchCustomers,
  onSearchProducts,
  onSearchInteriors,
}: ProjectDetailViewProps) {
  const { user } = useAuth();
  const [selectedLabour, setSelectedLabour] = useState<Labour | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState(() => {
    if (urlTab && ["overview", "areastatus", "products", "quotation", "payments", "profitloss"].includes(urlTab)) {
      return urlTab;
    }
    return "overview";
  });

  useEffect(() => {
    if (urlTab && ["overview", "areastatus", "products", "quotation", "payments", "profitloss"].includes(urlTab)) {
      setActiveTab(urlTab);
    }
  }, [urlTab]);

  const handleTabChange = (val: string) => {
    setActiveTab(val);
    setSearchParams((prev) => {
      prev.set("tab", val);
      return prev;
    }, { replace: true });
  };

  if (loadingDetails || !fullProject) {
    return (
      <div className="flex flex-col items-center justify-center py-32 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-sm">
        <Loader2 className="h-8 w-8 animate-spin text-primary mb-3" />
        <p className="text-sm font-semibold text-slate-500 animate-pulse">Loading project details & ledgers...</p>
      </div>
    );
  }

  if (selectedLabour) {
    return (
      <div className="space-y-6">
        <LabourDashboard
          labour={selectedLabour}
          onBack={() => setSelectedLabour(null)}
          handleSave={async (formData) => {
            try {
              await apiRequest.update("labours", selectedLabour.id, formData);
              setSelectedLabour((prev: any) => (prev ? { ...prev, ...formData } : null));
              toast({
                title: "Labour details saved",
                description: "Labour details updated successfully."
              });
            } catch (err: any) {
              toast({
                title: "Failed to save details",
                description: err.message || "Something went wrong.",
                variant: "destructive"
              });
              throw err;
            }
          }}
          initialTab="overview"
          initialSite={fullProject?.name}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Detail header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-zinc-900 pb-5">
        <div className="flex items-center gap-3">
          <Button variant="ghost" onClick={onBack} className="h-9 w-9 p-0 rounded-full border">
            <ArrowLeft className="h-4.5 w-4.5" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className={TYPOGRAPHY.pageTitle}>
                {fullProject.name}
              </h2>
              <Badge variant="outline" className={`${STATUS_STYLES[fullProject.status]} font-bold`}>
                {fullProject.status}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground font-medium">
              Customer: {fullProject.customer?.name || "No Customer"} | {fullProject.interior?.name ? `Designer: ${fullProject.interior.name} | ` : ""}Deadline: {formatDate(fullProject.projectDate)}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs Container */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList className="flex flex-wrap h-auto p-1 bg-slate-100 dark:bg-zinc-900 rounded-xl max-w-full">
          <TabsTrigger value="overview" className="rounded-lg text-xs font-bold py-1.5 px-3">
            Overview / Edit
          </TabsTrigger>
          <TabsTrigger value="areastatus" className="rounded-lg text-xs font-bold py-1.5 px-3">
            Area Status
          </TabsTrigger>
          <TabsTrigger value="products" className="rounded-lg text-xs font-bold py-1.5 px-3">
            Measurements
          </TabsTrigger>
          {user?.role === "ADMIN" && (
            <TabsTrigger value="quotation" className="rounded-lg text-xs font-bold py-1.5 px-3">
              Quotation
            </TabsTrigger>
          )}
          {user?.role === "ADMIN" && (
            <TabsTrigger value="payments" className="rounded-lg text-xs font-bold py-1.5 px-3">
              Customer Payments
            </TabsTrigger>
          )}
          {user?.role === "ADMIN" && (
            <TabsTrigger value="profitloss" className="rounded-lg text-xs font-bold py-1.5 px-3">
              Profit / Loss
            </TabsTrigger>
          )}
          <TabsTrigger value="materialrequests" className="rounded-lg text-xs font-bold py-1.5 px-3">
            Material Requests
          </TabsTrigger>
        </TabsList>

         {/* TAB 1: CONSOLIDATED OVERVIEW & SPEC DETAILS */}
        <TabsContent value="overview">
          <OverviewEditTab
            fullProject={fullProject}
            setFullProject={setFullProject}
            updateAllCaches={updateAllCaches}
            customers={customers}
            customersFetchNextPage={customersFetchNextPage}
            customersHasNextPage={customersHasNextPage}
            customersIsFetchingNextPage={customersIsFetchingNextPage}
            customersIsSearching={customersIsSearching}
            customersTotalCount={customersTotalCount}
            supervisors={supervisors}
            interiors={interiors}
            interiorsFetchNextPage={interiorsFetchNextPage}
            interiorsHasNextPage={interiorsHasNextPage}
            interiorsIsFetchingNextPage={interiorsIsFetchingNextPage}
            interiorsIsSearching={interiorsIsSearching}
            interiorsTotalCount={interiorsTotalCount}
            onCreateCustomer={onCreateCustomer}
            onSearchCustomers={onSearchCustomers}
            onSearchInteriors={onSearchInteriors}
            onSelectLabour={setSelectedLabour}
            onOpenPayments={() => handleTabChange("payments")}
            onOpenProducts={() => handleTabChange("products")}
          />
        </TabsContent>

        {/* TAB 1.5: ROOM AREA STATUS PROGRESS STEPPER */}
        <TabsContent value="areastatus">
          <AreaStatusTab projectId={fullProject.id} />
        </TabsContent>

        {/* TAB 2: PRODUCT CONTRACT SELECTIONS */}
        <TabsContent value="products">
          <SelectedProductsTab
            fullProject={fullProject}
            setFullProject={setFullProject}
            updateAllCaches={updateAllCaches}
            products={products}
            productsFetchNextPage={productsFetchNextPage}
            productsHasNextPage={productsHasNextPage}
            productsIsFetchingNextPage={productsIsFetchingNextPage}
            productsIsSearching={productsIsSearching}
            productsTotalCount={productsTotalCount}
            onSearchProducts={onSearchProducts}
          />
        </TabsContent>

        {/* TAB 3: TAX, DISCOUNT & QUOTATION SUMMARY */}
        {user?.role === "ADMIN" && (
        <TabsContent value="quotation">
          <QuotationTab
            fullProject={fullProject}
            setFullProject={setFullProject}
            updateAllCaches={updateAllCaches}
          />
        </TabsContent>
        )}

        {/* TAB 4: PROFIT & LOSS CALCULATOR */}
        {user?.role === "ADMIN" && (
        <TabsContent value="profitloss">
          <ProfitLossTab fullProject={fullProject} onSelectLabour={setSelectedLabour} />
        </TabsContent>
        )}

        {/* TAB 4.5: MATERIAL REQUESTS LOG */}
        <TabsContent value="materialrequests">
          <MaterialRequestsTab projectId={fullProject.id} />
        </TabsContent>

        {user?.role === "ADMIN" && (
          <TabsContent value="payments">
            <div className="bg-white dark:bg-zinc-950 p-5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 shadow-sm-soft">
              <CustomerPaymentsTab
                fullProject={fullProject}
                setFullProject={setFullProject}
                updateAllCaches={updateAllCaches}
              />
            </div>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

/* ──────────────────────────────────────────────────────── */
/* ── TAB CONTENT: OVERVIEW & PRODUCT EDITOR ─────────────── */
/* ──────────────────────────────────────────────────────── */
interface OverviewEditTabProps {
  fullProject: any;
  setFullProject: React.Dispatch<React.SetStateAction<any | null>>;
  updateAllCaches: (updatedItem: any) => void;
  customers: Customer[];
  customersFetchNextPage?: () => void;
  customersHasNextPage?: boolean;
  customersIsFetchingNextPage?: boolean;
  customersIsSearching?: boolean;
  customersTotalCount?: number;
  supervisors: any[];
  interiors: Interior[];
  interiorsFetchNextPage?: () => void;
  interiorsHasNextPage?: boolean;
  interiorsIsFetchingNextPage?: boolean;
  interiorsIsSearching?: boolean;
  interiorsTotalCount?: number;
  onCreateCustomer: (data: Partial<Customer>) => Promise<any>;
  onSearchCustomers?: (query: string) => void;
  onSearchInteriors?: (query: string) => void;
  onSelectLabour?: (labour: any) => void;
  onOpenPayments?: () => void;
  onOpenProducts?: () => void;
}

function OverviewEditTab({
  fullProject,
  setFullProject,
  updateAllCaches,
  customers,
  customersFetchNextPage,
  customersHasNextPage,
  customersIsFetchingNextPage,
  customersIsSearching,
  customersTotalCount,
  supervisors,
  interiors,
  interiorsFetchNextPage,
  interiorsHasNextPage,
  interiorsIsFetchingNextPage,
  interiorsIsSearching,
  interiorsTotalCount,
  onCreateCustomer,
  onSearchCustomers,
  onSearchInteriors,
  onSelectLabour,
  onOpenPayments,
  onOpenProducts,
}: OverviewEditTabProps) {
  const { user } = useAuth();
  const [name, setName] = useState(fullProject.name);
  const [customerId, setCustomerId] = useState(fullProject.customerId || "");
  const [customerDisplay, setCustomerDisplay] = useState(
    () => customers.find((c) => c.id === fullProject.customerId)?.name || ""
  );
  const [supervisorId, setSupervisorId] = useState(fullProject.supervisorId || "");
  const [supervisorDisplay, setSupervisorDisplay] = useState(
    () => supervisors.find((s) => s.id === fullProject.supervisorId)?.username || ""
  );
  const [interiorId, setInteriorId] = useState(fullProject.interiorId || "");
  const [interiorDisplay, setInteriorDisplay] = useState(
    () => fullProject.interior?.name || interiors.find((i) => i.id === fullProject.interiorId)?.name || ""
  );
  const [projectDate, setProjectDate] = useState(() => {
    return fullProject.projectDate ? new Date(fullProject.projectDate).toISOString().split("T")[0] : "";
  });
  const [status, setStatus] = useState<any>(fullProject.status);
  const [saving, setSaving] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isGeneralDetailsOpen, setIsGeneralDetailsOpen] = useState(false);

  const todaysProgress = useMemo(() => {
    const now = new Date();
    const tzOffset = now.getTimezoneOffset() * 60000;
    const todayStr = new Date(now.getTime() - tzOffset).toISOString().split("T")[0];
    
    const attendanceToday = (fullProject.attendance || []).filter((att: any) => {
      if (!att.date) return false;
      const attDateStr = new Date(att.date).toISOString().split("T")[0];
      return attDateStr === todayStr;
    });
    
    const workToday = (fullProject.contractorWorkLogs || []).filter((log: any) => {
      if (!log.date) return false;
      const logDateStr = new Date(log.date).toISOString().split("T")[0];
      return logDateStr === todayStr;
    }).reduce((sum: number, log: any) => sum + Number(log.sqFt || 0), 0);

    const materialsToday = (fullProject.materialLogs || []).filter((log: any) => {
      if (!log.date) return false;
      const logDateStr = new Date(log.date).toISOString().split("T")[0];
      return logDateStr === todayStr;
    });

    return {
      attendanceCount: attendanceToday.length,
      workSqFt: workToday,
      materialsCount: materialsToday.length
    };
  }, [fullProject]);

  useEffect(() => {
    setName(fullProject.name);
    setCustomerId(fullProject.customerId || "");
    setCustomerDisplay(customers.find((c) => c.id === fullProject.customerId)?.name || "");
    setSupervisorId(fullProject.supervisorId || "");
    setSupervisorDisplay(supervisors.find((s) => s.id === fullProject.supervisorId)?.username || "");
    setInteriorId(fullProject.interiorId || "");
    setInteriorDisplay(fullProject.interior?.name || interiors.find((i) => i.id === fullProject.interiorId)?.name || "");
    setProjectDate(fullProject.projectDate ? new Date(fullProject.projectDate).toISOString().split("T")[0] : "");
    setStatus(fullProject.status);
  }, [fullProject, customers, supervisors, interiors]);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSaving(true);
    try {
      const cust = customers.find((c) => c.id === customerId);
      const chosenInterior = interiors.find((i) => i.id === interiorId);
      const payload = {
        name,
        customerId,
        supervisorId: supervisorId || null,
        interiorId: interiorId || null,
        _customerName: cust?.name,
        _supervisorName: supervisors.find((s) => s.id === supervisorId)?.username || null,
        _interiorName: chosenInterior?.name || null,
        projectDate: projectDate ? new Date(projectDate).toISOString() : null,
        status,
        totalAmount: Number(fullProject.totalAmount),
        tax: Number(fullProject.tax || 0),
        discount: Number(fullProject.discount || 0),
        discountType: fullProject.discountType || "amount",
        agreedPrice: Number(fullProject.agreedPrice || fullProject.totalAmount),
        projectProducts: (fullProject.projectProducts || []).map((pp: any) => ({
          productId: pp.productId,
          area: Number(pp.area),
          unit: pp.unit,
          rate: Number(pp.rate),
          litresUsed: pp.litresUsed,
        })),
      };

      await apiRequest.update("projects", fullProject.id, payload as any);
      setFullProject((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          name,
          customerId,
          supervisorId: supervisorId || null,
          interiorId: interiorId || null,
          customer: cust ? { id: cust.id, name: cust.name, phonenumber: cust.phonenumber || null, email: cust.email || null, address: cust.address || null } : null,
          supervisor: supervisorId ? { id: supervisorId, username: supervisors.find((s) => s.id === supervisorId)?.username } : null,
          interior: interiorId ? { id: interiorId, name: chosenInterior?.name || fullProject.interior?.name || "Interior Designer" } : null,
          projectDate: projectDate ? new Date(projectDate) : null,
          status,
        };
      });
      // Optimistically update list cache for status changes
      updateAllCaches({
        id: fullProject.id,
        name,
        status,
        customerId,
        supervisorId,
        interiorId: interiorId || null,
        interior: interiorId ? { id: interiorId, name: chosenInterior?.name || fullProject.interior?.name } : null
      } as any);
      toast({
        title: "Project Details Saved",
        description: "General project information has been updated.",
      });
    } catch (err: any) {
      toast({
        title: "Update Failed",
        description: err.message || "An error occurred.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Today's Site Activity / Progress */}
      <div className="bg-white dark:bg-zinc-950 p-5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 shadow-sm-soft space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-zinc-900 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Today's Site Activity & Progress
              </h3>
            </div>
          </div>
          <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-zinc-900 px-2 py-0.5 rounded border border-slate-200 dark:border-zinc-800 uppercase tracking-wider font-mono">
            {new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Labor Force today */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-primary dark:text-slate-400 uppercase tracking-wider">Labour Attendance</p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                {todaysProgress.attendanceCount > 0 ? (
                  `${todaysProgress.attendanceCount} Present`
                ) : (
                  <span className="text-muted-foreground font-medium text-sm">Not Marked</span>
                )}
              </p>
            </div>
          </div>

          {/* Contractor sq.ft logged today */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Ruler className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-primary dark:text-slate-400 uppercase tracking-wider">Contractor Work</p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                {todaysProgress.workSqFt > 0 ? (
                  `${todaysProgress.workSqFt} sq.ft completed`
                ) : (
                  <span className="text-muted-foreground font-medium text-sm">No work logged</span>
                )}
              </p>
            </div>
          </div>

          {/* Material Logged today */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-primary dark:text-slate-400 uppercase tracking-wider">Materials Used</p>
              <p className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                {todaysProgress.materialsCount > 0 ? (
                  `${todaysProgress.materialsCount} Items dispatched`
                ) : (
                  <span className="text-muted-foreground font-medium text-sm">None recorded</span>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 1. Payments Overview Section */}
      {user?.role === "ADMIN" && (
        <div className="bg-white dark:bg-zinc-950 p-5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 shadow-sm-soft">
          <div className="flex flex-col gap-1 border-b border-slate-100 dark:border-zinc-900 pb-2 mb-3">
            <div className="flex items-center gap-2 text-primary">
              <IndianRupee className="h-5 w-5" />
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Payments Overview
              </h3>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                label: "Total Project Value",
                value: fmt(Number(fullProject.agreedPrice || fullProject.totalAmount || 0)),
                accent: "bg-blue-500",
                clickable: false,
              },
              {
                label: "Payment Received",
                value: fmt(Number(fullProject.paid || 0)),
                accent: "bg-emerald-500",
                clickable: true,
              },
              {
                label: "Due",
                value: fmt(Math.max(0, Number(fullProject.agreedPrice || fullProject.totalAmount) - Number(fullProject.paid || 0))),
                accent: "bg-rose-500",
                clickable: true,
              },
            ].map(({ label, value, accent, clickable }) =>
              clickable ? (
                <button
                  key={label}
                  type="button"
                  onClick={onOpenPayments}
                  className="flex items-center border border-border rounded-lg p-3 bg-muted/10 hover:bg-muted/30 hover:border-primary/40 transition-colors text-left cursor-pointer"
                >
                  <div className={`w-1 h-8 rounded-full mr-3 ${accent}`} />
                  <p className="text-xs font-semibold text-muted-foreground flex-1">{label}</p>
                  <p className="text-sm font-bold text-foreground">₹{value}</p>
                </button>
              ) : (
                <div key={label} className="flex items-center border border-border rounded-lg p-3 bg-muted/10">
                  <div className={`w-1 h-8 rounded-full mr-3 ${accent}`} />
                  <p className="text-xs font-semibold text-muted-foreground flex-1">{label}</p>
                  <p className="text-sm font-bold text-foreground">₹{value}</p>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* 3. Tasks Section */}
      <div className="bg-white dark:bg-zinc-950 p-5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 shadow-sm-soft">
        <TasksPage projectId={fullProject.id} />
      </div>

      {/* Contractor Work Ledger Section */}
      <div className="bg-white dark:bg-zinc-950 p-5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 shadow-sm-soft">
        <ContractorWorkLedgerTab
          projectId={fullProject.id}
          contractorWorkLogs={fullProject.contractorWorkLogs || []}
          setFullProject={setFullProject}
        />
      </div>

      {/* 4. Labour Attendance Section */}
      <div className="bg-white dark:bg-zinc-950 p-5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 shadow-sm-soft">
        <LabourCrewTab attendance={fullProject.attendance || []} onSelectLabour={onSelectLabour} />
      </div>

      {/* 5. Material Used Section */}
      <div className="bg-white dark:bg-zinc-950 p-5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 shadow-sm-soft">
        <MaterialUsedTab
          projectId={fullProject.id}
          projectProducts={fullProject.projectProducts || []}
          materialLogs={fullProject.materialLogs || []}
          setFullProject={setFullProject}
        />
      </div>

      {/* 6. Measurements Section */}
      <div className="bg-white dark:bg-zinc-950 p-5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 shadow-sm-soft">
        <MeasurementsTab
          projectProducts={fullProject.projectProducts || []}
          onEdit={onOpenProducts}
        />
      </div>

      {/* 7. General Details (others remaining - collapsible) */}
      <div className="bg-white dark:bg-zinc-950 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 shadow-sm-soft overflow-hidden">
        <button
          type="button"
          onClick={() => setIsGeneralDetailsOpen((prev) => !prev)}
          aria-expanded={isGeneralDetailsOpen}
          className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <h3 className={TYPOGRAPHY.subHeading}>Project / Site Details</h3>
            <span className="text-xs text-muted-foreground truncate">
              ({fullProject.name})
            </span>
          </div>
          {isGeneralDetailsOpen ? (
            <ChevronUp className="h-5 w-5 text-muted-foreground shrink-0" />
          ) : (
            <ChevronDown className="h-5 w-5 text-muted-foreground shrink-0" />
          )}
        </button>

        {isGeneralDetailsOpen && (
          <form onSubmit={handleUpdate} className="border-t border-slate-100 dark:border-zinc-900">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 sm:p-5">
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-2">
                <div className="h-6 flex items-center">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    Project / Site Name *
                  </span>
                </div>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>

              <div className="space-y-1.5 col-span-1">
                <div className="h-6 flex items-center justify-between">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    Customer *
                  </span>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-5 w-5 rounded-full hover:bg-slate-100 dark:hover:bg-zinc-800"
                    onClick={() => setIsCustomerModalOpen(true)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <SearchableSelect
                  value={customerId}
                  displayValue={customerDisplay}
                  options={customers.map((c) => ({ id: c.id, label: c.name }))}
                  placeholder="Select customer"
                  createResource="customers"
                  onSearchChange={setCustomerDisplay}
                  onSelect={(id, label) => { setCustomerId(id); setCustomerDisplay(label); }}
                  onClear={() => { setCustomerId(""); setCustomerDisplay(""); }}
                  onEnter={(val) => onSearchCustomers?.(val)}
                  hasMoreBackend={customersHasNextPage}
                  onLoadMore={customersFetchNextPage}
                  isLoadingMore={customersIsFetchingNextPage}
                  isSearching={customersIsSearching}
                  totalCount={customersTotalCount}
                  required
                />
              </div>

              <div className="space-y-1.5 col-span-1">
                <div className="h-6 flex items-center">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    Supervisor
                  </span>
                </div>
                <SearchableSelect
                  value={supervisorId}
                  displayValue={supervisorDisplay}
                  options={supervisors.map((s) => ({ id: s.id, label: s.username }))}
                  placeholder="Select supervisor"
                  createResource="users"
                  createLabel="Supervisor"
                  createInitialData={{ role: "SUPERVISOR" }}
                  onSearchChange={setSupervisorDisplay}
                  onSelect={(id, label) => { setSupervisorId(id); setSupervisorDisplay(label); }}
                  onClear={() => { setSupervisorId(""); setSupervisorDisplay(""); }}
                />
              </div>

              <div className="space-y-1.5 col-span-1">
                <div className="h-6 flex items-center">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-primary" /> Interior Designer
                  </span>
                </div>
                <SearchableSelect
                  value={interiorId}
                  displayValue={interiorDisplay}
                  options={interiors.map((i) => ({ id: i.id, label: i.name }))}
                  placeholder="Select interior designer (optional)"
                  createResource="interiors"
                  onSearchChange={setInteriorDisplay}
                  onSelect={(id, label) => { setInteriorId(id); setInteriorDisplay(label); }}
                  onClear={() => { setInteriorId(""); setInteriorDisplay(""); }}
                  onEnter={(val) => onSearchInteriors?.(val)}
                  hasMoreBackend={interiorsHasNextPage}
                  onLoadMore={interiorsFetchNextPage}
                  isLoadingMore={interiorsIsFetchingNextPage}
                  isSearching={interiorsIsSearching}
                  totalCount={interiorsTotalCount}
                />
              </div>

              <div className="space-y-1.5 col-span-1 lg:col-span-2">
                <div className="h-6 flex items-center">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    Deadline Date
                  </span>
                </div>
                <Input type="date" value={projectDate} onChange={(e) => setProjectDate(e.target.value)} />
              </div>

              <div className="space-y-1.5 col-span-1 lg:col-span-2">
                <div className="h-6 flex items-center">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    Status
                  </span>
                </div>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="flex h-10 w-full rounded-md border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-none"
                >
                  <option value="PENDING">Pending</option>
                  <option value="ACTIVE">Active</option>
                  <option value="GOODS_PENDING">Goods Pending</option>
                  <option value="GOODS_COMPLETE">Goods Complete</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="DEFAULTER">Defaulter</option>
                </select>
              </div>

              <div className="flex justify-end pt-2 col-span-1 sm:col-span-2 lg:col-span-4 border-t border-slate-100 dark:border-zinc-900 mt-2">
                <Button type="submit" disabled={saving} size="sm" className="font-bold">
                  {saving ? "Saving Details..." : "Save Details"}
                </Button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Create customer modal */}
      <Dialog open={isCustomerModalOpen} onOpenChange={setIsCustomerModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add New Customer</DialogTitle>
            <DialogDescription className="sr-only">Add a new customer to the database</DialogDescription>
          </DialogHeader>
          <MasterForm
            resource="customers"
            onSubmit={async (formData) => {
              try {
                const newCustomer = await onCreateCustomer(formData);
                if (newCustomer && newCustomer.id) {
                  setCustomerId(newCustomer.id);
                  setCustomerDisplay(newCustomer.name);
                  toast({
                    title: "Customer Added",
                    description: `${newCustomer.name} has been added successfully.`,
                  });
                }
              } catch (err: any) {
                toast({
                  title: "Failed to Add Customer",
                  description: err.message || "Something went wrong.",
                  variant: "destructive",
                });
              } finally {
                setIsCustomerModalOpen(false);
              }
            }}
            onCancel={() => setIsCustomerModalOpen(false)}
            editing={false}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ──────────────────────────────────────────────────────── */
/* ── TAB CONTENT: SELECTED PRODUCTS ────────────────────── */
/* ──────────────────────────────────────────────────────── */
interface SelectedProductsTabProps {
  fullProject: any;
  setFullProject: React.Dispatch<React.SetStateAction<any | null>>;
  updateAllCaches: (updatedItem: any) => void;
  products: Product[];
  productsFetchNextPage?: () => void;
  productsHasNextPage?: boolean;
  productsIsFetchingNextPage?: boolean;
  productsIsSearching?: boolean;
  productsTotalCount?: number;
  onSearchProducts?: (query: string) => void;
}

function SelectedProductsTab({
  fullProject,
  setFullProject,
  updateAllCaches,
  products,
  productsFetchNextPage,
  productsHasNextPage,
  productsIsFetchingNextPage,
  productsIsSearching,
  productsTotalCount,
  onSearchProducts,
}: SelectedProductsTabProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [rows, setRows] = useState<PaintProductRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  const checkIfDirty = (currentRows: PaintProductRow[]) => {
    if (currentRows.some(r => r.productId === "")) return true;

    const original = fullProject.projectProducts || [];
    if (currentRows.length !== original.length) return true;

    for (const r of currentRows) {
      const origRow = original.find((o: any) => o.productId === r.productId);
      if (!origRow) return true;
      if (Number(origRow.area) !== Number(r.area)) return true;
      if (origRow.unit !== r.unit) return true;
      if (Number(origRow.rate) !== Number(r.rate)) return true;
    }
    return false;
  };

  useEffect(() => {
    if (fullProject.projectProducts) {
      setRows(
        fullProject.projectProducts.map((pp: any) => {
          const prodName = products.find((p) => p.id === pp.productId)?.name || "";
          return {
            productId: pp.productId,
            area: Number(pp.area),
            unit: pp.unit as any,
            rate: Number(Number(pp.rate).toFixed(2)),
            litresUsed: pp.litresUsed != null ? Number(pp.litresUsed) : null,
            _search: prodName,
          };
        })
      );
      setIsDirty(false);
    }
  }, [fullProject.projectProducts, products]);

  const handleAddRow = () => {
    const updated: PaintProductRow[] = [...rows, createEmptyProductRow()];
    setRows(updated);
    setIsDirty(checkIfDirty(updated));
  };

  const handleRemoveRow = async (index: number) => {
    let updatedRows: PaintProductRow[] = [];
    if (rows.length === 1) {
      updatedRows = [createEmptyProductRow()];
    } else {
      updatedRows = rows.filter((_, i) => i !== index);
    }
    
    setRows(updatedRows);
    setIsDirty(checkIfDirty(updatedRows));

    const rowToDelete = rows[index];
    if (rowToDelete && rowToDelete.productId) {
      const filteredRows = updatedRows.filter((r) => r.productId && Number(r.area) > 0);
      setSaving(true);
      try {
        const newSubtotal = filteredRows.reduce((sum, r) => sum + (Number(r.rate || 0) * Number(r.area || 0)), 0);
        const payload = {
          name: fullProject.name,
          customerId: fullProject.customerId,
          _customerName: fullProject.customer?.name,
          projectDate: fullProject.projectDate,
          status: fullProject.status,
          totalAmount: newSubtotal,
          tax: Number(fullProject.tax || 0),
          discount: Number(fullProject.discount || 0),
          discountType: fullProject.discountType || "amount",
          agreedPrice: Number(fullProject.agreedPrice || newSubtotal),
          projectProducts: filteredRows.map((r) => ({
            productId: r.productId,
            area: r.area,
            unit: r.unit,
            rate: r.rate,
            litresUsed: r.litresUsed,
          })),
        };

        await apiRequest.update("projects", fullProject.id, payload as any);

        const updatedProjectProducts = filteredRows.map((r, idx2) => {
          const prod = products.find((p) => p.id === r.productId);
          return {
            id: `temp-${idx2}-${Date.now()}`,
            projectId: fullProject.id,
            productId: r.productId,
            area: Number(r.area),
            unit: r.unit,
            rate: Number(r.rate),
            litresUsed: r.litresUsed,
            product: prod ? {
              id: prod.id,
              name: prod.name,
              // category: prod.category, // Category disabled - see Paints/SPEC_PRODUCT_CATEGORY.md
              price: prod.price,
              coverageSqFt: prod.coverageSqFt,
              coverageRnFt: prod.coverageRnFt,
              size: prod.size,
              brand: prod.brand
            } : undefined
          };
        });

        setFullProject((prev: any) => {
          if (!prev) return prev;
          return {
            ...prev,
            totalAmount: newSubtotal,
            agreedPrice: Number(fullProject.agreedPrice || newSubtotal),
            projectProducts: updatedProjectProducts,
          };
        });

        updateAllCaches({
          id: fullProject.id,
          totalAmount: newSubtotal,
          agreedPrice: Number(fullProject.agreedPrice || newSubtotal),
        });

        toast({
          title: "Product Deleted",
          description: "The product selection was deleted instantly.",
        });
      } catch (err: any) {
        toast({
          title: "Delete Failed",
          description: err.message || "An error occurred.",
          variant: "destructive",
        });
      } finally {
        setSaving(false);
      }
    }
  };

  const productOptionsMap = useMemo(() => {
    const map = new Map<string, Product[]>();
    products.forEach((p) => {
      const k = (p.name || "").toLowerCase().trim();
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(p);
    });
    return map;
  }, [products]);

  const handleRowChange = (index: number, key: keyof PaintProductRow, value: any) => {
    setRows((prev) => {
      const updated = [...prev];
      const row = { ...updated[index], [key]: value };

      if (key === "productId" || key === "unit") {
        const prod = products.find((p) => p.id === row.productId);
        if (prod) {
          const packSizeL = getProductSizeInLitres(prod.size);
          const perLitrePrice = packSizeL > 0 ? Number(prod.price) / packSizeL : Number(prod.price);
          const coverage = row.unit === "sq.ft" ? Number(prod.coverageSqFt) : Number(prod.coverageRnFt);
          if (coverage && coverage > 0) {
            row.rate = Number((perLitrePrice / coverage).toFixed(2));
          } else {
            row.rate = "";
          }
        } else {
          row.rate = "";
        }
      }

      updated[index] = row;
      setIsDirty(checkIfDirty(updated));
      return updated;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const filteredRows = rows.filter((r) => r.productId && Number(r.area) > 0);

    // Merge duplicate materials if user selected the same product multiple times
    const mergedMap = new Map<string, PaintProductRow>();
    for (const r of filteredRows) {
      const key = `${r.productId}_${r.unit}`;
      if (mergedMap.has(key)) {
        const existing = mergedMap.get(key)!;
        existing.area = Number((Number(existing.area || 0) + Number(r.area || 0)).toFixed(2));
      } else {
        mergedMap.set(key, { ...r, area: Number(r.area) });
      }
    }
    const finalMergedRows = Array.from(mergedMap.values());

    setSaving(true);
    try {
      const newSubtotal = finalMergedRows.reduce((sum, r) => sum + (Number(r.rate || 0) * Number(r.area || 0)), 0);
      const payload = {
        name: fullProject.name,
        customerId: fullProject.customerId,
        _customerName: fullProject.customer?.name,
        projectDate: fullProject.projectDate,
        status: fullProject.status,
        totalAmount: newSubtotal,
        tax: Number(fullProject.tax || 0),
        discount: Number(fullProject.discount || 0),
        discountType: fullProject.discountType || "amount",
        agreedPrice: Number(fullProject.agreedPrice || newSubtotal),
        projectProducts: finalMergedRows.map((r) => ({
          productId: r.productId,
          area: r.area,
          unit: r.unit,
          rate: r.rate,
          litresUsed: r.litresUsed,
        })),
      };

      await apiRequest.update("projects", fullProject.id, payload as any);

      const updatedProjectProducts = finalMergedRows.map((r, index) => {
        const prod = products.find((p) => p.id === r.productId);
        return {
          id: `temp-${index}-${Date.now()}`,
          projectId: fullProject.id,
          productId: r.productId,
          area: Number(r.area),
          unit: r.unit,
          rate: Number(r.rate),
          litresUsed: r.litresUsed,
          product: prod ? {
            id: prod.id,
            name: prod.name,
            // category: prod.category, // Category disabled - see Paints/SPEC_PRODUCT_CATEGORY.md
            price: prod.price,
            coverageSqFt: prod.coverageSqFt,
            coverageRnFt: prod.coverageRnFt,
            size: prod.size,
            brand: prod.brand
          } : undefined
        };
      });

      // Synchronize rows state with merged products
      setRows(
        finalMergedRows.map((r) => {
          const prodName = products.find((p) => p.id === r.productId)?.name || "";
          return {
            ...r,
            _search: prodName,
          };
        })
      );

      setFullProject((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          totalAmount: newSubtotal,
          agreedPrice: Number(fullProject.agreedPrice || newSubtotal),
          projectProducts: updatedProjectProducts,
        };
      });

      updateAllCaches({
        id: fullProject.id,
        totalAmount: newSubtotal,
        agreedPrice: Number(fullProject.agreedPrice || newSubtotal),
      });

      setIsDirty(false);

      toast({
        title: "Measurements Saved",
        description: "Product measurements have been successfully updated.",
      });
    } catch (err: any) {
      toast({
        title: "Save Failed",
        description: err.message || "An error occurred.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <Card className="border border-slate-200/80 dark:border-zinc-800/80 shadow-sm-soft overflow-visible">
        <CardHeader className="p-5 pb-3 border-b border-slate-100 dark:border-zinc-900 bg-slate-50/50 dark:bg-zinc-900/10 flex flex-row items-center justify-between overflow-visible">
          <div>
            <CardTitle className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Measurements
            </CardTitle>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddRow}
            className="font-bold flex items-center gap-1 text-xs border border-primary/20 hover:bg-primary/5 text-primary h-8"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Row
          </Button>
        </CardHeader>
        <CardContent className="p-0 overflow-visible">
          <div className="overflow-visible">
            <table className="w-full caption-bottom text-sm overflow-visible">
              <TableHeader>
                <TableRow className="bg-slate-50/30">
                  <TableHead className="w-5/12">Product Description</TableHead>
                  <TableHead className="w-2/12">Designated Area</TableHead>
                  <TableHead className="w-2/12">Unit Option</TableHead>
                  {isAdmin && <TableHead className="w-2/12">Rate (₹/Unit)</TableHead>}
                  {isAdmin && <TableHead className="w-1/12 text-right">Total</TableHead>}
                  <TableHead className="w-10 text-right"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="overflow-visible">
                {rows.map((row, idx) => (
                  <TableRow key={idx} className="overflow-visible">
                    <TableCell className="p-3 overflow-visible">
                      <div className="space-y-1">
                        <SearchableSelect
                          value={row.productId}
                          displayValue={row._search !== undefined ? row._search : (products.find((p) => p.id === row.productId)?.name || "")}
                          options={(() => {
                            const list: { id: string; label: string; variants: { id: string; label: string; sublabel?: string }[] }[] = [];
                            for (const [, prods] of productOptionsMap.entries()) {
                              const count = prods.length;
                              const label = count > 1 ? `${prods[0].name} (${count} sizes)` : prods[0].name;
                              list.push({
                                id: prods[0].id,
                                label,
                                variants: prods.map((p) => ({
                                  id: p.id,
                                  label: p.size || "Standard",
                                  sublabel: p.price ? `₹${Number(p.price).toLocaleString("en-IN")}/pack` : undefined,
                                })),
                              });
                            }
                            return list;
                          })()}
                          placeholder="Choose Product"
                          createResource="products"
                          onCreated={(prod) => {
                            const packSizeL = getProductSizeInLitres(prod.size);
                            const perLitrePrice = packSizeL > 0 ? Number(prod.price) / packSizeL : Number(prod.price);
                            const coverage = row.unit === "sq.ft" ? Number(prod.coverageSqFt) : Number(prod.coverageRnFt);
                            const computedRate: number | "" = coverage && coverage > 0 ? Number((perLitrePrice / coverage).toFixed(2)) : "";
                            setRows((prev) => {
                              const updated = prev.map((r, i) =>
                                i === idx
                                  ? { ...r, productId: prod.id, _search: prod.name, rate: computedRate }
                                  : r
                              );
                              setIsDirty(checkIfDirty(updated));
                              return updated;
                            });
                          }}
                          onSearchChange={(query) => handleRowChange(idx, "_search", query)}
                          onSelect={(id, label) => {
                            const cleanName = label.replace(/\s*\(.*?sizes?\)$/, "").trim();
                            const variations = productOptionsMap.get(cleanName.toLowerCase()) || [];
                            const chosen = variations.length === 1 ? variations[0] : (products.find((p) => p.id === id) || variations[0]);
                            const chosenId = chosen ? chosen.id : id;

                            const otherIdx = rows.findIndex((r, i) => i !== idx && r.productId === chosenId && r.unit === row.unit);
                            if (otherIdx !== -1) {
                              const currArea = Number(row.area || 0);
                              const otherArea = Number(rows[otherIdx].area || 0);
                              const mergedArea = Number((currArea + otherArea).toFixed(2));
                              toast({
                                title: "Material Merged",
                                description: `"${label}" is already in your selected products. Appended area (${otherArea > 0 ? `${otherArea} + ${currArea} = ${mergedArea} ${row.unit}` : `${currArea} ${row.unit}`}).`,
                              });
                              const copy = [...rows];
                              copy[otherIdx] = {
                                ...copy[otherIdx],
                                area: mergedArea,
                              };
                              if (copy.length > 1) {
                                copy.splice(idx, 1);
                              } else {
                                copy[idx] = createEmptyProductRow();
                              }
                              setRows(copy);
                              setIsDirty(checkIfDirty(copy));
                              return;
                            }
                            handleRowChange(idx, "productId", chosenId);
                            handleRowChange(idx, "_search", chosen ? chosen.name : cleanName);
                          }}
                          onClear={() => {
                            handleRowChange(idx, "productId", "");
                            handleRowChange(idx, "_search", "");
                          }}
                          onEnter={(val) => onSearchProducts?.(val)}
                          hasMoreBackend={productsHasNextPage}
                          onLoadMore={productsFetchNextPage}
                          isLoadingMore={productsIsFetchingNextPage}
                          isSearching={productsIsSearching}
                          totalCount={productsTotalCount}
                        />
                        {(() => {
                          const currentProd = products.find((p) => p.id === row.productId);
                          const variations = currentProd ? (productOptionsMap.get((currentProd.name || "").toLowerCase().trim()) || []) : [];
                          if (variations.length <= 1) return null;
                          return (
                            <div className="flex items-center gap-1.5 pt-0.5 text-xs">
                              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Pack:</span>
                              <select
                                value={row.productId}
                                onChange={(e) => handleRowChange(idx, "productId", e.target.value)}
                                className="h-6 rounded border border-input bg-background px-1.5 text-xs font-semibold text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                              >
                                {variations.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.size} (₹{v.price}/pack)
                                  </option>
                                ))}
                              </select>
                            </div>
                          );
                        })()}
                      </div>
                    </TableCell>
                    <TableCell className="p-3">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={row.area || ""}
                        onChange={(e) => handleRowChange(idx, "area", Number(e.target.value))}
                      />
                    </TableCell>
                    <TableCell className="p-3">
                      <select
                        value={row.unit}
                        onChange={(e) => handleRowChange(idx, "unit", e.target.value)}
                        className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none"
                      >
                        <option value="sq.ft">sq.ft</option>
                        <option value="rn.ft">rn.ft</option>
                      </select>
                    </TableCell>
                    {isAdmin && (
                      <TableCell className="p-3">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={row.rate !== "" && row.rate !== undefined ? row.rate : ""}
                          onChange={(e) => handleRowChange(idx, "rate", e.target.value)}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (!isNaN(val) && e.target.value !== "") {
                              handleRowChange(idx, "rate", Number(val.toFixed(2)));
                            }
                          }}
                        />
                      </TableCell>
                    )}
                    {isAdmin && (
                      <TableCell className="p-3 text-right font-semibold">
                        ₹{fmt(Number(row.rate || 0) * Number(row.area || 0))}
                      </TableCell>
                    )}
                    <TableCell className="p-3 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-8 w-8 p-0 text-slate-400 hover:text-red-500 rounded-full"
                        onClick={() => handleRemoveRow(idx)}
                      >
                        <Trash2 className="h-4.5 w-4.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </table>
          </div>
        </CardContent>
      </Card>
      {isDirty && (
        <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-zinc-900">
          <Button type="submit" disabled={saving} className="font-bold">
            {saving ? "Saving Products..." : "Save Products"}
          </Button>
        </div>
      )}
    </form>
  );
}

/* ──────────────────────────────────────────────────────── */
/* ── TAB CONTENT: QUOTATION ────────────────────────────── */
/* ──────────────────────────────────────────────────────── */
interface QuotationTabProps {
  fullProject: any;
  setFullProject: React.Dispatch<React.SetStateAction<any | null>>;
  updateAllCaches: (updatedItem: any) => void;
}

function QuotationTab({ fullProject, setFullProject, updateAllCaches }: QuotationTabProps) {
  const [taxRate, setTaxRate] = useState<number | "">(
    fullProject.tax ? Number(fullProject.tax) : ""
  );
  const [discount, setDiscount] = useState<number | "">(
    fullProject.discount ? Number(fullProject.discount) : ""
  );
  const [discountType, setDiscountType] = useState<"amount" | "percent">(
    (fullProject.discountType || "amount") as any
  );
  const [agreedPrice, setAgreedPrice] = useState<number>(Number(fullProject.agreedPrice || 0));
  const [saving, setSaving] = useState(false);

  const subtotal = useMemo(() => {
    const projectProducts = fullProject.projectProducts ?? [];
    return projectProducts.reduce((sum: number, pp: any) => sum + (Number(pp.rate) * Number(pp.area) || 0), 0);
  }, [fullProject.projectProducts]);

  const taxAmount = useMemo(() => {
    return (subtotal * Number(taxRate || 0)) / 100;
  }, [subtotal, taxRate]);

  const discountAmount = useMemo(() => {
    if (discountType === "percent") {
      return (subtotal * Number(discount || 0)) / 100;
    }
    return Number(discount || 0);
  }, [subtotal, discount, discountType]);

  const computedAgreedPrice = useMemo(() => {
    return Math.max(0, subtotal + taxAmount - discountAmount);
  }, [subtotal, taxAmount, discountAmount]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const finalPrice = agreedPrice !== undefined ? Number(agreedPrice) : computedAgreedPrice;
      const payload = {
        name: fullProject.name,
        customerId: fullProject.customerId,
        _customerName: fullProject.customer?.name,
        projectDate: fullProject.projectDate,
        status: fullProject.status,
        totalAmount: subtotal,
        tax: Number(taxRate || 0),
        discount: Number(discount || 0),
        discountType,
        agreedPrice: finalPrice,
        projectProducts: (fullProject.projectProducts || []).map((pp: any) => ({
          productId: pp.productId,
          area: Number(pp.area),
          unit: pp.unit,
          rate: Number(pp.rate),
          litresUsed: pp.litresUsed,
        })),
      };

      await apiRequest.update("projects", fullProject.id, payload as any);
      setFullProject((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          tax: Number(taxRate || 0),
          discount: Number(discount || 0),
          discountType,
          agreedPrice: finalPrice,
        };
      });
      updateAllCaches({
        id: fullProject.id,
        agreedPrice: finalPrice,
      });
      toast({
        title: "Quotation Settings Saved",
        description: "Tax, discounts, and agreed price updated successfully.",
      });
    } catch (err: any) {
      toast({
        title: "Save Failed",
        description: err.message || "An error occurred.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-slate-50/40 dark:bg-zinc-900/20 p-5 rounded-xl border border-slate-200/50 dark:border-zinc-800/50 space-y-4">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Tax & Discounts
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-muted-foreground">Tax Rate (%)</span>
              <Input
                type="number"
                min="0"
                max="100"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value === "" ? "" : Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-semibold text-muted-foreground">Discount Value</span>
              <div className="flex gap-1.5">
                <Input
                  type="number"
                  min="0"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value === "" ? "" : Number(e.target.value))}
                  className="flex-1"
                />
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as any)}
                  className="flex h-10 w-20 rounded-lg border border-input bg-background px-2.5 py-2 text-sm focus-visible:outline-none"
                >
                  <option value="amount">₹</option>
                  <option value="percent">%</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-xs font-semibold text-muted-foreground">Final Agreed Price (₹)</span>
            <div className="relative">
              <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                type="number"
                min="0"
                value={agreedPrice}
                onChange={(e) => setAgreedPrice(Number(e.target.value))}
                className="pl-9 font-bold"
              />
            </div>
          </div>
        </div>

        <div className="bg-slate-50/60 dark:bg-zinc-900/40 p-5 rounded-xl border border-slate-200/60 dark:border-zinc-800/50 shadow-sm-soft flex flex-col justify-between">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Charges Summary
            </h3>
            <div className="space-y-2 text-sm border-b border-slate-100 dark:border-zinc-800 pb-3">
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Subtotal (Charges):</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">₹{fmt(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">GST / Tax ({taxRate}%):</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">+ ₹{fmt(taxAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Discount Applied:</span>
                <span className="font-bold text-rose-600 dark:text-rose-400">- ₹{fmt(discountAmount)}</span>
              </div>
            </div>
          </div>
          <div className="pt-4 flex justify-between items-baseline">
            <span className="font-extrabold text-slate-400 text-xs uppercase tracking-widest">Agreed Quote Total</span>
            <span className="text-3xl font-extrabold text-primary flex items-center">
              <IndianRupee className="h-6 w-6 mr-0.5" />
              {fmt(agreedPrice !== undefined ? agreedPrice : computedAgreedPrice)}
            </span>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-zinc-900">
        <Button type="submit" disabled={saving} className="font-bold">
          {saving ? "Saving Quotation..." : "Save Quotation"}
        </Button>
      </div>
    </form>
  );
}

/* ──────────────────────────────────────────────────────── */
/* ── TAB CONTENT: MATERIAL USED & COVERAGE ──────────────── */
/* ──────────────────────────────────────────────────────── */
const getTodayString = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

interface MaterialUsedTabProps {
  projectId: string;
  projectProducts: any[];
  materialLogs: any[];
  setFullProject?: React.Dispatch<React.SetStateAction<any>>;
}

function MaterialUsedTab({ projectId, projectProducts, materialLogs, setFullProject }: MaterialUsedTabProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [selectedPP, setSelectedPP] = useState<any | null>(null);
  const [isAddingLog, setIsAddingLog] = useState(false);
  const [newLogQuantity, setNewLogQuantity] = useState("");
  const [newLogDate, setNewLogDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [isSubmittingLog, setIsSubmittingLog] = useState(false);

  // Log Material Modal (identical pattern to Log Work Dialog Modal)
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const allProductsQuery = useMasterData<Product>("products");
  const allProductsRaw = allProductsQuery.data;
  const allProducts = useMemo(() => (Array.isArray(allProductsRaw) ? allProductsRaw : []), [allProductsRaw]);

  const [logDate, setLogDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [productSearchDisplay, setProductSearchDisplay] = useState("");
  const [logQuantity, setLogQuantity] = useState("");
  const [logRemarks, setLogRemarks] = useState("");
  const [submittingLog, setSubmittingLog] = useState(false);

  const matchedProduct = useMemo(() => {
    return allProducts.find((p) => p.id === selectedProductId);
  }, [allProducts, selectedProductId]);

  // Consolidate project products and site material logs by productId so same materials are merged
  const consolidatedMaterials = useMemo(() => {
    const map = new Map<string, {
      id: string;
      productId: string;
      product: any;
      unit: string;
      area: number;
      rate: number;
      price: number;
      isAllocated: boolean;
    }>();

    // 1. Process all allocated project products, merging same productId entries
    (projectProducts || []).forEach((pp: any) => {
      const pId = pp.productId || pp.product?.id;
      if (!pId) return;
      const existing = map.get(pId);
      const ppArea = Number(pp.area || 0);
      const ppRate = Number(pp.rate ?? pp.product?.price ?? pp.price ?? 0);
      if (existing) {
        existing.area = Number((existing.area + ppArea).toFixed(2));
        if (!existing.product && pp.product) existing.product = pp.product;
      } else {
        const fullProd = pp.product || allProducts.find((p) => p.id === pId);
        map.set(pId, {
          id: pp.id || `merged-${pId}`,
          productId: pId,
          product: fullProd,
          unit: pp.unit || "sq.ft",
          area: ppArea,
          rate: ppRate,
          price: Number(fullProd?.price ?? ppRate),
          isAllocated: true,
        });
      }
    });

    // 2. Also include any materials that have usage logs but weren't in projectProducts
    (materialLogs || []).forEach((log: any) => {
      const pId = log.productId;
      if (!pId) return;
      if (!map.has(pId)) {
        const fullProd = log.product || allProducts.find((p) => p.id === pId);
        map.set(pId, {
          id: `log-only-${pId}`,
          productId: pId,
          product: fullProd,
          unit: "sq.ft",
          area: 0,
          rate: Number(fullProd?.price || 0),
          price: Number(fullProd?.price || 0),
          isAllocated: false,
        });
      }
    });

    return Array.from(map.values());
  }, [projectProducts, materialLogs, allProducts]);

  const unallocatedCount = useMemo(() => {
    return consolidatedMaterials.filter((m) => !m.isAllocated).length;
  }, [consolidatedMaterials]);

  // Material options: site allocated products first, then other catalog products
  const productOptions = useMemo(() => {
    const allocatedProductIds = new Set(
      consolidatedMaterials.map((pp) => pp.productId).filter(Boolean)
    );

    const grouped = new Map<string, Product[]>();
    for (const p of allProducts) {
      const key = (p.name || "").toLowerCase().trim();
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(p);
    }

    const list: { id: string; label: string; isAllocated: boolean; name: string; variants: { id: string; label: string; sublabel?: string }[] }[] = [];
    for (const [_, prods] of grouped.entries()) {
      const isAllocated = prods.some((p) => allocatedProductIds.has(p.id));
      const count = prods.length;
      const countSuffix = count > 1 ? ` (${count} sizes)` : "";
      const allocSuffix = isAllocated ? " (Project)" : "";
      const brandSuffix = prods[0].brand?.name ? ` - ${prods[0].brand.name}` : "";
      list.push({
        id: prods[0].id,
        label: `${prods[0].name}${allocSuffix}${countSuffix}${brandSuffix}`,
        isAllocated,
        name: prods[0].name,
        variants: prods.map((p) => ({
          id: p.id,
          label: p.size || "Standard",
          sublabel: p.price ? `₹${Number(p.price).toLocaleString("en-IN")}/pack` : undefined,
        })),
      });
    }

    list.sort((a, b) => {
      if (a.isAllocated !== b.isAllocated) return a.isAllocated ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    return list.map((item) => ({ id: item.id, label: item.label, variants: item.variants }));
  }, [allProducts, consolidatedMaterials]);

  const selectedProductVariations = useMemo(() => {
    if (!matchedProduct) return [];
    return allProducts.filter(
      (p) => (p.name || "").toLowerCase().trim() === (matchedProduct.name || "").toLowerCase().trim()
    );
  }, [allProducts, matchedProduct]);

  const handleLogMaterialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId) {
      toast({ title: "Product required", description: "Please select a material to log.", variant: "destructive" });
      return;
    }
    const qtyNum = parseFloat(logQuantity);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      toast({ title: "Invalid quantity", description: "Please enter a valid positive quantity.", variant: "destructive" });
      return;
    }

    setSubmittingLog(true);
    try {
      const payload: any = {
        projectId,
        productId: selectedProductId,
        quantity: qtyNum,
        date: new Date(logDate).toISOString(),
      };
      if (logRemarks.trim()) {
        payload.remarks = logRemarks.trim();
      }

      const createdLog = await apiRequest.create<any>("project-material-logs", payload);

      toast({
        title: "Material Log Added",
        description: `Successfully logged ${qtyNum} pack(s) of ${matchedProduct?.name || "material"}.`,
      });

      const fullCreatedLog = {
        ...payload,
        ...(typeof createdLog === "object" ? createdLog : {}),
        product: matchedProduct || createdLog?.product,
      };

      if (setFullProject) {
        setFullProject((prev: any) => {
          if (!prev) return prev;
          return {
            ...prev,
            materialLogs: [fullCreatedLog, ...(prev.materialLogs || [])],
          };
        });
      }

      setSelectedProductId("");
      setProductSearchDisplay("");
      setLogQuantity("");
      setLogRemarks("");
      setIsLogModalOpen(false);
    } catch (err: any) {
      toast({
        title: "Error saving material log",
        description: err.message || "Failed to save material log.",
        variant: "destructive",
      });
    } finally {
      setSubmittingLog(false);
    }
  };

  // Active selected product synced with consolidatedMaterials
  const activePP = useMemo(() => {
    if (!selectedPP) return null;
    return consolidatedMaterials.find((cm) => cm.productId === selectedPP.productId) || selectedPP;
  }, [selectedPP, consolidatedMaterials]);

  // Compute matched logs for selected product, combined per calendar date for frontend display (keep separate in backend)
  const matchedLogs = useMemo(() => {
    if (!activePP) return [];
    return materialLogs.filter((log: any) => log.productId === activePP.productId);
  }, [activePP, materialLogs]);

  const groupedMatchedLogs = useMemo(() => {
    if (!matchedLogs.length) return [];
    const fallbackUnitPrice = Number(activePP?.product?.price ?? activePP?.rate ?? activePP?.price ?? 0);
    const map = new Map<string, {
      dateKey: string;
      date: any;
      totalQuantity: number;
      totalCost: number;
      records: any[];
    }>();

    matchedLogs.forEach((log: any) => {
      const parsed = log.date ? new Date(log.date) : null;
      const dateKey = parsed && !isNaN(parsed.getTime()) ? parsed.toISOString().split("T")[0] : String(log.id);
      const qty = Number(log.quantity || 0);
      const entryUnitPrice = Number(log.price ?? log.rate ?? fallbackUnitPrice ?? 0);
      const cost = qty * entryUnitPrice;

      if (!map.has(dateKey)) {
        map.set(dateKey, {
          dateKey,
          date: log.date,
          totalQuantity: qty,
          totalCost: cost,
          records: [log],
        });
      } else {
        const existing = map.get(dateKey)!;
        existing.totalQuantity += qty;
        existing.totalCost += cost;
        existing.records.push(log);
      }
    });

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime()
    );
  }, [matchedLogs, activePP]);

  // Total cost across all logged materials for this project
  const totalProjectMaterialCost = useMemo(() => {
    return materialLogs.reduce((sum: number, log: any) => {
      const matchPP = consolidatedMaterials.find((pp) => pp.productId === log.productId);
      const unitPrice = Number(matchPP?.product?.price ?? matchPP?.rate ?? matchPP?.price ?? log.product?.price ?? 0);
      return sum + Number(log.quantity || 0) * unitPrice;
    }, 0);
  }, [materialLogs, consolidatedMaterials]);

  const totalLoggedPacks = useMemo(() => {
    return materialLogs.reduce((sum: number, log: any) => sum + Number(log.quantity || 0), 0);
  }, [materialLogs]);

  const totalLoggedLitres = useMemo(() => {
    return materialLogs.reduce((sum: number, log: any) => {
      const matchPP = consolidatedMaterials.find((pp) => pp.productId === log.productId);
      const packSizeL = getProductSizeInLitres(matchPP?.product?.size);
      return sum + Number(log.quantity || 0) * packSizeL;
    }, 0);
  }, [materialLogs, consolidatedMaterials]);

  // Compute metrics for selected product
  const selectedMetrics = useMemo(() => {
    if (!activePP) return null;

    const packSizeL = getProductSizeInLitres(activePP.product?.size);
    const totalPacks = matchedLogs.reduce((sum: number, log: any) => sum + Number(log.quantity || 0), 0);
    const litresNum = totalPacks * packSizeL;

    const unitPrice = Number(activePP.product?.price ?? activePP.rate ?? activePP.price ?? 0);
    const totalCost = totalPacks * unitPrice;

    const coverageSqFtL = activePP.product?.coverageSqFt != null ? Number(activePP.product.coverageSqFt) : 0;
    const coverageRnFtL = activePP.product?.coverageRnFt != null ? Number(activePP.product.coverageRnFt) : 0;

    const actualCoverage = activePP.unit === "sq.ft" ? litresNum * coverageSqFtL : litresNum * coverageRnFtL;
    const designatedArea = Number(activePP.area || 0);

    const isExceeding = actualCoverage > designatedArea && designatedArea > 0;
    const diff = isExceeding ? actualCoverage - designatedArea : 0;

    return {
      packSizeL,
      totalPacks,
      litresNum,
      unitPrice,
      totalCost,
      coverageSqFtL,
      coverageRnFtL,
      actualCoverage,
      designatedArea,
      isExceeding,
      diff,
      coveragePerL: activePP.unit === "sq.ft" ? coverageSqFtL : coverageRnFtL,
    };
  }, [activePP, matchedLogs]);

  const handleAddMaterialLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePP) return;
    const qtyNum = parseFloat(newLogQuantity);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      toast({ title: "Invalid Quantity", description: "Please enter a valid positive quantity.", variant: "destructive" });
      return;
    }

    setIsSubmittingLog(true);
    try {
      const createdLog = await apiRequest.create<any>("project-material-logs", {
        projectId,
        productId: activePP.productId,
        quantity: qtyNum,
        date: new Date(newLogDate).toISOString(),
      });

      toast({ title: "Material Log Added", description: `Added ${qtyNum} pack(s) of ${activePP.product?.name || "material"}.` });

      const fullCreatedLog = {
        projectId,
        productId: activePP.productId,
        quantity: qtyNum,
        date: new Date(newLogDate).toISOString(),
        ...(typeof createdLog === "object" ? createdLog : {}),
        product: activePP.product || createdLog?.product,
      };

      // Update state live
      if (setFullProject) {
        setFullProject((prev: any) => {
          if (!prev) return prev;
          const updatedLogs = [fullCreatedLog, ...(prev.materialLogs || [])];
          return { ...prev, materialLogs: updatedLogs };
        });
      }

      setNewLogQuantity("");
      setIsAddingLog(false);
    } catch (err: any) {
      toast({ title: "Error logging material", description: err.message || "Failed to save log.", variant: "destructive" });
    } finally {
      setIsSubmittingLog(false);
    }
  };

  const handleDeleteLogGroup = async (logIds: string[]) => {
    if (logIds.length === 0) return;
    const msg =
      logIds.length > 1
        ? `Are you sure you want to delete all ${logIds.length} material log entries for this date?`
        : "Are you sure you want to delete this material log entry?";
    if (!window.confirm(msg)) return;
    try {
      await Promise.all(logIds.map((id) => apiRequest.delete("project-material-logs", id)));
      toast({
        title: logIds.length > 1 ? "Logs Removed" : "Log Removed",
        description: logIds.length > 1 ? `${logIds.length} material log entries deleted.` : "Material log entry deleted.",
      });

      const deletedSet = new Set(logIds);
      if (setFullProject) {
        setFullProject((prev: any) => {
          if (!prev) return prev;
          const updatedLogs = (prev.materialLogs || []).filter((l: any) => !deletedSet.has(l.id));
          return { ...prev, materialLogs: updatedLogs };
        });
      }
    } catch (err: any) {
      toast({ title: "Error removing log", description: err.message, variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Package className="h-4.5 w-4.5 text-primary" />
            Material Usage & Coverage
          </h3>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {unallocatedCount > 0 && (
            <Badge variant="outline" className="bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300 border-amber-300 font-bold px-2.5 py-1 text-xs flex items-center gap-1.5 shadow-2xs">
              <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
              <span>{unallocatedCount} Products not in measurement</span>
            </Badge>
          )}
          {isAdmin && totalProjectMaterialCost > 0 && (
            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 border-emerald-200 font-mono font-bold px-3 py-1 text-xs">
              Total Logged: ₹{fmt(totalProjectMaterialCost)}
            </Badge>
          )}
          <Button
            size="sm"
            onClick={() => setIsLogModalOpen(true)}
            className="font-bold h-8 gap-1.5 shadow-sm"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Log Materials</span>
          </Button>
        </div>
      </div>

      {/* Log Material Usage Dialog Modal (card popup matching Log Work button style) */}
      <Dialog open={isLogModalOpen} onOpenChange={setIsLogModalOpen}>
        <DialogContent className="max-w-md bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-xl overflow-visible">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold tracking-tight flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-primary" />
              Log Material Usage
            </DialogTitle>
            <DialogDescription className="sr-only">Record material usage on project site</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleLogMaterialSubmit} className="space-y-4 pt-2 overflow-visible">
            <div className="space-y-1.5 relative overflow-visible">
              <label className="text-[10px] font-extrabold uppercase text-muted-foreground flex items-center justify-between">
                <span>Choose Material *</span>
                <span className="text-[10px] text-muted-foreground font-normal">
                  (Site materials listed first)
                </span>
              </label>
              <SearchableSelect
                value={selectedProductId}
                displayValue={productSearchDisplay}
                options={productOptions}
                placeholder="Search material from catalog or site..."
                createResource="products"
                onCreated={(prod) => {
                  setSelectedProductId(prod.id);
                  setProductSearchDisplay(prod.name);
                }}
                onSearchChange={setProductSearchDisplay}
                onSelect={(id, label) => {
                  const cleanLabel = label.replace(/\s*\(Project\)/, "").replace(/\s*\(.*?sizes?\)/, "").replace(/\s*-.*$/, "").trim();
                  setSelectedProductId(id);
                  setProductSearchDisplay(cleanLabel);
                }}
                onClear={() => {
                  setSelectedProductId("");
                  setProductSearchDisplay("");
                }}
                onEnter={(val) => allProductsQuery.forceServerSearch(val)}
                hasMoreBackend={allProductsQuery.hasNextPage}
                onLoadMore={allProductsQuery.fetchNextPage}
                isLoadingMore={allProductsQuery.isFetchingNextPage}
                isSearching={allProductsQuery.isServerSearching}
                totalCount={allProductsQuery.totalCount}
              />
            </div>

            {matchedProduct && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/60 dark:border-zinc-800 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-100 block">{matchedProduct.name}</span>
                    <span className="text-[10px] text-muted-foreground font-medium">
                      {matchedProduct.size ? `Size: ${matchedProduct.size}` : ""} {matchedProduct.brand?.name ? `• Brand: ${matchedProduct.brand.name}` : ""}
                    </span>
                  </div>
                  {Number(matchedProduct.price || 0) > 0 && (
                    <Badge variant="outline" className="font-mono font-bold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 text-xs">
                      ₹{Number(matchedProduct.price).toLocaleString("en-IN")} / pack
                    </Badge>
                  )}
                </div>

                {selectedProductVariations.length > 1 && (
                  <div className="pt-2 border-t border-slate-200/60 dark:border-zinc-800/80 flex items-center justify-between">
                    <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Pack Size:</span>
                    <select
                      value={selectedProductId}
                      onChange={(e) => setSelectedProductId(e.target.value)}
                      className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      {selectedProductVariations.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.size} (₹{Number(v.price).toLocaleString("en-IN")}/pack)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase text-muted-foreground">
                Quantity Logged (Packs / Units) *
              </label>
              <Input
                type="number"
                step="any"
                min="0.01"
                required
                placeholder="e.g. 5"
                value={logQuantity}
                onChange={(e) => setLogQuantity(e.target.value)}
                className="font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase text-muted-foreground">Log Date *</label>
              <Input
                type="date"
                required
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase text-muted-foreground">Remarks / Notes</label>
              <Input
                placeholder="Optional notes e.g. base coat living room"
                value={logRemarks}
                onChange={(e) => setLogRemarks(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsLogModalOpen(false);
                  setSelectedProductId("");
                  setProductSearchDisplay("");
                  setLogQuantity("");
                  setLogRemarks("");
                }}
                className="h-9 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submittingLog || !selectedProductId || !logQuantity}
                className="h-9 text-xs font-bold shadow"
              >
                {submittingLog ? "Saving Log..." : "Log Material"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mobile & Tablet Cards View (< lg) */}
      <div className="space-y-3 lg:hidden">
        {consolidatedMaterials.length === 0 ? (
          <Card className="p-6 text-center text-xs text-muted-foreground italic border border-slate-200/80 dark:border-zinc-800/80">
            No materials allocated or logged for this project yet.
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {consolidatedMaterials.map((pp) => {
              const loggedProducts = materialLogs.filter((log: any) => log.productId === pp.productId);
              const packSizeL = getProductSizeInLitres(pp.product?.size);
              const totalPacks = loggedProducts.reduce((sum: number, log: any) => sum + Number(log.quantity || 0), 0);
              const litresNum = totalPacks * packSizeL;
              const unitPrice = Number(pp.product?.price ?? pp.rate ?? pp.price ?? 0);
              const totalCost = totalPacks * unitPrice;
              const coverageSqFtL = pp.product?.coverageSqFt != null ? Number(pp.product.coverageSqFt) : 0;
              const coverageRnFtL = pp.product?.coverageRnFt != null ? Number(pp.product.coverageRnFt) : 0;
              const actualCoverage = pp.unit === "sq.ft" ? litresNum * coverageSqFtL : litresNum * coverageRnFtL;
              const designatedArea = Number(pp.area);
              const isExceeding = actualCoverage > designatedArea && designatedArea > 0;
              const diff = isExceeding ? actualCoverage - designatedArea : 0;
              const isUnallocated = !pp.isAllocated;

              return (
                <Card
                  key={`mobile-${pp.id}`}
                  onClick={() => {
                    setSelectedPP(pp);
                    setIsAddingLog(false);
                  }}
                  className={`p-3.5 cursor-pointer transition-colors space-y-2.5 border ${
                    isUnallocated
                      ? "bg-amber-50/60 dark:bg-amber-950/20 border-amber-300/70 dark:border-amber-800/50 border-l-4 border-l-amber-500"
                      : "bg-card border-slate-200/80 dark:border-zinc-800/80 hover:bg-slate-50 dark:hover:bg-zinc-900/60"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className={`text-sm font-bold leading-snug break-words ${isUnallocated ? "text-amber-950 dark:text-amber-100" : "text-foreground"}`}>
                        {pp.product?.name || "Paint Product"}
                      </p>
                      {pp.product?.brand?.name && (
                        <p className="text-[11px] text-muted-foreground font-medium">
                          Brand: {pp.product.brand.name}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isUnallocated && (
                      <Badge className="text-[10px] py-0.5 px-2 font-bold uppercase bg-amber-500 text-white whitespace-nowrap flex items-center gap-1 rounded-md">
                        <AlertCircle className="h-2.5 w-2.5 shrink-0" />
                        Products not in measurement
                      </Badge>
                    )}
                    {isUnallocated ? (
                      <Badge
                        variant="outline"
                        className="bg-amber-100/80 text-amber-900 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700 font-bold text-[10px] whitespace-nowrap flex items-center gap-1"
                      >
                        <AlertCircle className="h-2.5 w-2.5 text-amber-600 shrink-0" />
                        Unplanned Extra
                      </Badge>
                    ) : litresNum === 0 && totalPacks === 0 ? (
                      <Badge variant="outline" className="bg-slate-50 dark:bg-zinc-900 text-slate-400 text-[10px] whitespace-nowrap">
                        No Usage Logged
                      </Badge>
                    ) : designatedArea === 0 ? (
                      <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/20 dark:text-sky-400 text-[10px] whitespace-nowrap">
                        Logged on Site
                      </Badge>
                    ) : isExceeding ? (
                      <Badge
                        variant="outline"
                        className="bg-red-50 text-red-700 border-red-200 dark:bg-red-950/20 dark:text-red-400 text-[10px] whitespace-nowrap flex items-center gap-1"
                      >
                        <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                        Exceeding by {fmt(diff)} {pp.unit}
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 text-[10px] whitespace-nowrap"
                      >
                        Within Limits
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-border/50 text-xs">
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Quantity Logged</span>
                      <span className="font-bold text-foreground">
                        {totalPacks} Pack{totalPacks !== 1 ? "s" : ""}
                        {litresNum > 0 && (
                          <span className="text-[11px] text-muted-foreground font-normal ml-1">({fmt(litresNum)} L)</span>
                        )}
                      </span>
                      <span className="text-[10px] text-muted-foreground block">
                        {loggedProducts.length} log entr{loggedProducts.length === 1 ? "y" : "ies"}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Coverage</span>
                      <span className="font-bold text-foreground">{fmt(actualCoverage)}</span>{" "}
                      <span className="text-[10px] text-muted-foreground">{pp.unit}</span>
                    </div>

                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Area</span>
                      {isUnallocated ? (
                        <span className="text-amber-700 dark:text-amber-400 font-bold">
                          Unplanned <span className="text-[10px] text-muted-foreground font-normal">(0 {pp.unit})</span>
                        </span>
                      ) : designatedArea > 0 ? (
                        <span className="font-semibold text-foreground">{fmt(pp.area)} {pp.unit}</span>
                      ) : (
                        <span className="text-muted-foreground italic">Unspecified</span>
                      )}
                    </div>

                    {isAdmin && (
                      <div>
                        <span className="text-[10px] text-muted-foreground uppercase font-semibold block">Total Cost</span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {totalCost > 0 ? `₹${fmt(totalCost)}` : "—"}
                        </span>
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
            </div>

            <Card className="p-3.5 bg-slate-50/90 dark:bg-zinc-900/90 border border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground block">Total Logged</span>
                <span className="text-xs font-bold text-foreground">
                  {totalLoggedPacks} Pack{totalLoggedPacks !== 1 ? "s" : ""}
                  {totalLoggedLitres > 0 && (
                    <span className="text-muted-foreground font-normal ml-1">({fmt(totalLoggedLitres)} L)</span>
                  )}
                </span>
              </div>
              {isAdmin && (
                <div className="text-right">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground block">Total Cost</span>
                  <span className="font-mono font-extrabold text-sm text-emerald-600 dark:text-emerald-400">
                    ₹{fmt(totalProjectMaterialCost)}
                  </span>
                </div>
              )}
            </Card>
          </>
        )}
      </div>

      {/* Desktop Table View (>= lg) */}
      <Card className="hidden lg:block border border-slate-200/80 dark:border-zinc-800/80 shadow-sm overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50 dark:bg-zinc-900/50">
              <TableHead>Product</TableHead>
              <TableHead>Quantity Logged</TableHead>
              <TableHead>Coverage</TableHead>
              <TableHead>Area</TableHead>
              <TableHead>Status</TableHead>
              {isAdmin && <TableHead className="text-right">Total Cost</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {consolidatedMaterials.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 6 : 5} className="text-center py-8 text-xs text-muted-foreground italic">
                  No materials allocated or logged for this project yet.
                </TableCell>
              </TableRow>
            ) : (
              consolidatedMaterials.map((pp) => {
              const loggedProducts = materialLogs.filter((log: any) => log.productId === pp.productId);
              const packSizeL = getProductSizeInLitres(pp.product?.size);
              const totalPacks = loggedProducts.reduce((sum: number, log: any) => sum + Number(log.quantity || 0), 0);
              const litresNum = totalPacks * packSizeL;

              const unitPrice = Number(pp.product?.price ?? pp.rate ?? pp.price ?? 0);
              const totalCost = totalPacks * unitPrice;

              const coverageSqFtL = pp.product?.coverageSqFt != null ? Number(pp.product.coverageSqFt) : 0;
              const coverageRnFtL = pp.product?.coverageRnFt != null ? Number(pp.product.coverageRnFt) : 0;

              const actualCoverage = pp.unit === "sq.ft" ? litresNum * coverageSqFtL : litresNum * coverageRnFtL;
              const designatedArea = Number(pp.area);

              const isExceeding = actualCoverage > designatedArea && designatedArea > 0;
              const diff = isExceeding ? actualCoverage - designatedArea : 0;
              const isUnallocated = !pp.isAllocated;

              return (
                <TableRow
                  key={pp.id}
                  onClick={() => {
                    setSelectedPP(pp);
                    setIsAddingLog(false);
                  }}
                  className={`cursor-pointer transition-colors group ${
                    isUnallocated
                      ? "bg-amber-50/60 dark:bg-amber-950/20 hover:bg-amber-100/70 dark:hover:bg-amber-950/40 border-l-4 border-l-amber-500"
                      : "hover:bg-slate-50 dark:hover:bg-zinc-900/60"
                  }`}
                >
                  {/* 1. Product */}
                  <TableCell className="font-semibold text-slate-900 dark:text-slate-100">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={isUnallocated ? "text-amber-950 dark:text-amber-100 font-bold" : ""}>
                            {pp.product?.name || "Paint Product"}
                          </span>
                          {isUnallocated && (
                            <Badge className="text-[10px] py-0.5 px-2 font-bold uppercase bg-amber-500 hover:bg-amber-600 text-white shadow-2xs flex items-center gap-1 whitespace-nowrap">
                              <AlertCircle className="h-2.5 w-2.5 shrink-0" />
                              Products not in measurement
                            </Badge>
                          )}
                        </div>
                        {pp.product?.brand?.name && (
                          <span className="text-[10px] text-muted-foreground font-medium block">
                            Brand: {pp.product.brand.name}
                          </span>
                        )}
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-primary transition-colors shrink-0 ml-2" />
                    </div>
                  </TableCell>

                  {/* 2. Quantity Logged */}
                  <TableCell className="font-bold text-xs text-slate-900 dark:text-slate-100">
                    {totalPacks} Pack{totalPacks !== 1 ? "s" : ""}
                    {litresNum > 0 && (
                      <span className="text-[11px] text-muted-foreground font-normal ml-1">
                        ({fmt(litresNum)} L)
                      </span>
                    )}
                    <span className="text-[10px] text-muted-foreground block font-normal">
                      {loggedProducts.length} log entr{loggedProducts.length === 1 ? "y" : "ies"}
                    </span>
                  </TableCell>

                  {/* 3. Coverage */}
                  <TableCell>
                    <span className="font-bold text-xs text-slate-900 dark:text-slate-100">{fmt(actualCoverage)}</span>
                    <span className="text-[10px] text-muted-foreground ml-1">{pp.unit}</span>
                  </TableCell>

                  {/* 4. Area */}
                  <TableCell className="font-medium text-xs">
                    {isUnallocated ? (
                      <div className="flex flex-col">
                        <span className="text-amber-700 dark:text-amber-400 font-bold text-xs flex items-center gap-1">
                          <AlertCircle className="h-3 w-3 text-amber-500 shrink-0" />
                          Unplanned
                        </span>
                        <span className="text-[10px] text-muted-foreground font-normal">
                          0 {pp.unit} allocated
                        </span>
                      </div>
                    ) : designatedArea > 0 ? (
                      `${fmt(pp.area)} ${pp.unit}`
                    ) : (
                      <span className="text-muted-foreground italic text-xs">Unspecified</span>
                    )}
                  </TableCell>

                  {/* 5. Status */}
                  <TableCell>
                    {isUnallocated ? (
                      <Badge
                        variant="outline"
                        className="bg-amber-100/80 text-amber-900 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700 font-bold text-xs flex items-center gap-1 w-fit"
                      >
                        <AlertCircle className="h-3 w-3 text-amber-600 shrink-0" />
                        Unplanned Extra
                      </Badge>
                    ) : litresNum === 0 && totalPacks === 0 ? (
                      <Badge variant="outline" className="bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-800">
                        No Usage Logged
                      </Badge>
                    ) : designatedArea === 0 ? (
                      <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/20 dark:text-sky-400">
                        Logged on Site
                      </Badge>
                    ) : isExceeding ? (
                      <Badge
                        variant="outline"
                        className="bg-red-50 text-red-700 border-red-200 dark:bg-red-950/20 dark:text-red-400 flex items-center gap-1.5 w-fit"
                      >
                        <AlertTriangle className="h-3 w-3" />
                        Exceeding by {fmt(diff)} {pp.unit}
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400"
                      >
                        Within Limits
                      </Badge>
                    )}
                  </TableCell>

                  {/* 6. Total Cost */}
                  {isAdmin && (
                    <TableCell className="text-right font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400">
                      {totalCost > 0 ? `₹${fmt(totalCost)}` : "—"}
                    </TableCell>
                  )}
                </TableRow>
              );
            }))}
          </TableBody>
          <TableFooter className="bg-slate-50/90 dark:bg-zinc-900/90 border-t-2 border-slate-200 dark:border-zinc-800">
            <TableRow className="hover:bg-transparent">
              <TableCell className="font-extrabold text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200 py-3.5">
                Total
              </TableCell>
              <TableCell className="font-bold text-xs text-slate-800 dark:text-slate-200 py-3.5">
                {totalLoggedPacks} Pack{totalLoggedPacks !== 1 ? "s" : ""}
                {totalLoggedLitres > 0 && (
                  <span className="text-muted-foreground font-normal ml-1">
                    ({fmt(totalLoggedLitres)} L)
                  </span>
                )}
              </TableCell>
              <TableCell colSpan={3} className="py-3.5" />
              {isAdmin ? (
                <TableCell className="text-right font-mono font-extrabold text-sm text-emerald-600 dark:text-emerald-400 py-3.5">
                  ₹{fmt(totalProjectMaterialCost)}
                </TableCell>
              ) : (<TableCell className="py-3.5" />)}
            </TableRow>
          </TableFooter>
        </Table>
      </Card>

      {/* Detailed Material Usage Dialog */}
      <Dialog open={Boolean(selectedPP)} onOpenChange={(open) => !open && setSelectedPP(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col p-0 gap-0 border-slate-200 dark:border-zinc-800">
          <DialogHeader className="p-4 sm:p-5 border-b bg-slate-50/80 dark:bg-zinc-900/80">
            <div className="flex items-start justify-between gap-4">
              <div>
                <DialogTitle className="text-lg font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100 flex-wrap">
                  <Package className="h-5 w-5 text-primary" />
                  <span>{activePP?.product?.name || "Product Material Logs"}</span>
                  {activePP && !activePP.isAllocated && (
                    <Badge className="text-[10px] py-0.5 px-2 font-bold uppercase bg-amber-500 hover:bg-amber-600 text-white shadow-2xs flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      Products not in measurement
                    </Badge>
                  )}
                </DialogTitle>
                <DialogDescription className="sr-only">Detailed breakdown of material usage</DialogDescription>
                <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted-foreground font-medium">
                  {activePP?.product?.brand?.name && (
                    <Badge variant="outline" className="text-[10px] bg-white dark:bg-zinc-950">
                      Brand: {activePP.product.brand.name}
                    </Badge>
                  )}
                  {/* Category badge disabled - see Paints/SPEC_PRODUCT_CATEGORY.md
                  {activePP?.product?.category && (
                    <Badge variant="outline" className="text-[10px] bg-white dark:bg-zinc-950">
                      Category: {activePP.product.category}
                    </Badge>
                  )}
                  */}
                  {activePP?.product?.size && (
                    <Badge variant="outline" className="text-[10px] bg-white dark:bg-zinc-950">
                      Pack Size: {activePP.product.size}
                    </Badge>
                  )}
                  {selectedMetrics && selectedMetrics.unitPrice > 0 && (
                    <Badge variant="outline" className="text-[10px] bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border-emerald-200">
                      Unit Price: ₹{fmt(selectedMetrics.unitPrice)}
                    </Badge>
                  )}
                </div>
              </div>

              {activePP && selectedMetrics && (
                <Button
                  size="sm"
                  variant={isAddingLog ? "outline" : "default"}
                  onClick={() => setIsAddingLog((prev) => !prev)}
                  className="font-bold shrink-0 h-9 gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  <span>{isAddingLog ? "Cancel Logging" : "Log Material"}</span>
                </Button>
              )}
            </div>

            {/* Inline Add Material Log Form */}
            {isAddingLog && activePP && (
              <form onSubmit={handleAddMaterialLog} className="mt-4 p-3.5 bg-white dark:bg-zinc-950 rounded-xl border border-slate-200 dark:border-zinc-800 space-y-3">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Plus className="h-3.5 w-3.5 text-primary" />
                  Add Usage Log Entry for {activePP.product?.name}
                </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Log Date *</label>
                        <Input
                          type="date"
                          max={getTodayString()}
                          value={newLogDate}
                          onChange={(e) => setNewLogDate(e.target.value)}
                          className="h-9 text-xs"
                          required
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">Quantity (Packs/Buckets) *</label>
                        <Input
                          type="number"
                          step="any"
                          min="0.1"
                          placeholder="e.g. 2"
                          value={newLogQuantity}
                          onChange={(e) => setNewLogQuantity(e.target.value)}
                          className="h-9 text-xs font-semibold"
                          required
                        />
                      </div>

                      <div className="flex items-end">
                        <Button type="submit" disabled={isSubmittingLog} className="h-9 w-full font-bold text-xs">
                          {isSubmittingLog ? "Saving..." : "Save Material Log"}
                        </Button>
                      </div>
                    </div>
                  </form>
                )}
              </DialogHeader>

              {/* Modal Body with KPI Cards & Logs Table */}
              {!activePP || !selectedMetrics ? (
                <div className="p-8 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span>Loading material details...</span>
                </div>
              ) : (
                <div className="p-4 sm:p-5 overflow-y-auto max-h-[60vh] space-y-5">
                  {!activePP.isAllocated && (
                  <div className="flex items-start gap-3 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs shadow-2xs">
                    <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block text-sm mb-0.5">Unplanned Site Material</span>
                      This material was logged directly during site operations, but was not included in the pre-selected products configured for this project. Its planned area is 0, and all logged usage represents unplanned extra material.
                    </div>
                  </div>
                )}
                {/* Metric Summary Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 shadow-2xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Designated Area</span>
                    <span className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-1 block">
                      {activePP.area > 0 ? `${fmt(activePP.area)} ${activePP.unit}` : "Unspecified"}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 shadow-2xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Total Volume Logged</span>
                    <span className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-1 block">
                      {fmt(selectedMetrics.litresNum)} L
                    </span>
                    <span className="text-[10px] text-slate-500 font-medium">({selectedMetrics.totalPacks} Packs)</span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 shadow-2xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Est. Coverage Achieved</span>
                    <span className="text-base font-extrabold text-slate-900 dark:text-slate-100 mt-1 block">
                      {fmt(selectedMetrics.actualCoverage)} {activePP.unit}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 shadow-2xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Total Material Cost</span>
                    <span className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 block">
                      ₹{fmt(selectedMetrics.totalCost)}
                    </span>
                    <span className="text-[10px] text-slate-500 font-medium">
                      {selectedMetrics.unitPrice > 0 ? `@ ₹${fmt(selectedMetrics.unitPrice)}/pack` : "Price not set"}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 shadow-2xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">Usage Status</span>
                    <div className="mt-1">
                      {selectedMetrics.litresNum === 0 ? (
                        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mt-1">
                          No Usage Logged
                        </span>
                      ) : activePP.area === 0 ? (
                        <span className="text-xs font-bold text-sky-600 dark:text-sky-400 block mt-1">
                          Logged on Site
                        </span>
                      ) : selectedMetrics.isExceeding ? (
                        <span className="text-xs font-bold text-rose-600 dark:text-rose-400 block mt-1">
                          Exceeding by {fmt(selectedMetrics.diff)} {activePP.unit}
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block mt-1">
                          Within Limits
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Detailed Logs List */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b pb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <ClipboardList className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                      Material Usage Log Entries ({matchedLogs.length})
                    </h4>
                  </div>

                  {matchedLogs.length === 0 ? (
                    <div className="py-12 text-center text-xs text-muted-foreground italic border border-dashed rounded-xl p-6 flex flex-col items-center gap-2">
                      <Package className="h-8 w-8 text-slate-300 dark:text-zinc-700" />
                      <span>No material logs recorded for {activePP.product?.name} yet.</span>
                      <Button size="sm" variant="outline" onClick={() => setIsAddingLog(true)} className="mt-1 font-bold text-xs">
                        + Add First Log Entry
                      </Button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200 dark:border-zinc-800 overflow-hidden">
                      <Table>
                        <TableHeader className="bg-slate-50 dark:bg-zinc-900/60">
                          <TableRow>
                            <TableHead className="text-xs">Log Date</TableHead>
                            <TableHead className="text-xs">Packs Logged</TableHead>
                            <TableHead className="text-xs">Volume (Litres)</TableHead>
                            <TableHead className="text-xs">Coverage Contribution</TableHead>
                            {isAdmin && <TableHead className="text-xs text-right">Cost</TableHead>}
                            <TableHead className="text-xs text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {groupedMatchedLogs.map((group) => {
                            const entryLitres = group.totalQuantity * selectedMetrics.packSizeL;
                            const entryCoverage = entryLitres * selectedMetrics.coveragePerL;
                            const entryCost = group.totalCost;

                            return (
                              <TableRow key={group.dateKey}>
                                <TableCell className="font-mono text-xs font-semibold">
                                  <div className="flex items-center gap-1.5">
                                    <span>{formatDate(group.date)}</span>
                                    {group.records.length > 1 && (
                                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 font-bold">
                                        {group.records.length} logs
                                      </Badge>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell className="font-bold text-xs text-slate-900 dark:text-slate-100">
                                  {group.totalQuantity} Pack{group.totalQuantity !== 1 ? "s" : ""}
                                </TableCell>
                                <TableCell className="font-semibold text-xs text-slate-900 dark:text-slate-100">
                                  {fmt(entryLitres)} L
                                </TableCell>
                                <TableCell className="font-semibold text-xs">
                                  +{fmt(entryCoverage)} {activePP.unit}
                                </TableCell>
                                {isAdmin && (
                                  <TableCell className="text-right font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400">
                                    {entryCost > 0 ? `₹${fmt(entryCost)}` : "—"}
                                  </TableCell>
                                )}
                                <TableCell className="text-right">
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => handleDeleteLogGroup(group.records.map((r: any) => r.id))}
                                    className="h-7 w-7 text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                                    title={group.records.length > 1 ? `Delete all ${group.records.length} logs for this date` : "Delete material log"}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                        <TableFooter className="bg-slate-50/90 dark:bg-zinc-900/90 border-t border-slate-200 dark:border-zinc-800">
                          <TableRow className="hover:bg-transparent">
                            <TableCell colSpan={isAdmin ? 4 : 3} className="font-extrabold text-xs uppercase tracking-wider text-slate-700 dark:text-slate-300 py-3">
                              {isAdmin ? `Total Cost for ${activePP.product?.name || "Material"}` : "Logged Records"}
                            </TableCell>
                            {isAdmin && (
                              <TableCell className="text-right font-mono font-extrabold text-xs text-emerald-600 dark:text-emerald-400 py-3">
                                ₹{fmt(selectedMetrics.totalCost)}
                              </TableCell>
                            )}
                            <TableCell />
                          </TableRow>
                        </TableFooter>
                      </Table>
                    </div>
                  )}
                </div>
              </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ──────────────────────────────────────────────────────── */
/* ── TAB CONTENT: MEASUREMENTS Read Only ────────────────── */
/* ──────────────────────────────────────────────────────── */
function MeasurementsTab({
  projectProducts,
  onEdit,
}: {
  projectProducts: any[];
  onEdit?: () => void;
}) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const consolidatedMeasurements = useMemo(() => {
    const map = new Map<string, any>();
    (projectProducts || []).forEach((pp) => {
      const pId = pp.productId || pp.product?.id;
      if (!pId) return;
      const area = Number(pp.area || 0);
      const rate = Number(pp.rate || 0);
      const rowTotal = area * rate;
      if (map.has(pId)) {
        const existing = map.get(pId);
        existing.area = Number((existing.area + area).toFixed(2));
        existing.total = Number((existing.total + rowTotal).toFixed(2));
        if (existing.area > 0) {
          existing.rate = Number((existing.total / existing.area).toFixed(2));
        }
      } else {
        map.set(pId, { ...pp, area, rate, total: Number(rowTotal.toFixed(2)) });
      }
    });
    return Array.from(map.values());
  }, [projectProducts]);

  const grandTotal = useMemo(
    () => consolidatedMeasurements.reduce((sum, pp) => sum + Number(pp.total || 0), 0),
    [consolidatedMeasurements]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h3 className={TYPOGRAPHY.subHeading}>Measurements</h3>
        {onEdit && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onEdit}
            title="Edit in Measurements"
            className="h-7 w-7 rounded-full text-muted-foreground hover:text-primary hover:bg-primary/10"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>

      <Card className="border border-slate-200/80 dark:border-zinc-800/80 shadow-sm max-w-3xl">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              {/* Category column disabled - see Paints/SPEC_PRODUCT_CATEGORY.md
              <TableHead>Category</TableHead>
              */}
              <TableHead className="text-right">Area Size</TableHead>
              {isAdmin && <TableHead className="text-right">Rate</TableHead>}
              {isAdmin && <TableHead className="text-right">Total</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {consolidatedMeasurements.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 4 : 2} className="text-center py-6 text-xs text-muted-foreground italic">
                  No product measurements allocated yet.
                </TableCell>
              </TableRow>
            ) : (
              consolidatedMeasurements.map((pp) => (
                <TableRow key={pp.id || pp.productId}>
                  <TableCell className="font-semibold">{pp.product?.name || "Product"}</TableCell>
                  {/* Category cell disabled - see Paints/SPEC_PRODUCT_CATEGORY.md
                  <TableCell className="capitalize text-sm font-medium text-muted-foreground">
                    {pp.product?.category || "—"}
                  </TableCell>
                  */}
                  <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200">
                    {fmt(pp.area)} {pp.unit}
                  </TableCell>
                  {isAdmin && (
                    <TableCell className="text-right font-medium text-muted-foreground">
                      ₹{fmt(pp.rate)}/{pp.unit}
                    </TableCell>
                  )}
                  {isAdmin && (
                    <TableCell className="text-right font-bold text-slate-900 dark:text-slate-100">
                      ₹{fmt(pp.total)}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
          {isAdmin && consolidatedMeasurements.length > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3} className="text-right font-bold text-xs uppercase tracking-wider text-muted-foreground">
                  Total
                </TableCell>
                <TableCell className="text-right font-extrabold text-primary">
                  ₹{fmt(grandTotal)}
                </TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </Card>
    </div>
  );
}

/* ──────────────────────────────────────────────────────── */
/* ── TAB CONTENT: LABOUR CREW ATTENDANCE & WAGES ───────── */
/* ──────────────────────────────────────────────────────── */
interface LabourCrewTabProps {
  attendance: LabourAttendance[];
  onSelectLabour?: (labour: any) => void;
}

function LabourCrewTab({ attendance, onSelectLabour }: LabourCrewTabProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  // Aggregate attendance data: Group by worker
  const aggregatedLabour = useMemo(() => {
    const map: Record<string, { labour: any; name: string; paymentPerDay: number; daysValueSum: number; phone: string }> = {};

    attendance.forEach((att) => {
      const labourId = att.labourId;
      const lName = att.labour?.name || "Unknown Crew";
      const paymentRate = Number(att.labour?.paymentPerDay || 0);
      const phoneNum = att.labour?.phonenumber || "—";
      const val = Number(att.workDayValue ?? 1.0);
      
      const parsedDate = new Date(att.date);
      if (isNaN(parsedDate.getTime())) return;

      if (!map[labourId]) {
        map[labourId] = {
          labour: {
            id: labourId,
            name: lName,
            paymentPerDay: paymentRate,
            phonenumber: phoneNum !== "—" ? phoneNum : null,
            type: (att.labour as any)?.type || "WEEKLY",
            createdAt: (att.labour as any)?.createdAt || new Date(),
            ...(att.labour || {}),
          },
          name: lName,
          paymentPerDay: paymentRate,
          daysValueSum: 0,
          phone: phoneNum,
        };
      }
      map[labourId].daysValueSum += val;
    });

    return Object.entries(map).map(([id, item]) => ({
      id,
      labour: item.labour,
      name: item.name,
      paymentPerDay: item.paymentPerDay,
      daysPresentCount: item.daysValueSum,
      totalWages: item.daysValueSum * item.paymentPerDay,
      phone: item.phone,
    }));
  }, [attendance]);

  const totalLabourWages = useMemo(() => {
    return aggregatedLabour.reduce((sum, item) => sum + item.totalWages, 0);
  }, [aggregatedLabour]);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Labour Attendance</h3>
      </div>

      {aggregatedLabour.length === 0 ? (
        <Card className="p-8 text-center border border-dashed text-muted-foreground">
          <Hammer className="h-10 w-10 mx-auto text-slate-300 mb-2" />
          <h4 className="font-bold">No Attendance History Marked</h4>
          <p className="text-xs max-w-sm mx-auto mt-1">Open the daily attendance ledger in sidebar menu, select this project site, and add crew logs.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <Card className="lg:col-span-2 border border-slate-200/80 dark:border-zinc-800/80 shadow-sm">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Labour Name</TableHead>
                  <TableHead>Contact Phone</TableHead>
                  {isAdmin && <TableHead>Wages / Day</TableHead>}
                  <TableHead>Days Present</TableHead>
                  {isAdmin && <TableHead className="text-right">Total Wages</TableHead>}
                  <TableHead className="w-8"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {aggregatedLabour.map((item) => (
                  <TableRow
                    key={item.id}
                    onClick={() => onSelectLabour?.(item.labour)}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-900/60 transition-colors group"
                  >
                    <TableCell className="font-semibold text-slate-900 dark:text-slate-100">
                      {item.name}
                    </TableCell>
                    <TableCell className="text-slate-500 text-xs font-mono">{item.phone}</TableCell>
                    {isAdmin && <TableCell>₹{fmt(item.paymentPerDay)}</TableCell>}
                    <TableCell>
                      <Badge variant="secondary" className="font-bold px-2 py-0.5 rounded-full">
                        {item.daysPresentCount} days
                      </Badge>
                    </TableCell>
                    {isAdmin && (
                      <TableCell className="text-right font-bold text-slate-800 dark:text-slate-200">
                        ₹{fmt(item.totalWages)}
                      </TableCell>
                    )}
                    <TableCell className="text-right">
                      <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-primary transition-colors shrink-0 ml-auto" />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          {isAdmin && (
          <Card className="bg-slate-50/50 dark:bg-zinc-900/30 border border-slate-200/60 dark:border-zinc-800/50 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 text-primary">
              <Hammer className="h-5 w-5" />
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Cost Summary</h3>
            </div>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Active Crew Members:</span>
                <span className="font-bold">{aggregatedLabour.length} workers</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Attendance Days:</span>
                <span className="font-bold">
                  {aggregatedLabour.reduce((sum, item) => sum + item.daysPresentCount, 0)} present marks
                </span>
              </div>
            </div>
            <div className="border-t border-slate-200 dark:border-zinc-800 pt-3 flex justify-between items-baseline">
              <span className="text-xs font-semibold text-slate-500">Total Wages</span>
              <span className="text-2xl font-extrabold text-rose-600 dark:text-rose-400">
                ₹{fmt(totalLabourWages)}
              </span>
            </div>
          </Card>
          )}
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────── */
/* ── TAB CONTENT: CUSTOMER PAYMENTS ────────────────────── */
/* ──────────────────────────────────────────────────────── */
interface CustomerPaymentsTabProps {
  fullProject: any;
  setFullProject: React.Dispatch<React.SetStateAction<any | null>>;
  updateAllCaches: (updatedItem: any) => void;
}

function CustomerPaymentsTab({ fullProject, setFullProject, updateAllCaches }: CustomerPaymentsTabProps) {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid positive payment amount.",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        projectId: fullProject.id,
        amount: numericAmount,
        type: "INCOMING" as const,
        paymentMode,
        paymentDate: new Date(paymentDate).toISOString(),
        remarks: remarks.trim() || null,
      };

      const res = await apiRequest.create<any>("project-payments", payload);

      // Update local fullProject state
      setFullProject((prev: any) => {
        if (!prev) return prev;
        const newPayments = [res, ...(prev.projectPayments || [])];
        const newPaid = Number(prev.paid || 0) + Number(res.amount || 0);
        return {
          ...prev,
          paid: newPaid,
          projectPayments: newPayments
        };
      });

      // Update projects list cache
      updateAllCaches({
        id: fullProject.id,
        paid: Number(fullProject.paid || 0) + Number(res.amount || 0)
      });

      toast({
        title: "Payment Recorded",
        description: `Recorded incoming payment of ₹${numericAmount.toLocaleString("en-IN")}.`,
      });
      
      // Reset form
      setAmount("");
      setRemarks("");
      setPaymentMode("CASH");
      setPaymentDate(new Date().toISOString().split("T")[0]);
      setIsModalOpen(false);
    } catch (err: any) {
      toast({
        title: "Recording Failed",
        description: err.message || "Could not record payment.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeletePayment = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this payment record?")) return;

    try {
      const targetPayment = (fullProject.projectPayments || []).find((p: any) => p.id === id);
      const subAmount = targetPayment ? Number(targetPayment.amount || 0) : 0;

      await apiRequest.delete("project-payments", id);

      // Update local fullProject state
      setFullProject((prev: any) => {
        if (!prev) return prev;
        const newPayments = (prev.projectPayments || []).filter((p: any) => p.id !== id);
        const newPaid = Math.max(0, Number(prev.paid || 0) - subAmount);
        return {
          ...prev,
          paid: newPaid,
          projectPayments: newPayments
        };
      });

      // Update projects list cache
      updateAllCaches({
        id: fullProject.id,
        paid: Math.max(0, Number(fullProject.paid || 0) - subAmount)
      });

      toast({
        title: "Payment Deleted",
        description: "Project payment record deleted successfully.",
      });
    } catch (err: any) {
      toast({
        title: "Delete Failed",
        description: err.message || "Could not delete payment.",
        variant: "destructive",
      });
    }
  };

  const dueBalance = Math.max(0, Number(fullProject.agreedPrice || fullProject.totalAmount) - Number(fullProject.paid || 0));
  const paymentsList = fullProject.projectPayments || [];

  return (
    <div className="space-y-4">
      {/* Financial Summary Header */}
      <div className="flex justify-between items-center">
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Customer Payments</h3>
        <Button size="sm" className="font-bold h-8" onClick={() => setIsModalOpen(true)}>
          <Plus className="h-3.5 w-3.5 mr-1.5" />
          Record Payment
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border border-border/60 bg-muted/20 rounded-xl p-4">
        <div className="space-y-0.5">
          <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Agreed Contract Price</span>
          <p className="text-sm font-extrabold text-foreground">₹{fmt(fullProject.agreedPrice || fullProject.totalAmount)}</p>
        </div>
        <div className="space-y-0.5">
          <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Total Received</span>
          <p className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">₹{fmt(fullProject.paid || 0)}</p>
        </div>
        <div className="space-y-0.5">
          <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Due Outstanding</span>
          <p className={`text-sm font-extrabold ${dueBalance > 0 ? "text-rose-600" : "text-emerald-600"}`}>₹{fmt(dueBalance)}</p>
        </div>
      </div>

      <div className="w-full">
        {/* Payments Ledger Table */}
        <Card className="border border-border/80 bg-card rounded-xl overflow-hidden shadow-sm-soft">
          <h4 className="text-xs font-extrabold uppercase text-muted-foreground tracking-wider p-4 border-b border-border/80 flex items-center gap-1.5 bg-muted/20">
            <ClipboardList className="h-4 w-4 text-emerald-500" />
            Project Payment History ({paymentsList.length})
          </h4>

          {paymentsList.length === 0 ? (
            <p className="text-xs text-muted-foreground italic text-center py-12">
              No payments recorded for this project yet.
            </p>
          ) : (
            <div className="w-full overflow-x-auto no-scrollbar">
              <Table className="text-xs min-w-max">
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead className="h-9 px-3">Date</TableHead>
                    <TableHead className="h-9 px-3 text-right">Amount</TableHead>
                    <TableHead className="h-9 px-3 text-center">Mode</TableHead>
                    <TableHead className="h-9 px-3">Remarks</TableHead>
                    <TableHead className="h-9 px-3 text-center">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paymentsList.map((payment: any) => (
                    <TableRow key={payment.id} className="hover:bg-muted/20">
                      <TableCell className="p-3">
                        {new Date(payment.paymentDate).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell className="p-3 text-right font-bold font-mono text-emerald-600 dark:text-emerald-400">
                        ₹{fmt(payment.amount)}
                      </TableCell>
                      <TableCell className="p-3 text-center font-bold">
                        <Badge variant="secondary" className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase">
                          {payment.paymentMode || "CASH"}
                        </Badge>
                      </TableCell>
                      <TableCell className="p-3 max-w-[150px] truncate text-muted-foreground">
                        {payment.remarks || "—"}
                      </TableCell>
                      <TableCell className="p-3 text-center">
                        <button
                          onClick={() => handleDeletePayment(payment.id)}
                          className="p-1 rounded text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-all"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      </div>

      {/* Record Payment Dialog Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-md bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold tracking-tight flex items-center gap-2">
              <IndianRupee className="h-5 w-5 text-primary" />
              Record New Payment
            </DialogTitle>
            <DialogDescription className="sr-only">Record a new payment for the project</DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleRecordPayment} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase text-muted-foreground">Amount (₹) *</label>
              <div className="relative">
                <IndianRupee className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <Input
                  type="number"
                  min="1"
                  placeholder="Enter amount"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="pl-8 h-9 font-bold"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold uppercase text-muted-foreground">Payment Mode</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-input bg-background px-3 py-1.5 text-xs ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="CASH">CASH</option>
                  <option value="BANK_TRANSFER">BANK TRANSFER</option>
                  <option value="UPI">UPI</option>
                  <option value="CHEQUE">CHEQUE</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold uppercase text-muted-foreground">Payment Date</label>
                <Input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="h-9 text-xs px-2"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase text-muted-foreground">Remarks / Reference</label>
              <Input
                placeholder="Optional remarks or transaction ID"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                className="h-9 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="h-9 text-xs font-bold shadow"
              >
                {submitting ? "Recording..." : "Record Payment"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ──────────────────────────────────────────────────────── */
/* ── TAB CONTENT: LABOUR PAYMENTS ───────────────────────── */
/* ──────────────────────────────────────────────────────── */
interface LabourPaymentsTabProps {
  fullProject: any;
}

function LabourPaymentsTab({ fullProject }: LabourPaymentsTabProps) {
  return (
    <Card className="border-0 shadow-none p-0 space-y-4 bg-transparent">
      <div className="flex flex-col gap-1 border-b border-slate-100 dark:border-zinc-900 pb-2">
        <div className="flex items-center gap-2 text-primary">
          <Hammer className="h-5 w-5" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Labour Payments
          </h3>
        </div>
      </div>

      {(fullProject.labourPayments || []).length === 0 ? (
        <p className="text-xs text-muted-foreground italic text-center py-6">No payments registered to labours for this site.</p>
      ) : (
        <div className="overflow-y-auto max-h-48">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="p-2">Worker Name</TableHead>
                <TableHead className="p-2">Date</TableHead>
                <TableHead className="p-2 text-right">Amount Paid</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(fullProject.labourPayments || []).map((p: any) => (
                <TableRow key={p.id}>
                  <TableCell className="p-2 font-semibold text-xs">{p.labour?.name}</TableCell>
                  <TableCell className="p-2 text-[10px] text-muted-foreground">
                    {formatDate(p.paymentDate)}
                  </TableCell>
                  <TableCell className="p-2 text-right text-xs font-bold">₹{fmt(p.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}

/* ──────────────────────────────────────────────────────── */
/* ── TAB CONTENT: PROFIT & LOSS CALCULATOR ──────────────── */
/* ──────────────────────────────────────────────────────── */
interface ProfitLossTabProps {
  fullProject: any;
  onSelectLabour?: (labour: any) => void;
}

function ProfitLossTab({ fullProject, onSelectLabour }: ProfitLossTabProps) {
  // Agreed price & payments received
  const agreedPrice = Number(fullProject.agreedPrice ?? fullProject.totalAmount ?? 0);
  const paidAmount = Number(fullProject.paid || 0);

  // Group actual material usage logs on site by product (exclude quoted Measurements / projectProducts)
  const materialConsumptionList = useMemo(() => {
    const materialLogs = fullProject.materialLogs ?? [];
    const projectProducts = fullProject.projectProducts ?? [];

    const map = new Map<string, {
      productId: string;
      productName: string;
      brandName: string;
      size: string;
      unitPrice: number;
      totalQuantity: number;
      totalCost: number;
      logsCount: number;
    }>();

    materialLogs.forEach((log: any) => {
      const pId = log.productId;
      const matchedPP = projectProducts.find((pp: any) => pp.productId === pId);
      const prod = log.product || matchedPP?.product;
      const unitPrice = Number(prod?.price || 0);
      const qty = Number(log.quantity || 0);
      const cost = qty * unitPrice;

      if (!map.has(pId)) {
        map.set(pId, {
          productId: pId,
          productName: prod?.name || "Paint Product",
          brandName: prod?.brand?.name || matchedPP?.product?.brand?.name || "",
          size: prod?.size || "1ltr",
          unitPrice,
          totalQuantity: 0,
          totalCost: 0,
          logsCount: 0,
        });
      }
      const existing = map.get(pId)!;
      existing.totalQuantity += qty;
      existing.totalCost += cost;
      existing.logsCount += 1;
    });

    return Array.from(map.values()).sort((a, b) => b.totalCost - a.totalCost);
  }, [fullProject.materialLogs, fullProject.projectProducts]);

  // Total product cost
  const productCost = useMemo(() => {
    return materialConsumptionList.reduce((sum, item) => sum + item.totalCost, 0);
  }, [materialConsumptionList]);

  // Contractor work logs breakdown
  const contractorWorkList = useMemo(() => {
    const logs = fullProject.contractorWorkLogs ?? [];
    return logs.map((log: any) => {
      const rate = Number(log.pricePerSqFt ?? 0);
      const sqFt = Number(log.sqFt || 0);
      const total = sqFt * rate;
      return {
        ...log,
        sqFt,
        rate,
        total,
      };
    }).sort((a: any, b: any) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
  }, [fullProject.contractorWorkLogs]);

  // Total contractor cost
  const contractorCost = useMemo(() => {
    return contractorWorkList.reduce((sum, item) => sum + item.total, 0);
  }, [contractorWorkList]);

  // Total Site Expenditure (materials + contractors)
  const siteExpenditure = productCost + contractorCost;

  // Labour workers breakdown from attendance
  const labourSummaryList = useMemo(() => {
    const attendance = fullProject.attendance ?? [];
    const map = new Map<string, {
      labourId: string;
      labour: any;
      daysWorked: number;
      paymentPerDay: number;
      totalEarned: number;
    }>();

    attendance.forEach((att: any) => {
      const lId = att.labourId;
      const rate = Number(att.labour?.paymentPerDay || 0);
      const val = Number(att.workDayValue ?? 1.0);

      if (!map.has(lId)) {
        map.set(lId, {
          labourId: lId,
          labour: {
            id: lId,
            name: att.labour?.name || "Worker",
            paymentPerDay: rate,
            phonenumber: att.labour?.phonenumber || null,
            type: att.labour?.type || "WEEKLY",
            createdAt: att.labour?.createdAt || new Date(),
            ...(att.labour || {}),
          },
          daysWorked: 0,
          paymentPerDay: rate,
          totalEarned: 0,
        });
      }
      const item = map.get(lId)!;
      item.daysWorked += val;
      item.totalEarned += val * rate;
    });

    return Array.from(map.values()).sort((a, b) => b.totalEarned - a.totalEarned);
  }, [fullProject.attendance]);

  // Total labour wage cost earned
  const labourCost = useMemo(() => {
    return labourSummaryList.reduce((sum, item) => sum + item.totalEarned, 0);
  }, [labourSummaryList]);

  // Grand totals
  const totalCost = siteExpenditure + labourCost;
  const profitLoss = agreedPrice - totalCost;
  const isProfit = profitLoss >= 0;
  const marginPercent = agreedPrice > 0 ? ((profitLoss / agreedPrice) * 100).toFixed(1) : "0.0";

  const actualProfitLoss = paidAmount - totalCost;
  const isActualProfit = actualProfitLoss >= 0;
  const actualMarginPercent = paidAmount > 0 ? ((actualProfitLoss / paidAmount) * 100).toFixed(1) : "0.0";

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/60 dark:border-zinc-800/60 pb-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Profit & Loss Statement
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Badge
            variant="outline"
            className={`font-mono font-bold px-3 py-1 text-xs rounded-full ${
              isProfit
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 border-emerald-200"
                : "bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400 border-rose-200"
            }`}
          >
            {isProfit ? `+${marginPercent}% Net Profit Margin` : `${marginPercent}% Operational Deficit`}
          </Badge>
          <Badge
            variant="outline"
            className={`font-mono font-bold px-3 py-1 text-xs rounded-full ${
              isActualProfit
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 border-emerald-200"
                : "bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400 border-rose-200"
            }`}
          >
            {isActualProfit ? "Actual Profit" : "Actual Deficit"}
          </Badge>
        </div>
      </div>

      {/* Primary KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Revenue Card */}
        <Card className="border border-slate-200/80 dark:border-zinc-800/80 p-5 shadow-sm-soft bg-white dark:bg-zinc-950 rounded-2xl">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2 text-primary">
              <IndianRupee className="h-4.5 w-4.5" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400">Total Revenue</span>
            </div>
            <Badge variant="secondary" className="text-[10px] font-semibold">Contract</Badge>
          </div>
          <p className="text-2xl font-extrabold text-slate-800 dark:text-slate-200">₹{fmt(agreedPrice)}</p>
          <div className="text-xs text-muted-foreground mt-2 space-y-1 pt-2 border-t border-slate-100 dark:border-zinc-900">
            <div className="flex justify-between">
              <span>Received from Client:</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">₹{fmt(paidAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span>Receivable Balance:</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                ₹{fmt(Math.max(0, agreedPrice - paidAmount))}
              </span>
            </div>
          </div>
        </Card>

        {/* Expenses Card */}
        <Card className="border border-slate-200/80 dark:border-zinc-800/80 p-5 shadow-sm-soft bg-white dark:bg-zinc-950 rounded-2xl">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2 text-rose-500">
              <TrendingUp className="h-4.5 w-4.5" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400">Total Project Expenses</span>
            </div>
            <Badge variant="secondary" className="text-[10px] font-semibold">Cost</Badge>
          </div>
          <p className="text-2xl font-extrabold text-slate-800 dark:text-slate-200">₹{fmt(totalCost)}</p>
          <div className="text-xs text-muted-foreground mt-2 space-y-1 pt-2 border-t border-slate-100 dark:border-zinc-900">
            <div className="flex justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Expenditure on Site:
              </span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">₹{fmt(siteExpenditure)}</span>
            </div>
            <div className="flex justify-between">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-indigo-500" />
                Labour Expenses:
              </span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">₹{fmt(labourCost)}</span>
            </div>
          </div>
        </Card>

        {/* Net Margin Card (Total Agreed Price - Expenses) */}
        <Card
          className={`border p-5 shadow-sm-soft rounded-2xl transition-all ${
            isProfit
              ? "bg-emerald-50/50 border-emerald-200/70 dark:bg-emerald-950/15 dark:border-emerald-900/40"
              : "bg-rose-50/50 border-rose-200/70 dark:bg-rose-950/15 dark:border-rose-900/40"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className={`flex items-center gap-2 ${isProfit ? "text-emerald-600" : "text-rose-600"}`}>
              <PackageCheck className="h-4.5 w-4.5" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
                {isProfit ? "Net Profit" : "Net Deficit"}
              </span>
            </div>
            <Badge
              variant="outline"
              className={`text-[10px] font-bold ${
                isProfit
                  ? "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/30 dark:text-emerald-400"
                  : "bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-900/30 dark:text-rose-400"
              }`}
            >
              {isProfit ? "Positive" : "Negative"}
            </Badge>
          </div>
          <p
            className={`text-2xl font-extrabold ${
              isProfit ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {isProfit ? "+" : ""}₹{fmt(profitLoss)}
          </p>
          <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-slate-200/60 dark:border-zinc-800/60">
            {isProfit
              ? `Estimated profit represents ${marginPercent}% of contract value.`
              : `Current costs exceed contract value by ${Math.abs(Number(marginPercent))}%.`}
          </p>
        </Card>

        {/* Actual Profit / Deficit Card (Payments Received - Expenses) */}
        <Card
          className={`border p-5 shadow-sm-soft rounded-2xl transition-all ${
            isActualProfit
              ? "bg-emerald-50/50 border-emerald-200/70 dark:bg-emerald-950/15 dark:border-emerald-900/40"
              : "bg-rose-50/50 border-rose-200/70 dark:bg-rose-950/15 dark:border-rose-900/40"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className={`flex items-center gap-2 ${isActualProfit ? "text-emerald-600" : "text-rose-600"}`}>
              <IndianRupee className="h-4.5 w-4.5" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-zinc-400">
                {isActualProfit ? "Actual Profit" : "Actual Deficit"}
              </span>
            </div>
            <Badge
              variant="outline"
              className={`text-[10px] font-bold ${
                isActualProfit
                  ? "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/30 dark:text-emerald-400"
                  : "bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-900/30 dark:text-rose-400"
              }`}
            >
              {isActualProfit ? "Positive" : "Negative"}
            </Badge>
          </div>
          <p
            className={`text-2xl font-extrabold ${
              isActualProfit ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {isActualProfit ? "+" : ""}₹{fmt(actualProfitLoss)}
          </p>
          <p className="text-xs text-muted-foreground mt-2 pt-2 border-t border-slate-200/60 dark:border-zinc-800/60">
            {isActualProfit
              ? paidAmount > 0
                ? `Payments received exceed expenses (${actualMarginPercent}% of ₹${fmt(paidAmount)} received).`
                : "Payments received minus total project expenses."
              : `Expenses exceed payments received (₹${fmt(paidAmount)} received vs ₹${fmt(totalCost)} cost).`}
          </p>
        </Card>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          DETAILED SECTION 1: EXPENDITURE ON SITE
      ───────────────────────────────────────────────────────────── */}
      <Card className="border border-slate-200/80 dark:border-zinc-800/80 shadow-md bg-white dark:bg-zinc-950 rounded-2xl overflow-hidden">
        <CardHeader className="p-5 border-b bg-slate-50/50 dark:bg-zinc-900/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Building className="h-4.5 w-4.5 text-amber-500" />
              Expenditure on Site
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Breakdown of paint materials used on site and contractor services rendered.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="bg-amber-50 text-amber-700 dark:bg-amber-950/20 dark:text-amber-400 border-amber-200 font-mono font-bold text-xs px-3 py-1">
              Materials: ₹{fmt(productCost)}
            </Badge>
            <Badge variant="outline" className="bg-sky-50 text-sky-700 dark:bg-sky-950/20 dark:text-sky-400 border-sky-200 font-mono font-bold text-xs px-3 py-1">
              Contractor: ₹{fmt(contractorCost)}
            </Badge>
            <Badge className="bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-mono font-bold text-xs px-3 py-1 shadow-sm">
              Total Site: ₹{fmt(siteExpenditure)}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-6">
          {/* Sub-section 1A: Materials & Paints Consumed on Site */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                <Package className="h-3.5 w-3.5 text-amber-500" />
                Material Usage & Consumption ({materialConsumptionList.length})
              </h4>
              <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                Subtotal: ₹{fmt(productCost)}
              </span>
            </div>

            {materialConsumptionList.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground border border-dashed rounded-xl bg-slate-50/50 dark:bg-zinc-900/20">
                <Package className="h-7 w-7 opacity-30 mx-auto mb-2" />
                <p className="text-xs font-semibold">No materials logged for this site yet.</p>
              </div>
            ) : (
              <div className="w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-zinc-800">
                <Table className="text-xs">
                  <TableHeader className="bg-slate-50 dark:bg-zinc-900/60">
                    <TableRow>
                      <TableHead className="font-bold">Product / Material</TableHead>
                      <TableHead className="font-bold">Brand</TableHead>
                      <TableHead className="font-bold text-center">Pack Size</TableHead>
                      <TableHead className="font-bold text-right">Unit Rate</TableHead>
                      <TableHead className="font-bold text-center">Quantity Logged</TableHead>
                      <TableHead className="font-bold text-right">Total Cost</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {materialConsumptionList.map((m) => (
                      <TableRow key={m.productId} className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/50">
                        <TableCell className="font-semibold text-slate-900 dark:text-slate-100">
                          {m.productName}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {m.brandName || "—"}
                        </TableCell>
                        <TableCell className="text-center font-mono text-[11px]">
                          {m.size}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {m.unitPrice > 0 ? `₹${fmt(m.unitPrice)}` : "—"}
                        </TableCell>
                        <TableCell className="text-center font-semibold">
                          {m.totalQuantity > 0 ? `${m.totalQuantity} Packs` : "—"}
                        </TableCell>
                        <TableCell className="text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                          ₹{fmt(m.totalCost)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>

          {/* Sub-section 1B: Contractor Work Charges */}
          <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-zinc-800/80">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                <Paintbrush className="h-3.5 w-3.5 text-sky-500" />
                Contractor Work Logs ({contractorWorkList.length})
              </h4>
              <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                Subtotal: ₹{fmt(contractorCost)}
              </span>
            </div>

            {contractorWorkList.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground border border-dashed rounded-xl bg-slate-50/50 dark:bg-zinc-900/20">
                <Paintbrush className="h-7 w-7 opacity-30 mx-auto mb-2" />
                <p className="text-xs font-semibold">No contractor work logs registered for this site.</p>
              </div>
            ) : (
              <div className="w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-zinc-800">
                <Table className="text-xs">
                  <TableHeader className="bg-slate-50 dark:bg-zinc-900/60">
                    <TableRow>
                      <TableHead className="font-bold">Contractor</TableHead>
                      <TableHead className="font-bold">Log Date</TableHead>
                      <TableHead className="font-bold">Material / Scope</TableHead>
                      <TableHead className="font-bold text-center">Sq.Ft</TableHead>
                      <TableHead className="font-bold text-right">Rate / Sq.Ft</TableHead>
                      <TableHead className="font-bold text-right">Total Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {contractorWorkList.map((cw: any) => (
                      <TableRow key={cw.id} className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/50">
                        <TableCell className="font-semibold text-slate-900 dark:text-slate-100">
                          {cw.contractor?.name || "Contractor"}
                        </TableCell>
                        <TableCell className="text-muted-foreground font-mono text-[11px]">
                          {formatDate(cw.date)}
                        </TableCell>
                        <TableCell className="text-slate-600 dark:text-zinc-400">
                          {cw.material || cw.remarks || "—"}
                        </TableCell>
                        <TableCell className="text-center font-mono font-semibold">
                          {cw.sqFt.toLocaleString("en-IN")}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          ₹{fmt(cw.rate)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                          ₹{fmt(cw.total)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ─────────────────────────────────────────────────────────────
          DETAILED SECTION 2: LABOUR EXPENSES ON SITE
      ───────────────────────────────────────────────────────────── */}
      <Card className="border border-slate-200/80 dark:border-zinc-800/80 shadow-md bg-white dark:bg-zinc-950 rounded-2xl overflow-hidden">
        <CardHeader className="p-5 border-b bg-slate-50/50 dark:bg-zinc-900/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-sm font-bold flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Hammer className="h-4.5 w-4.5 text-indigo-500" />
              Labour Expenses on Site
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground mt-0.5">
              Attendance records, shifts worked, wages earned, and payments disbursed to labours.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/20 dark:text-indigo-400 border-indigo-200 font-mono font-bold text-xs px-3 py-1">
              Total Labour Expenses: ₹{fmt(labourCost)}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-6">
          {/* Worker Wage & Attendance Breakdown */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                <UserCheck className="h-3.5 w-3.5 text-indigo-500" />
                Worker Wage & Attendance Breakdown ({labourSummaryList.length})
              </h4>
              <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                Total Wages: ₹{fmt(labourCost)}
              </span>
            </div>

            {labourSummaryList.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground border border-dashed rounded-xl bg-slate-50/50 dark:bg-zinc-900/20">
                <Hammer className="h-7 w-7 opacity-30 mx-auto mb-2" />
                <p className="text-xs font-semibold">No labour attendance recorded for this project yet.</p>
              </div>
            ) : (
              <div className="w-full overflow-x-auto rounded-xl border border-slate-200 dark:border-zinc-800">
                <Table className="text-xs">
                  <TableHeader className="bg-slate-50 dark:bg-zinc-900/60">
                    <TableRow>
                      <TableHead className="font-bold">Worker Name</TableHead>
                      <TableHead className="font-bold text-right">Daily Rate</TableHead>
                      <TableHead className="font-bold text-center">Days Worked</TableHead>
                      <TableHead className="font-bold text-right">Total Wages</TableHead>
                      <TableHead className="w-8"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {labourSummaryList.map((w) => (
                      <TableRow
                        key={w.labourId}
                        onClick={() => onSelectLabour?.(w.labour)}
                        className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-zinc-900/50 transition-colors group"
                      >
                        <TableCell className="font-semibold text-slate-900 dark:text-slate-100">
                          <div>
                            <span>{w.labour?.name || "Worker"}</span>
                            {w.labour?.phonenumber && (
                              <span className="text-[10px] text-muted-foreground block">
                                {w.labour.phonenumber}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          ₹{fmt(w.paymentPerDay)}/day
                        </TableCell>
                        <TableCell className="text-center font-mono font-bold">
                          {w.daysWorked} Day{w.daysWorked > 1 ? "s" : ""}
                        </TableCell>
                        <TableCell className="text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                          ₹{fmt(w.totalEarned)}
                        </TableCell>
                        <TableCell className="text-right">
                          <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-primary transition-colors shrink-0 ml-auto" />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ──────────────────────────────────────────────────────── */
/* ── TAB CONTENT: CONTRACTOR WORK LEDGER ────────────────── */
/* ──────────────────────────────────────────────────────── */
interface ContractorWorkLedgerTabProps {
  projectId: string;
  contractorWorkLogs: ContractorWorkLog[];
  setFullProject: React.Dispatch<React.SetStateAction<any | null>>;
}

function ContractorWorkLedgerTab({ projectId, contractorWorkLogs, setFullProject }: ContractorWorkLedgerTabProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const contractorsQuery = useMasterData<Contractor>("contractors");
  const contractorsRaw = contractorsQuery.data;
  const allContractors = useMemo(() => Array.isArray(contractorsRaw) ? contractorsRaw : [], [contractorsRaw]);

  const [isOpen, setIsOpen] = useState(contractorWorkLogs.length > 0);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (contractorWorkLogs.length > 0) {
      setIsOpen(true);
    }
  }, [contractorWorkLogs.length]);

  // Form states
  const [selectedContractorId, setSelectedContractorId] = useState("");
  const [contractorSearch, setContractorSearch] = useState("");
  const [sqFt, setSqFt] = useState("");
  const [pricePerSqFt, setPricePerSqFt] = useState("");
  const [material, setMaterial] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Reset form states when modal is closed
  useEffect(() => {
    if (!isModalOpen) {
      setSelectedContractorId("");
      setContractorSearch("");
      setSqFt("");
      setPricePerSqFt("");
      setMaterial("");
      setDate(new Date().toISOString().split("T")[0]);
      setRemarks("");
    }
  }, [isModalOpen]);

  const matchedContractor = allContractors.find(c => c.id === selectedContractorId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedContractorId) {
      toast({
        title: "Required field",
        description: "Please choose a contractor.",
        variant: "destructive",
      });
      return;
    }
    const valSqFt = Number(sqFt);
    if (isNaN(valSqFt) || valSqFt <= 0) {
      toast({
        title: "Invalid Sq.Ft value",
        description: "Please enter a valid positive number for sq.ft.",
        variant: "destructive",
      });
      return;
    }
    const valPrice = Number(pricePerSqFt);
    if (isNaN(valPrice) || valPrice < 0) {
      toast({
        title: "Invalid Price value",
        description: "Please enter a valid price per sq.ft.",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest.create<any>("contractor-work-logs", {
        projectId,
        contractorId: selectedContractorId,
        sqFt: valSqFt,
        pricePerSqFt: valPrice,
        material: material.trim() || null,
        date: new Date(date).toISOString(),
        remarks: remarks || null,
      });

      const populatedLog = {
        ...res,
        contractor: matchedContractor ? { name: matchedContractor.name } : null
      };

      setFullProject((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          contractorWorkLogs: [populatedLog, ...(prev.contractorWorkLogs || [])]
        };
      });

      toast({
        title: "Work log recorded",
        description: `Logged ${valSqFt} sq.ft of work.`,
      });

      setSqFt("");
      setPricePerSqFt("");
      setMaterial("");
      setRemarks("");
      setIsModalOpen(false);
    } catch (err: any) {
      toast({
        title: "Failed to record work log",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteLog = async (logId: string) => {
    if (window.confirm("Are you sure you want to remove this contractor work log?")) {
      try {
        await apiRequest.delete("contractor-work-logs", logId);

        setFullProject((prev: any) => {
          if (!prev) return prev;
          return {
            ...prev,
            contractorWorkLogs: (prev.contractorWorkLogs || []).filter((log: any) => log.id !== logId)
          };
        });

        toast({
          title: "Work log removed",
          description: "Contractor work logs updated successfully.",
        });
      } catch (err: any) {
        toast({
          title: "Delete failed",
          description: err.message,
          variant: "destructive",
        });
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between select-none">
        <div>
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
            Contractor Work Ledger
            {contractorWorkLogs.length === 0 && (
              <span className="text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 border border-amber-200/40 text-amber-600 dark:text-amber-300 px-2 py-0.5 rounded-full uppercase tracking-wider">
                No logs (Minimized)
              </span>
            )}
          </h3>
        </div>
        <div className="flex items-center gap-2.5">
          <Button size="sm" className="font-bold h-8" onClick={() => setIsModalOpen(true)}>
            <Plus className="h-3.5 w-3.5 mr-1.5" />
            Log Work
          </Button>
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-50 dark:hover:bg-zinc-900 transition-all"
          >
            <ChevronDown className={`h-5 w-5 transform transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="pt-4 border-t border-slate-100 dark:border-zinc-900 animate-fade-in">
          {/* Logs Table */}
          <Card className="w-full border border-slate-200/80 dark:border-zinc-800/80 shadow-sm overflow-hidden">
            {contractorWorkLogs.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground italic text-sm">
                No contractor work logs recorded yet for this project.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Contractor Name</TableHead>
                    <TableHead>Work (Sq.Ft)</TableHead>
                    {isAdmin && <TableHead>Rate / Sq.Ft</TableHead>}
                    {isAdmin && <TableHead className="text-right">Subtotal</TableHead>}
                    <TableHead className="text-center w-12">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {contractorWorkLogs.map((log) => {
                    const rate = Number(log.pricePerSqFt ?? 0);
                    const subtotal = Number(log.sqFt || 0) * rate;
                    return (
                      <TableRow key={log.id}>
                        <TableCell className="font-semibold text-xs text-slate-600 dark:text-slate-400">
                          {new Date(log.date).toLocaleDateString("en-GB", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </TableCell>
                        <TableCell>
                          <div className="font-bold">{log.contractor?.name || "Unknown"}</div>
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            {log.material && (
                              <Badge variant="outline" className="text-[9px] px-1 py-0 border-blue-200 bg-blue-50 text-blue-600 font-extrabold rounded">
                                {log.material}
                              </Badge>
                            )}
                            {log.remarks && <span className="text-[10px] text-slate-400 font-medium">{log.remarks}</span>}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-sm">{Number(log.sqFt).toLocaleString()}</TableCell>
                        {isAdmin && <TableCell className="font-mono text-sm">₹{rate.toFixed(2)}</TableCell>}
                        {isAdmin && <TableCell className="font-bold text-right">₹{fmt(subtotal)}</TableCell>}
                        <TableCell className="text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteLog(log.id)}
                            className="text-slate-400 hover:text-rose-600 p-2.5 rounded-lg transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Card>
        </div>
      )}

      {/* Log Work Dialog Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-md bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-xl overflow-visible">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold tracking-tight flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-primary" />
              Log Contractor Work Done
            </DialogTitle>
            <DialogDescription className="sr-only">Log work done by contractor</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 pt-2 overflow-visible">
            <div className="space-y-1.5 relative overflow-visible">
              <label className="text-[10px] font-extrabold uppercase text-muted-foreground">Choose Contractor *</label>
              <SearchableSelect
                value={selectedContractorId}
                displayValue={matchedContractor?.name || ""}
                options={allContractors.map((c) => ({ id: c.id, label: c.name }))}
                placeholder="Search contractor..."
                createResource="contractors"
                onCreated={(c) => {
                  setSelectedContractorId(c.id);
                  setContractorSearch(c.name);
                }}
                onSearchChange={setContractorSearch}
                onSelect={(id) => {
                  setSelectedContractorId(id);
                }}
                onClear={() => {
                  setSelectedContractorId("");
                  setContractorSearch("");
                }}
                onEnter={(val) => contractorsQuery.forceServerSearch(val)}
                hasMoreBackend={contractorsQuery.hasNextPage}
                onLoadMore={contractorsQuery.fetchNextPage}
                isLoadingMore={contractorsQuery.isFetchingNextPage}
                isSearching={contractorsQuery.isServerSearching}
                totalCount={contractorsQuery.totalCount}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase text-muted-foreground">Material Used</label>
              <Input
                type="text"
                placeholder="e.g. Putty, Primer, 1st Coat paint"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold uppercase text-muted-foreground">Work (Sq.Ft) *</label>
                <Input
                  type="number"
                  step="0.01"
                  required
                  min="0.01"
                  placeholder="0.00"
                  value={sqFt}
                  onChange={(e) => setSqFt(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-extrabold uppercase text-muted-foreground">Rate / Sq.Ft *</label>
                <Input
                  type="number"
                  step="0.01"
                  required
                  min="0.00"
                  placeholder="0.00"
                  value={pricePerSqFt}
                  onChange={(e) => setPricePerSqFt(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase text-muted-foreground">Log Date *</label>
              <Input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-extrabold uppercase text-muted-foreground">Remarks / Notes</label>
              <Input
                placeholder="Optional notes e.g. base coat master bedroom"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                className="h-9 text-xs font-bold"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="h-9 text-xs font-bold shadow"
              >
                {submitting ? "Saving Log..." : "Log Work"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ──────────────────────────────────────────────────────── */
/* ── TAB CONTENT: AREA STATUS PROGRESS ──────────────────── */
/* ──────────────────────────────────────────────────────── */
interface AreaStatusTabProps {
  projectId: string;
}

function AreaStatusTab({ projectId }: AreaStatusTabProps) {
  const [mappings, setMappings] = useState<ProjectAreaColor[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingStageId, setUpdatingStageId] = useState<string | null>(null);

  // Modal dialog states
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMappingId, setEditingMappingId] = useState<string | null>(null);
  const [areaSearch, setAreaSearch] = useState("");
  const [colorName, setColorName] = useState("");
  const [shade, setShade] = useState("");
  const [description, setDescription] = useState("");
  const [savingMapping, setSavingMapping] = useState(false);

  // Queries for areas & colors
  const areasQuery = useMasterData<Area>("areas");
  const colorsQuery = useMasterData<Color>("colors");

  const areas = Array.isArray(areasQuery.data) ? areasQuery.data : [];
  const colors = Array.isArray(colorsQuery.data) ? colorsQuery.data : [];

  const fetchMappings = async () => {
    setLoading(true);
    try {
      const results = await apiRequest.fetchAll<ProjectAreaColor>("project-area-colors", {
        projectId,
      });
      setMappings(Array.isArray(results) ? results : []);
    } catch (err: any) {
      toast({
        title: "Failed to fetch mappings",
        description: err.message || "An error occurred.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMappings();
  }, [projectId]);

  const handleUpdateStage = async (mappingId: string, stage: string) => {
    setUpdatingStageId(mappingId);
    try {
      await apiRequest.update("project-area-colors", mappingId, { stage });
      setMappings((prev) =>
        prev.map((m) => (m.id === mappingId ? { ...m, stage } : m))
      );
      toast({
        title: "Status Updated",
        description: `Successfully updated room stage to: ${stage}.`,
      });
    } catch (err: any) {
      toast({
        title: "Update Failed",
        description: err.message || "Could not update status.",
        variant: "destructive",
      });
    } finally {
      setUpdatingStageId(null);
    }
  };

  const handleOpenAddModal = () => {
    setEditingMappingId(null);
    setAreaSearch("");
    setColorName("");
    setShade("");
    setDescription("");
    setDialogOpen(true);
  };

  const handleOpenEditModal = (m: ProjectAreaColor) => {
    setEditingMappingId(m.id);
    setAreaSearch(m.area?.name || "");
    setColorName(m.color?.name || "");
    setShade(m.color?.shade || "");
    setDescription(m.description || "");
    setDialogOpen(true);
  };

  const handleSaveMapping = async () => {
    const areaNameVal = areaSearch.trim();
    if (!areaNameVal) {
      toast({ title: "Area required", description: "Please enter a room area name.", variant: "destructive" });
      return;
    }
    const shadeVal = shade.trim();
    if (!shadeVal) {
      toast({ title: "Shade required", description: "Shade number is compulsory.", variant: "destructive" });
      return;
    }

    const colorNameVal = colorName.trim() || shadeVal;

    setSavingMapping(true);
    try {
      // Find or create area
      let areaRecord = areas.find(
        (a) => a.name?.toLowerCase().trim() === areaNameVal.toLowerCase()
      );
      if (!areaRecord) {
        const createdArea = await apiRequest.create<Area>("areas", { name: areaNameVal });
        areaRecord = { ...createdArea, name: createdArea.name || areaNameVal };
        areasQuery.prependToAllCaches(areaRecord);
      }

      // Find or create color
      let colorRecord = colors.find(
        (c) =>
          c.shade?.toLowerCase().trim() === shadeVal.toLowerCase() &&
          c.name?.toLowerCase().trim() === colorNameVal.toLowerCase()
      );

      if (!colorRecord) {
        colorRecord = await apiRequest.create<Color>("colors", {
          name: colorNameVal,
          shade: shadeVal,
        });
      }

      const payload = {
        projectId,
        areaId: areaRecord.id,
        colorId: colorRecord.id,
        description: description.trim() || null,
      };

      if (editingMappingId) {
        await apiRequest.update("project-area-colors", editingMappingId, payload);
        toast({ title: "Mapping Updated", description: "Successfully updated room configuration." });
      } else {
        // Check duplicate area configuration for new additions
        const isDuplicate = mappings.some((m) => m.areaId === areaRecord!.id);
        if (isDuplicate) {
          toast({
            title: "Already Configured",
            description: "This room/area already has progress tracking configured. Edit the existing record instead.",
            variant: "destructive",
          });
          setSavingMapping(false);
          return;
        }

        await apiRequest.create("project-area-colors", {
          ...payload,
          stage: "Putty",
        });
        toast({ title: "Mapping Created", description: "Successfully added room area and color." });
      }
      setDialogOpen(false);
      fetchMappings(); // Refresh mapping records
    } catch (err: any) {
      toast({
        title: "Save Failed",
        description: err.message || "An error occurred.",
        variant: "destructive",
      });
    } finally {
      setSavingMapping(false);
    }
  };

  const handleDeleteMapping = async (mappingId: string, areaName: string) => {
    if (!window.confirm(`Are you sure you want to remove the area "${areaName}" progress mapping from this project?`)) {
      return;
    }
    try {
      await apiRequest.delete("project-area-colors", mappingId);
      setMappings((prev) => prev.filter((m) => m.id !== mappingId));
      toast({ title: "Mapping Removed", description: `Removed room "${areaName}" mapping.` });
    } catch (err: any) {
      toast({
        title: "Delete Failed",
        description: err.message || "Could not delete mapping.",
        variant: "destructive",
      });
    }
  };

  const STAGES = ["Putty", "Primer", "1st Coat", "2nd Coat"];

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white dark:bg-zinc-950 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 shadow-sm">
        <div className="space-y-0.5">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Room Areas Status Tracking</h3>
        </div>
        <Button onClick={handleOpenAddModal} size="sm" className="font-bold flex items-center gap-1.5 shrink-0">
          <Plus className="h-4 w-4" /> Add Room Area
        </Button>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-zinc-950 rounded-xl border">
          <Loader2 className="h-6 w-6 animate-spin text-primary mb-2" />
          <span className="text-xs text-muted-foreground">Loading room status records...</span>
        </div>
      ) : mappings.length === 0 ? (
        <Card className="border border-slate-200 dark:border-zinc-800/80 shadow-sm rounded-xl">
          <CardContent className="p-10 text-center flex flex-col items-center justify-center space-y-3">
            <div className="h-10 w-10 rounded-full bg-slate-100 dark:bg-zinc-900 flex items-center justify-center">
              <Paintbrush className="h-5 w-5 text-slate-400" />
            </div>
            <div className="space-y-1">
              <p className="font-bold text-slate-700 dark:text-slate-300 text-sm">
                No Room Areas Configured
              </p>
              <p className="text-xs text-slate-400 dark:text-zinc-500 max-w-sm">
                There are no areas assigned to this site yet. Click "Add Room Area" above to get started.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {mappings.map((mapping) => {
            const currentStageIndex = STAGES.indexOf(mapping.stage || "Putty");
            return (
              <Card key={mapping.id} className="border border-slate-200/80 dark:border-zinc-800/80 shadow-sm rounded-xl overflow-hidden hover:shadow-md transition-shadow bg-white dark:bg-zinc-950">
                <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  {/* Left info */}
                  <div className="space-y-2 lg:max-w-md flex-1">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <div className="p-1 rounded-md bg-slate-50 dark:bg-zinc-900 text-primary">
                          <MapPin className="h-4 w-4" />
                        </div>
                        <h4 className={TYPOGRAPHY.subHeading}>
                          {mapping.area?.name || "Room Area"}
                        </h4>
                      </div>
                      
                      {/* Action buttons (Edit/Delete) */}
                      <div className="flex items-center gap-1.5 lg:hidden">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-7 w-7 text-slate-400 hover:text-slate-600 hover:bg-slate-50 dark:hover:bg-zinc-900"
                          onClick={() => handleOpenEditModal(mapping)}
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-7 w-7 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
                          onClick={() => handleDeleteMapping(mapping.id, mapping.area?.name || "this area")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Badge variant="secondary" className="text-sm font-bold px-3 py-1 uppercase tracking-wide bg-slate-100 dark:bg-zinc-900 text-slate-800 dark:text-slate-200 flex items-center gap-1.5 border border-slate-200/60 dark:border-zinc-800">
                        <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                        {mapping.color?.name || "No Paint Selected"}
                      </Badge>
                      {mapping.color?.shade && (
                        <span className="text-sm font-bold text-slate-800 dark:text-slate-200 font-mono bg-slate-100/80 dark:bg-zinc-900 px-3 py-1 rounded-md border border-slate-200/70 dark:border-zinc-800">
                          Shade: {mapping.color.shade}
                        </span>
                      )}
                    </div>

                    {mapping.description && (
                      <p className="text-xs text-slate-500 dark:text-zinc-400 italic">
                        “{mapping.description}”
                      </p>
                    )}
                  </div>

                  {/* Right Progress Stepper */}
                  <div className="flex-1 max-w-xl">
                    {(() => {
                      const activeIdx = Math.max(0, currentStageIndex);
                      const progressPct = Math.round(((activeIdx + 1) / STAGES.length) * 100);
                      const isFinalStage = activeIdx === STAGES.length - 1;
                      return (
                        <>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                              Room Progress
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-bold tabular-nums text-muted-foreground">
                                {progressPct}%
                              </span>
                              <Badge
                                className={`text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-sm ${
                                  isFinalStage ? "bg-emerald-600" : "bg-blue-600"
                                }`}
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                {isFinalStage ? `Completed (${mapping.stage})` : `Current: ${mapping.stage || "Putty"}`}
                              </Badge>
                            </div>
                          </div>

                          <div className="relative pt-1 pb-1">
                            {/* Track Background (center of col 1 = 12.5% to center of col 4 = 87.5%) */}
                            <div className="absolute top-[20px] left-[12.5%] right-[12.5%] h-1 -translate-y-1/2 bg-slate-200 dark:bg-zinc-800 rounded-full" />

                            {/* Active Track Fill */}
                            <div
                              className={`absolute top-[20px] left-[12.5%] h-1 -translate-y-1/2 rounded-full transition-all duration-300 ${
                                isFinalStage
                                  ? "bg-emerald-500"
                                  : "bg-gradient-to-r from-emerald-500 to-blue-600"
                              }`}
                              style={{
                                width: `${(activeIdx / (STAGES.length - 1)) * 75}%`,
                              }}
                            />

                            {/* Stepper Nodes */}
                            <div className="relative z-10 grid grid-cols-4">
                              {STAGES.map((s, idx) => {
                                const isCompleted = idx < activeIdx || (isFinalStage && idx === activeIdx);
                                const isActive = idx === activeIdx && !isFinalStage;
                                return (
                                  <button
                                    key={s}
                                    type="button"
                                    onClick={() => handleUpdateStage(mapping.id, s)}
                                    disabled={updatingStageId === mapping.id}
                                    className="flex flex-col items-center group focus:outline-none cursor-pointer"
                                  >
                                    <div
                                      className={`w-8 h-8 rounded-full flex items-center justify-center border-2 font-bold text-xs transition-all duration-200 ${
                                        isActive
                                          ? "bg-blue-600 text-white border-blue-500 ring-4 ring-blue-500/20 scale-105 shadow-md"
                                          : isCompleted
                                          ? "bg-emerald-600 text-white border-emerald-500 shadow-sm"
                                          : "bg-white dark:bg-zinc-900 text-slate-400 border-slate-300 dark:border-zinc-700 group-hover:border-slate-400 dark:group-hover:border-zinc-500"
                                      }`}
                                    >
                                      {isCompleted ? <Check className="h-4 w-4 stroke-[2.5]" /> : idx + 1}
                                    </div>
                                    <span
                                      className={`text-[11px] font-semibold mt-1.5 text-center leading-tight transition-colors ${
                                        isActive
                                          ? "text-blue-600 dark:text-blue-400 font-bold"
                                          : isCompleted
                                          ? "text-emerald-600 dark:text-emerald-400 font-bold"
                                          : "text-muted-foreground group-hover:text-foreground"
                                      }`}
                                    >
                                      {s}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* Desktop Action Buttons */}
                  <div className="hidden lg:flex flex-col gap-1.5 pl-4 border-l border-slate-100 dark:border-zinc-900">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 text-xs font-semibold text-slate-500 hover:text-slate-600 hover:bg-slate-50 dark:hover:bg-zinc-900 justify-start"
                      onClick={() => handleOpenEditModal(mapping)}
                    >
                      <Edit className="h-3.5 w-3.5 mr-1.5" /> Edit
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 text-xs font-semibold text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 justify-start"
                      onClick={() => handleDeleteMapping(mapping.id, mapping.area?.name || "this area")}
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Mapping Dialog Modal */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md overflow-visible rounded-2xl bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 shadow-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold tracking-tight">
              {editingMappingId ? "Edit Area Painting Scheme" : "Add Room Area & Color Scheme"}
            </DialogTitle>
            <DialogDescription className="sr-only">Configure room area and color mapping</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-3 overflow-visible">
            {/* Room Area Input */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">
                Room Area *
              </span>
              <Input
                value={areaSearch}
                onChange={(e) => setAreaSearch(e.target.value)}
                placeholder="e.g. Living Room, Master Bedroom"
                className="rounded-xl border-slate-200 dark:border-zinc-800 text-sm font-semibold"
                required
              />
            </div>

            {/* Color and Shade */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">
                  Color Name
                </span>
                <Input
                  value={colorName}
                  onChange={(e) => setColorName(e.target.value)}
                  placeholder="e.g. Royal Blue / Off White"
                  className="rounded-xl border-slate-200 dark:border-zinc-800 text-sm font-semibold"
                />
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">
                  Shade * <span className="text-rose-500 font-bold">(Compulsory)</span>
                </span>
                <Input
                  value={shade}
                  onChange={(e) => setShade(e.target.value)}
                  placeholder="e.g. 8214 / L102"
                  className="rounded-xl border-slate-200 dark:border-zinc-800 text-sm font-semibold font-mono"
                  required
                />
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">
                Description / Remarks (Optional)
              </span>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="E.g., accent wall coloring, first floor bathroom..."
                className="rounded-xl border-slate-200 dark:border-zinc-800 text-sm font-semibold"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-zinc-900 mt-4">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setDialogOpen(false)} 
                className="font-bold text-xs"
              >
                Cancel
              </Button>
              <Button 
                onClick={handleSaveMapping} 
                disabled={savingMapping} 
                size="sm" 
                className="font-bold text-xs"
              >
                {savingMapping ? "Saving Configuration..." : "Save Configuration"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface MaterialRequestsTabProps {
  projectId: string;
}

function MaterialRequestsTab({ projectId }: MaterialRequestsTabProps) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const { data: requestsRaw, isLoading, update, remove } = useMasterData<LowMaterial>("low-materials");

  const projectRequests = useMemo(() => {
    const list = Array.isArray(requestsRaw) ? requestsRaw : [];
    return list.filter((r) => r.projectId === projectId);
  }, [requestsRaw, projectId]);

  const handleApprove = (req: LowMaterial) => {
    update({
      id: req.id,
      data: { approved: true } as any
    });
    toast({ title: "Request Approved", description: "Office approval recorded." });
  };

  const handleDeliver = (req: LowMaterial) => {
    update({
      id: req.id,
      data: { delivered: true } as any
    });
    toast({ title: "Request Delivered", description: "Material marked as delivered." });
  };

  const handleDelete = (req: LowMaterial) => {
    if (!window.confirm(`Are you sure you want to delete this material request for "${req.material}"?`)) return;
    remove(req.id);
    toast({ title: "Request Deleted", description: "Material request deleted successfully." });
  };

  return (
    <div className="space-y-4 bg-white dark:bg-zinc-950 p-5 rounded-xl border border-slate-200/80 dark:border-zinc-800/80 shadow-sm-soft">
      <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-zinc-900">
        <div>
          <h3 className="text-sm font-extrabold uppercase text-slate-700 dark:text-zinc-300 flex items-center gap-2">
            <ClipboardList className="h-4.5 w-4.5 text-primary" />
            Project Material Requests Log
          </h3>
        </div>
      </div>

      <div className="rounded-lg border overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50 dark:bg-zinc-900">
            <TableRow>
              <TableHead className="w-[105px] text-xs">Date</TableHead>
              <TableHead className="min-w-[240px] text-xs">Requested Items</TableHead>
              <TableHead className="w-[170px] text-xs">Approved by Office</TableHead>
              <TableHead className="w-[170px] text-xs">Delivered</TableHead>
              <TableHead className="w-[60px] text-xs text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" />
                  <span className="text-xs text-muted-foreground mt-2 block">Loading requests...</span>
                </TableCell>
              </TableRow>
            ) : projectRequests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground text-xs italic">
                  No material requests found for this project.
                </TableCell>
              </TableRow>
            ) : (
              projectRequests.map((req) => {
                const requestItems = parseRequestItems(req.material, req.quantity);
                return (
                  <TableRow key={req.id}>
                    <TableCell className="font-mono text-xs">{formatDate(req.date)}</TableCell>
                    <TableCell className="py-2.5">
                      <div className="space-y-1.5">
                        {requestItems.map((item) => (
                          <div key={item.index} className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-xs text-foreground">
                              {requestItems.length > 1 ? `${item.index}. ` : ""}{item.material}
                            </span>
                            <Badge
                              variant="secondary"
                              className="font-bold text-[10px] px-1.5 py-0 h-5 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200/50"
                            >
                              {item.quantity.toLowerCase().startsWith("qty") ? item.quantity : `Qty: ${item.quantity}`}
                            </Badge>
                            {item.shade !== "—" && (
                              <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0 h-5 bg-slate-50 dark:bg-zinc-900">
                                Shade: {item.shade}
                              </Badge>
                            )}
                            {item.color !== "—" && (
                              <span className="text-[10px] text-muted-foreground font-medium">
                                ({item.color})
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          req.approved
                            ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/50"
                            : "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800/50"
                        }`}
                      >
                        {req.approved ? "Approved" : "Pending"}
                      </Badge>
                      {isAdmin && !req.approved && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleApprove(req)}
                          className="h-6 text-[10px] text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 font-bold px-2"
                        >
                          Approve
                        </Button>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          req.delivered
                            ? "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800/50"
                            : "bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 border-slate-200 dark:border-zinc-800"
                        }`}
                      >
                        {req.delivered ? "Delivered" : "Pending"}
                      </Badge>
                      {isAdmin && !req.delivered && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeliver(req)}
                          className="h-6 text-[10px] text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/30 font-bold px-2"
                        >
                          Mark Delivered
                        </Button>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-right text-xs">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDelete(req)}
                      className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 rounded-lg"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })
          )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
