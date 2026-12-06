import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useMasterData } from "../../hooks/use-master-data";
import { useAuth } from "../../context/AuthContext";
import { apiRequest } from "../../lib/api";
import { supabase } from "@/lib/realtime";
import { toast } from "../../hooks/use-toast";
import type { Interior, InteriorPayment, Project } from "../../types/master";
import {
  Briefcase,
  ChevronDown,
  ChevronUp,
  IndianRupee,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { DataTable } from "./DataTable";
import type { ColumnDef } from "./DataTable";
import { MasterForm } from "./MasterForm";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Badge } from "../ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { SearchableSelect } from "../ui/SearchableSelect";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../ui/table";
import { TYPOGRAPHY } from "@/config/typography";

const fmt = (n: number) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const STATUS_STYLES: Record<string, string> = {
  PENDING: "bg-amber-500/10 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
  ACTIVE: "bg-blue-500/10 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",
  COMPLETED: "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  DEFAULTER: "bg-rose-500/10 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
};

const Stat = ({
  title,
  value,
  variant,
  subtitle,
}: {
  title: string;
  value: string;
  variant?: "total" | "paid" | "due" | "commission";
  subtitle?: string;
}) => {
  const styles = {
    total: "bg-blue-50/80 dark:bg-blue-950/40 border-blue-200/60 dark:border-blue-800/40 text-blue-900 dark:text-blue-200",
    commission: "bg-amber-50/80 dark:bg-amber-950/40 border-amber-200/60 dark:border-amber-800/40 text-amber-900 dark:text-amber-200",
    paid: "bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200/60 dark:border-emerald-800/40 text-emerald-900 dark:text-emerald-200",
    due: "bg-rose-50/80 dark:bg-rose-950/40 border-rose-200/60 dark:border-rose-800/40 text-rose-900 dark:text-rose-200",
  };

  return (
    <div className={`border p-4 rounded-xl shadow-sm-soft ${variant ? styles[variant] : "border-border bg-card"}`}>
      <p
        className={`text-xs font-bold uppercase tracking-wider ${
          variant === "total"
            ? "text-blue-700 dark:text-blue-300"
            : variant === "commission"
            ? "text-amber-700 dark:text-amber-300"
            : variant === "paid"
            ? "text-emerald-700 dark:text-emerald-300"
            : variant === "due"
            ? "text-rose-700 dark:text-rose-300"
            : "text-muted-foreground"
        }`}
      >
        {title}
      </p>
      <p className="font-display font-extrabold text-2xl mt-1">{value}</p>
      {subtitle && (
        <p className="text-[11px] mt-1 opacity-80 font-medium">{subtitle}</p>
      )}
    </div>
  );
};

interface InteriorDashboardProps {
  interior: Interior;
  onBack: () => void;
  handleSave?: (data: any) => void;
}

export default function InteriorDashboard({
  interior,
  onBack,
  handleSave,
}: InteriorDashboardProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const queryClient = useQueryClient();
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const { data: projectData, isLoading } = useMasterData<Project>(
    "projects",
    true,
    { interiorId: interior.id }
  );

  // All projects lookup for optional project linking when recording commission payouts
  const allProjectsQuery = useMasterData<Project>("projects", isAdmin);
  const allProjectsList = useMemo(
    () => (Array.isArray(allProjectsQuery.data) ? allProjectsQuery.data : []),
    [allProjectsQuery.data]
  );

  const projects = useMemo(
    () => (Array.isArray(projectData) ? projectData : []),
    [projectData]
  );

  // Commission payment records for this interior designer
  const [paymentsList, setPaymentsList] = useState<InteriorPayment[]>([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);

  // Payment modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<InteriorPayment | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentType, setPaymentType] = useState<"OUTGOING" | "INCOMING">("OUTGOING");
  const [paymentMode, setPaymentMode] = useState("CASH");
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [paymentProject, setPaymentProject] = useState("");
  const [paymentProjectDisplay, setPaymentProjectDisplay] = useState("");
  const [paymentRemarks, setPaymentRemarks] = useState("");
  const [submittingPayment, setSubmittingPayment] = useState(false);

  const fetchPayments = async () => {
    if (!isAdmin) return;
    setPaymentsLoading(true);
    try {
      const logs = await apiRequest.fetchAll<InteriorPayment>("interior-payments", {
        interiorId: interior.id,
      });
      setPaymentsList(Array.isArray(logs) ? logs : []);
    } catch (err: any) {
      toast({
        title: "Error fetching commission payments",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setPaymentsLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) return;
    fetchPayments();

    const channel = supabase
      .channel(`db-interior-payments-${interior.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "interior_payments",
          filter: `interior_id=eq.${interior.id}`,
        },
        () => {
          fetchPayments();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [interior.id, isAdmin]);

  const paidCommission = useMemo(() => {
    return paymentsList.reduce((sum, p) => {
      const amt = Number(p.amount || 0);
      return p.type === "INCOMING" ? sum - amt : sum + amt;
    }, 0);
  }, [paymentsList]);

  const stats = useMemo(() => {
    const totalValue = projects.reduce(
      (sum, p) => sum + (Number(p.agreedPrice ?? p.totalAmount) || 0),
      0
    );
    const commissionRate = Number(interior.commissionFeePercentage) || 0;
    const totalCommission = (totalValue * commissionRate) / 100;
    const dueCommission = Math.max(0, totalCommission - paidCommission);

    return {
      totalValue,
      commissionRate,
      totalCommission,
      paidCommission,
      dueCommission,
    };
  }, [projects, interior, paidCommission]);

  const formatDate = (dateStr: any) => {
    if (!dateStr) return "—";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return "—";
      return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "—";
    }
  };

  const openCreatePaymentModal = () => {
    setEditingPayment(null);
    setPaymentAmount("");
    setPaymentRemarks("");
    setPaymentProject("");
    setPaymentProjectDisplay("");
    setPaymentType("OUTGOING");
    setPaymentMode("CASH");
    setPaymentDate(new Date().toISOString().split("T")[0]);
    setIsPaymentModalOpen(true);
  };

  const openEditPaymentModal = (p: InteriorPayment) => {
    setEditingPayment(p);
    setPaymentAmount(String(p.amount));
    setPaymentRemarks(p.remarks || "");
    setPaymentProject(p.projectId || "");
    setPaymentProjectDisplay(
      allProjectsList.find((pr) => pr.id === p.projectId)?.name ||
        p.project?.name ||
        p.projectName ||
        ""
    );
    setPaymentType(p.type || "OUTGOING");
    setPaymentMode(p.paymentMode || "CASH");
    setPaymentDate(
      p.paymentDate ? String(p.paymentDate).split("T")[0] : new Date().toISOString().split("T")[0]
    );
    setIsPaymentModalOpen(true);
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(paymentAmount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      toast({
        title: "Invalid payment amount",
        description: "Please enter a positive commission payout amount.",
        variant: "destructive",
      });
      return;
    }

    setSubmittingPayment(true);
    try {
      const payload = {
        interiorId: interior.id,
        projectId: paymentProject || null,
        amount: numericAmount,
        type: paymentType,
        paymentMode,
        paymentDate: new Date(paymentDate).toISOString(),
        remarks: paymentRemarks.trim() || null,
      };

      if (editingPayment) {
        await apiRequest.update("interior-payments", editingPayment.id, payload as any);
        toast({
          title: "Commission payment updated",
          description: "Successfully updated payment record.",
        });
      } else {
        await apiRequest.create<InteriorPayment>("interior-payments", payload as any);
        toast({
          title: "Commission payment recorded",
          description: `Recorded payout of ${fmt(numericAmount)}`,
        });
      }

      setIsPaymentModalOpen(false);
      setEditingPayment(null);
      fetchPayments();
      queryClient.invalidateQueries({ queryKey: ["interior-payments"] });
    } catch (err: any) {
      toast({
        title: "Failed to save payment",
        description: err.message || "Something went wrong.",
        variant: "destructive",
      });
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleDeletePayment = async (paymentId: string, amount: number) => {
    if (
      window.confirm(
        `Are you sure you want to remove this commission payment entry of ${fmt(amount)}?`
      )
    ) {
      try {
        await apiRequest.delete("interior-payments", paymentId);
        toast({
          title: "Payment entry removed",
          description: "Commission ledger updated successfully.",
        });
        fetchPayments();
        queryClient.invalidateQueries({ queryKey: ["interior-payments"] });
      } catch (err: any) {
        toast({
          title: "Delete failed",
          description: err.message,
          variant: "destructive",
        });
      }
    }
  };

  const columns = useMemo<ColumnDef<Project>[]>(
    () => [
      {
        key: "name",
        header: "Project",
        render: (p) => (
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/projects?id=${p.id}`);
            }}
            className="font-semibold text-primary hover:underline focus:outline-none text-left cursor-pointer"
          >
            {p.name ?? "—"}
          </button>
        ),
      },
      {
        key: "customerName",
        header: "Customer",
        render: (p) => (p as any).customer?.name ?? "—",
      },
      {
        key: "status",
        header: "Status",
        render: (p) => (
          <span
            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${
              STATUS_STYLES[p.status] ?? "bg-primary/10 text-primary"
            }`}
          >
            {p.status ?? "—"}
          </span>
        ),
      },
      {
        key: "totalAmount",
        header: "Contract Value",
        render: (p) => fmt(Number(p.agreedPrice ?? p.totalAmount) || 0),
      },
      {
        key: "commission",
        header: "Commission",
        render: (p) => {
          const val = Number(p.agreedPrice ?? p.totalAmount) || 0;
          const comm = (val * stats.commissionRate) / 100;
          return (
            <span className="font-semibold text-amber-600 dark:text-amber-400">
              {fmt(comm)}
            </span>
          );
        },
      },
      {
        key: "projectDate",
        header: "Date",
        render: (p) => formatDate(p.projectDate),
      },
    ],
    [navigate, stats.commissionRate]
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className={TYPOGRAPHY.pageTitle}>{interior.name}</h1>
          <p className={TYPOGRAPHY.mutedContent}>
            {interior.email || "No email"} • {interior.phonenumber || "No phone"}
          </p>
        </div>
        <button
          onClick={onBack}
          className="p-2 rounded-full hover:bg-muted border border-border text-muted-foreground transition duration-200"
          aria-label="Back to Interior Designers"
        >
          <X size={18} />
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <Stat title="Total Projects" value={String(projects.length)} />
        {isAdmin && (
          <>
            <Stat
              title="Contract Value"
              value={fmt(stats.totalValue)}
              variant="total"
              subtitle={`Rate: ${stats.commissionRate}%`}
            />
            <Stat
              title="Total Commission"
              value={fmt(stats.totalCommission)}
              variant="commission"
            />
            <Stat
              title="Paid Commission"
              value={fmt(stats.paidCommission)}
              variant="paid"
            />
            <Stat
              title="Due"
              value={fmt(stats.dueCommission)}
              variant={stats.dueCommission > 0 ? "due" : "paid"}
            />
          </>
        )}
      </div>

      {/* Assigned Projects Ledger */}
      <div className="bg-card rounded-xl border border-border p-5 shadow-sm-soft space-y-4">
        <div className="flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-primary" />
          <h2 className={TYPOGRAPHY.sectionHeading}>Assigned Projects</h2>
        </div>
        <DataTable
          columns={columns.filter(
            (c) => isAdmin || (c.key !== "totalAmount" && c.key !== "commission")
          )}
          data={projects}
          isLoading={isLoading}
        />
      </div>

      {/* Commission Payment History */}
      {isAdmin && (
        <div className="bg-card rounded-xl border border-border p-5 shadow-sm-soft space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <IndianRupee className="h-4 w-4 text-primary" />
              <h2 className={TYPOGRAPHY.sectionHeading}>Commission Payments</h2>
            </div>
            <Button onClick={openCreatePaymentModal} size="sm" className="font-bold text-xs">
              <Plus size={14} className="mr-1" />
              Log Payout
            </Button>
          </div>

          {paymentsLoading ? (
            <div className="flex flex-col items-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-primary mb-2" />
              <span className="text-xs text-muted-foreground">Loading commission payments...</span>
            </div>
          ) : paymentsList.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-xs">
              No commission payments recorded yet.
            </div>
          ) : (
            <div className="rounded-lg border border-border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Project</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Remarks</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="w-24 text-center">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paymentsList.map((p) => {
                    const projName = p.project?.name || p.projectName;
                    return (
                      <TableRow key={p.id}>
                        <TableCell className="text-xs font-medium text-muted-foreground">
                          {formatDate(p.paymentDate)}
                        </TableCell>
                        <TableCell className="font-semibold text-foreground">
                          {p.projectId && projName ? (
                            <button
                              onClick={() => navigate(`/projects?id=${p.projectId}`)}
                              className="text-primary hover:underline text-left cursor-pointer"
                            >
                              {projName}
                            </button>
                          ) : (
                            projName || "General Commission"
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px] uppercase font-bold">
                            {p.paymentMode || "CASH"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {p.remarks || "—"}
                        </TableCell>
                        <TableCell
                          className={`text-right font-bold ${
                            p.type === "INCOMING"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {p.type === "INCOMING" ? "+" : "-"}
                          {fmt(Number(p.amount))}
                        </TableCell>
                        <TableCell className="text-center space-x-1">
                          <button
                            type="button"
                            onClick={() => openEditPaymentModal(p)}
                            className="text-muted-foreground hover:text-primary p-1.5"
                            title="Edit payout"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePayment(p.id, Number(p.amount))}
                            className="text-muted-foreground hover:text-destructive p-1.5"
                            title="Delete payout"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}

      {/* Collapsible Interior Profile Information */}
      <div className="bg-card rounded-xl border border-border shadow-sm-soft overflow-hidden">
        <button
          type="button"
          onClick={() => setIsProfileOpen((prev) => !prev)}
          aria-expanded={isProfileOpen}
          className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-center gap-2">
            <h2 className={TYPOGRAPHY.sectionHeading}>Interior Designer Profile Information</h2>
          </div>
          {isProfileOpen ? (
            <ChevronUp className="h-5 w-5 text-muted-foreground shrink-0" />
          ) : (
            <ChevronDown className="h-5 w-5 text-muted-foreground shrink-0" />
          )}
        </button>

        {isProfileOpen && (
          <div className="px-5 pb-5 pt-2 border-t border-border/60">
            <MasterForm
              resource="interiors"
              initialData={interior}
              editing={true}
              onSubmit={(data) => {
                if (handleSave) handleSave(data);
                setIsProfileOpen(false);
              }}
              onCancel={() => setIsProfileOpen(false)}
            />
          </div>
        )}
      </div>

      {/* Log / Edit Commission Payment Modal */}
      {isAdmin && (
        <Dialog open={isPaymentModalOpen} onOpenChange={setIsPaymentModalOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {editingPayment ? "Edit Commission Payment" : "Log Commission Payment"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSavePayment} className="space-y-4 pt-2">
              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">
                  Project Site (Optional)
                </label>
                <SearchableSelect
                  value={paymentProject}
                  displayValue={paymentProjectDisplay}
                  options={allProjectsList.map((p) => ({ id: p.id, label: p.name }))}
                  placeholder="General commission payout (No specific site)"
                  allLabel="General commission payout (No specific site)"
                  onSearchChange={setPaymentProjectDisplay}
                  onSelect={(id, label) => {
                    setPaymentProject(id);
                    setPaymentProjectDisplay(id ? label : "");
                  }}
                  onClear={() => {
                    setPaymentProject("");
                    setPaymentProjectDisplay("");
                  }}
                  onEnter={(val) => allProjectsQuery.forceServerSearch(val)}
                  hasMoreBackend={allProjectsQuery.hasNextPage}
                  onLoadMore={allProjectsQuery.fetchNextPage}
                  isLoadingMore={allProjectsQuery.isFetchingNextPage}
                  isSearching={allProjectsQuery.isServerSearching}
                  totalCount={allProjectsQuery.totalCount}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">
                    Amount (₹) *
                  </label>
                  <Input
                    type="number"
                    required
                    min="1"
                    step="0.01"
                    placeholder="0.00"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="font-bold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">
                    Flow Type *
                  </label>
                  <select
                    value={paymentType}
                    onChange={(e) => setPaymentType(e.target.value as any)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-semibold focus:outline-none"
                  >
                    <option value="OUTGOING">Outgoing (Payout)</option>
                    <option value="INCOMING">Incoming (Recovery)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">
                    Payment Mode
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-semibold focus:outline-none"
                  >
                    <option value="CASH">Cash</option>
                    <option value="ONLINE">Online / UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-muted-foreground uppercase">
                    Payment Date *
                  </label>
                  <Input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-muted-foreground uppercase">
                  Remarks
                </label>
                <Input
                  placeholder="Optional notes or transaction ref..."
                  value={paymentRemarks}
                  onChange={(e) => setPaymentRemarks(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsPaymentModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submittingPayment}>
                  {submittingPayment && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                  {editingPayment ? "Update Payment" : "Save Payment"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
