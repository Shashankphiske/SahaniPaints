import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMasterData } from "../../hooks/use-master-data";
import { useAuth } from "../../context/AuthContext";
import type { Customer, Project, ProjectPayment } from "../../types/master";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { MasterForm } from "./MasterForm";
import { DataTable } from "./DataTable";
import type { ColumnDef } from "./DataTable";
import { TYPOGRAPHY } from "@/config/typography";

const fmt = (n: number) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const Stat = ({
  title,
  value,
  variant,
  subtitle,
}: {
  title: string;
  value: string;
  variant?: "total" | "paid" | "due";
  subtitle?: string;
}) => {
  const styles = {
    total: "bg-blue-50/80 dark:bg-blue-950/40 border-blue-200/60 dark:border-blue-800/40 text-blue-900 dark:text-blue-200",
    paid: "bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200/60 dark:border-emerald-800/40 text-emerald-900 dark:text-emerald-200",
    due: "bg-rose-50/80 dark:bg-rose-950/40 border-rose-200/60 dark:border-rose-800/40 text-rose-900 dark:text-rose-200",
  };

  return (
    <div className={`border p-4 rounded-xl shadow-sm-soft ${variant ? styles[variant] : "border-border bg-card"}`}>
      <p className={`text-xs font-bold uppercase tracking-wider ${
        variant === "total" ? "text-blue-700 dark:text-blue-300" :
        variant === "paid" ? "text-emerald-700 dark:text-emerald-300" :
        variant === "due" ? "text-rose-700 dark:text-rose-300" :
        "text-muted-foreground"
      }`}>{title}</p>
      <p className="font-display font-extrabold text-2xl mt-1">{value}</p>
      {subtitle && (
        <p className="text-[11px] mt-1 opacity-80 font-medium">{subtitle}</p>
      )}
    </div>
  );
};

export default function CustomerDashboard({
  customer,
  onBack,
  handleSave,
  customerId,
}: {
  customer?: Customer;
  onBack: () => void;
  handleSave?: any;
  customerId?: string;
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const activeCustomerId = customerId || customer?.id;

  // Fetch projects related to the customer
  const { data: projectData, isLoading: isProjectsLoading } = useMasterData<Project>(
    "projects",
    !!activeCustomerId,
    { customerId: activeCustomerId }
  );

  // Fetch all project payments linked to this customer (including deleted projects)
  const { data: paymentData, isLoading: isPaymentsLoading } = useMasterData<ProjectPayment>(
    "project-payments",
    isAdmin && !!activeCustomerId,
    { customerId: activeCustomerId }
  );

  // Fetch customer details if only customerId was passed
  const { data: customerData, isLoading: isCustomerLoading, update: updateCustomer } = useMasterData<Customer>(
    "customers",
    customerId ? true : false,
    { id: customerId }
  );

  const projects = useMemo(
    () => (Array.isArray(projectData) ? projectData : []),
    [projectData]
  );

  const projectPayments = useMemo(
    () => (Array.isArray(paymentData) ? paymentData : []),
    [paymentData]
  );

  const handleCustomerSave = (formData: any) => {
    const idToUpdate = customerId || customer?.id;
    if (idToUpdate) {
      updateCustomer({ id: idToUpdate, data: formData });
    }
  };

  const stats = useMemo(() => {
    let total = 0;
    let activeReceived = 0;
    projects.forEach((p) => {
      total += Number(p.agreedPrice ?? p.totalAmount) || 0;
      activeReceived += Number(p.paid) || 0;
    });
    let deletedReceived = 0;
    projectPayments.forEach((pay) => {
      if (!pay.projectId) {
        const amt = Number(pay.amount) || 0;
        deletedReceived += pay.type === "OUTGOING" ? -amt : amt;
      }
    });
    return {
      total,
      activeReceived,
      deletedReceived,
      received: activeReceived + deletedReceived,
      due: Math.max(0, total - activeReceived),
    };
  }, [projects, projectPayments]);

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
        key: "status",
        header: "Status",
        render: (p) => (
          <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary uppercase">
            {p.status ?? "—"}
          </span>
        ),
      },
      {
        key: "totalAmount",
        header: "Amount",
        render: (p) => fmt(Number(p.agreedPrice ?? p.totalAmount) || 0),
      },
      {
        key: "paid",
        header: "Received",
        render: (p) => (
          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
            {fmt(Number(p.paid) || 0)}
          </span>
        ),
      },
      {
        key: "due",
        header: "Due",
        render: (p) => {
          const due = Math.max(0, (Number(p.agreedPrice ?? p.totalAmount) || 0) - (Number(p.paid) || 0));
          return (
            <span className={`font-semibold ${due > 0 ? "text-destructive" : "text-emerald-600 dark:text-emerald-400"}`}>
              {fmt(due)}
            </span>
          );
        },
      },
      {
        key: "projectDate",
        header: "Date",
        render: (p) =>
          p.projectDate
            ? new Date(p.projectDate).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : "—",
      },
    ],
    []
  );

  const paymentColumns = useMemo<ColumnDef<ProjectPayment>[]>(
    () => [
      {
        key: "paymentDate",
        header: "Date",
        render: (pay) =>
          pay.paymentDate
            ? new Date(pay.paymentDate).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : "—",
      },
      {
        key: "projectName",
        header: "Project",
        render: (pay) => {
          const name = pay.project?.name || pay.projectName || "—";
          if (pay.projectId) {
            return (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(`/projects?id=${pay.projectId}`);
                }}
                className="font-semibold text-primary hover:underline focus:outline-none text-left cursor-pointer"
              >
                {name}
              </button>
            );
          }
          return (
            <span className="font-semibold text-foreground">{name}</span>
          );
        },
      },
      {
        key: "paymentMode",
        header: "Mode",
        render: (pay) => (
          <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-muted text-foreground uppercase">
            {pay.paymentMode || "CASH"}
          </span>
        ),
      },
      {
        key: "amount",
        header: "Amount",
        render: (pay) => {
          const isOutgoing = pay.type === "OUTGOING";
          return (
            <span
              className={`font-bold ${
                isOutgoing
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {isOutgoing ? "-" : "+"}
              {fmt(Number(pay.amount) || 0)}
            </span>
          );
        },
      },
      {
        key: "remarks",
        header: "Remarks",
        render: (pay) => (
          <span className="text-muted-foreground">{pay.remarks || "—"}</span>
        ),
      },
    ],
    [navigate]
  );

  const activeCustomer = customer || (customerData && customerData[0]);

  return (
    <div className="space-y-6">
      {(!customerId || !isCustomerLoading) && (
        <>
          <div className="flex items-start justify-between">
            <div>
              <h1 className={TYPOGRAPHY.pageTitle}>{activeCustomer?.name}</h1>
              <p className={TYPOGRAPHY.mutedContent}>Detailed Client Ledger & Details</p>
            </div>
            <button
              onClick={onBack}
              className="p-2 rounded-full hover:bg-muted border border-border text-muted-foreground transition duration-200"
            >
              <X size={18} />
            </button>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Stat title="Total Projects" value={String(projects.length)} />
            {isAdmin && (
              <>
                <Stat title="Total Value" value={fmt(stats.total)} variant="total" />
                <Stat
                  title="Received"
                  value={fmt(stats.received)}
                  variant="paid"
                  subtitle={
                    stats.deletedReceived > 0
                      ? `Includes ${fmt(stats.deletedReceived)} from deleted projects`
                      : undefined
                  }
                />
                <Stat title="Due Balance" value={fmt(stats.due)} variant="due" />
              </>
            )}
          </div>

          {/* Projects List */}
          <div className="bg-card rounded-xl border border-border p-5 shadow-sm-soft space-y-4">
            <h2 className={TYPOGRAPHY.sectionHeading}>Active Projects</h2>
            <DataTable
              columns={columns.filter((c) => isAdmin || (c.key !== "totalAmount" && c.key !== "paid" && c.key !== "due"))}
              data={projects}
              isLoading={isProjectsLoading}
            />
          </div>

          {/* Payment History (includes retained payments from deleted projects) */}
          {isAdmin && (
            <div className="bg-card rounded-xl border border-border p-5 shadow-sm-soft space-y-4">
              <h2 className={TYPOGRAPHY.sectionHeading}>Payment History</h2>
              <DataTable
                columns={paymentColumns}
                data={projectPayments}
                isLoading={isPaymentsLoading}
              />
            </div>
          )}

          {/* Customer Profile Editing Form (Collapsible) */}
          {activeCustomer && (
            <div className="bg-card rounded-xl border border-border shadow-sm-soft overflow-hidden">
              <button
                type="button"
                onClick={() => setIsProfileOpen((prev) => !prev)}
                aria-expanded={isProfileOpen}
                className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-muted/30 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <h2 className={TYPOGRAPHY.sectionHeading}>Customer Profile Information</h2>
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
                    resource="customers"
                    initialData={activeCustomer}
                    editing={true}
                    onSubmit={handleSave || handleCustomerSave}
                    onCancel={() => setIsProfileOpen(false)}
                  />
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
