import { useState, useMemo } from "react";
import { MasterPageLayout } from "./MasterPageLayout";
import { DataTable } from "./DataTable";
import type { ColumnDef } from "./DataTable";
import { useMasterData } from "../../hooks/use-master-data";
import { useAuth } from "../../context/AuthContext";
import type { Interior } from "../../types/master";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { MasterForm } from "./MasterForm";
import InteriorDashboard from "./InteriorDashboard";
import { LoadMoreFooter } from "../ui/LoadMoreFooter";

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

const columns: ColumnDef<Interior>[] = [
  { key: "name", header: "Name" },
  { key: "email", header: "Email", render: (i) => i.email ?? "—" },
  { key: "phonenumber", header: "Phone", render: (i) => i.phonenumber ?? "—" },
  { key: "address", header: "Address", render: (i) => i.address ?? "—" },
  {
    key: "commissionFeePercentage",
    header: "Commission Rate",
    render: (i) =>
      i.commissionFeePercentage != null
        ? `${Number(i.commissionFeePercentage).toFixed(2)}%`
        : "—",
  },
  {
    key: "createdAt",
    header: "Created At",
    render: (i) => formatDate(i.createdAt),
  },
];

export default function InteriorsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const visibleColumns = useMemo(
    () => columns.filter((c) => isAdmin || c.key !== "commissionFeePercentage"),
    [isAdmin]
  );
  const {
    data,
    isLoading,
    create,
    update,
    remove,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    totalCount,
    triggerSearch,
    forceServerSearch,
    isServerSearching,
  } = useMasterData<Interior>("interiors", true, undefined, true);

  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Interior | null>(null);
  const [dashboardItem, setDashboardItem] = useState<Interior | null>(null);

  const filtered = useMemo(() => {
    const items = Array.isArray(data) ? data : [];
    if (!search) return items;
    const term = search.toLowerCase();

    return items.filter(
      (i) =>
        i.name?.toLowerCase().includes(term) ||
        i.email?.toLowerCase().includes(term) ||
        String(i.phonenumber ?? "").includes(term) ||
        i.address?.toLowerCase().includes(term)
    );
  }, [data, search]);

  const handleSearch = (term: string) => {
    setSearch(term);
    const items = Array.isArray(data) ? data : [];
    const localHits = items.filter(
      (i) =>
        i.name?.toLowerCase().includes(term.toLowerCase()) ||
        i.email?.toLowerCase().includes(term.toLowerCase()) ||
        String(i.phonenumber ?? "").includes(term) ||
        i.address?.toLowerCase().includes(term.toLowerCase())
    );
    triggerSearch(term, localHits);
  };

  const handleSearchSubmit = (term: string) => {
    setSearch(term);
    forceServerSearch(term);
  };

  const handleSave = (formData: Partial<Interior>) => {
    if (editingItem) {
      update({ id: editingItem.id, data: formData });
    } else if (dashboardItem) {
      update({ id: dashboardItem.id, data: formData });
      setDashboardItem({ ...dashboardItem, ...formData } as Interior);
    } else {
      create(formData);
    }
    setIsModalOpen(false);
    setEditingItem(null);
  };

  const handleEdit = (item: Interior) => {
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const handleDelete = (item: Interior) => {
    if (
      window.confirm(`Are you sure you want to delete "${item.name}"?`)
    ) {
      remove(item.id);
    }
  };

  return (
    <>
      {!dashboardItem && (
        <MasterPageLayout
          title="Interior Designers"
          resource="interiors"
          searchPlaceholder="Search interior designers by name, phone or email..."
          onSearch={handleSearch}
          onSearchSubmit={handleSearchSubmit}
          onAdd={() => {
            setEditingItem(null);
            setIsModalOpen(true);
          }}
        >
          <DataTable
            data={filtered}
            columns={visibleColumns}
            isLoading={isLoading}
            onEdit={handleEdit}
            onDelete={handleDelete}
            onRowClick={(item) => setDashboardItem(item)}
          />

          <div className="rounded-xl border border-border overflow-hidden">
            <LoadMoreFooter
              loadedCount={filtered.length}
              totalCount={totalCount}
              hasNextPage={hasNextPage}
              isFetchingNextPage={isFetchingNextPage}
              onLoadMore={() => fetchNextPage()}
              itemLabel="interiors"
            />
          </div>
        </MasterPageLayout>
      )}

      {/* Designer Full-Page Details View */}
      {dashboardItem && !isModalOpen && (
        <InteriorDashboard
          interior={dashboardItem as any}
          onBack={() => setDashboardItem(null)}
          handleSave={handleSave}
        />
      )}

      {/* Create / Edit Modal */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingItem ? "Edit Interior Designer" : "Add Interior Designer"}
            </DialogTitle>
          </DialogHeader>
          <MasterForm
            resource="interiors"
            initialData={editingItem || undefined}
            editing={!!editingItem}
            onSubmit={handleSave}
            onCancel={() => {
              setIsModalOpen(false);
              setEditingItem(null);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
