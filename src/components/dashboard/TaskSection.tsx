import { useState, useMemo } from "react";
import { Plus, MoreVertical, Pencil, Trash2, Calendar, Flag, CircleDot, CheckCircle2 } from "lucide-react";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";
import { Badge } from "../ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { MasterForm } from "../masters/MasterForm";
import { useMasterData } from "../../hooks/use-master-data";
import type { Task, Priority, Status } from "../../types/master";
import { TYPOGRAPHY } from "@/config/typography";

const priorityColors: Record<Priority, string> = {
  HIGH: "bg-red-500/10 text-red-600 border-red-500/20 dark:bg-red-950/20 dark:text-red-400",
  MODERATE: "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:bg-amber-950/20 dark:text-amber-400",
  LOW: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:bg-emerald-950/20 dark:text-emerald-400",
};

const statusColors: Record<Status, string> = {
  TODO: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-900/20 dark:text-slate-400",
  INPROGRESS: "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:bg-blue-950/20 dark:text-blue-400",
  COMPLETED: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:bg-emerald-950/20 dark:text-emerald-400",
};

const statusLabels: Record<Status, string> = {
  TODO: "To Do",
  INPROGRESS: "In Progress",
  COMPLETED: "Completed",
};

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

export function TaskSection() {
  const { data, isLoading, create, update, remove } = useMasterData<Task>("tasks");

  const [isOpen, setIsOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Task | null>(null);
  const [viewItem, setViewItem] = useState<Task | null>(null);

  // Dashboard shows only active tasks; completed tasks remain in Tasks page
  const items = useMemo(
    () => (Array.isArray(data) ? data.filter((t) => t.status !== "COMPLETED") : []),
    [data]
  );

  const openCreate = () => {
    setEditingItem(null);
    setIsOpen(true);
  };

  const openEdit = (task: Task) => {
    setEditingItem(task);
    setIsOpen(true);
  };

  const handleDelete = (id: string) => {
    if (window.confirm("Are you sure you want to delete this task?")) {
      remove(id);
    }
  };

  const handleMarkDone = (id: string) => {
    update({ id, data: { status: "COMPLETED" } });
  };

  return (
    <div className="space-y-3.5 border rounded-xl border-border/80 bg-card p-4 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between pb-1 border-b border-border/40">
        <h3 className={`${TYPOGRAPHY.sectionHeading} select-none`}>Active Tasks</h3>
        <Button size="sm" onClick={openCreate} className="h-8 text-xs flex items-center gap-1">
          <Plus className="h-3.5 w-3.5" /> Add Task
        </Button>
      </div>

      {/* Task list */}
      {isLoading ? (
        <p className="text-muted-foreground text-sm font-semibold">Loading tasks...</p>
      ) : items.length === 0 ? (
        <p className="text-muted-foreground text-sm font-semibold">No active tasks scheduled.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 max-h-[60vh] overflow-y-auto pr-1">
          {items.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onView={() => setViewItem(task)}
              onEdit={() => openEdit(task)}
              onDelete={() => handleDelete(task.id)}
              onMarkDone={() => handleMarkDone(task.id)}
            />
          ))}
        </div>
      )}

      {/* View Modal */}
      <Dialog open={!!viewItem} onOpenChange={() => setViewItem(null)}>
        <DialogContent className="max-w-sm rounded-xl">
          <DialogHeader>
            <DialogTitle>Task Details</DialogTitle>
          </DialogHeader>

          {viewItem && (
            <div className="space-y-4 text-sm">
              <div className="space-y-3">
                <div>
                  <p className="text-muted-foreground text-xs uppercase font-semibold">Title</p>
                  <p className="font-semibold text-foreground break-words">{viewItem.title}</p>
                </div>

                {viewItem.description && (
                  <div>
                    <p className="text-muted-foreground text-xs uppercase font-semibold">Description</p>
                    <p className="text-foreground whitespace-pre-wrap break-words">{viewItem.description}</p>
                  </div>
                )}

                <div>
                  <p className="text-muted-foreground text-xs uppercase font-semibold">Project</p>
                  <p className="font-semibold text-foreground">{viewItem.project?.name || "—"}</p>
                </div>
              </div>

              <div className="border-t border-border pt-3 flex gap-2 flex-wrap">
                <Badge variant="outline" className={priorityColors[viewItem.priority]}>
                  <Flag className="h-3 w-3 mr-1" /> {viewItem.priority}
                </Badge>
                <Badge variant="secondary" className={statusColors[viewItem.status]}>
                  <CircleDot className="h-3 w-3 mr-1" /> {statusLabels[viewItem.status]}
                </Badge>
              </div>

              <div className="space-y-1.5 text-xs text-muted-foreground pt-1 border-t border-border">
                <div className="flex justify-between">
                  <span>Task Date</span>
                  <span className="font-semibold text-foreground">{formatDate(viewItem.taskDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Created At</span>
                  <span className="font-semibold text-foreground">{formatDate(viewItem.createdAt)}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => {
                    handleDelete(viewItem.id);
                    setViewItem(null);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                  Delete
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const saved = viewItem;
                    setViewItem(null);
                    openEdit(saved);
                  }}
                >
                  Edit Task
                </Button>
                <Button
                  size="sm"
                  className="bg-emerald-600 text-white hover:bg-emerald-700 font-semibold"
                  onClick={() => {
                    handleMarkDone(viewItem.id);
                    setViewItem(null);
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                  Done
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Create / Edit modal */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingItem ? "Edit Task" : "Add Task"}</DialogTitle>
          </DialogHeader>
          <MasterForm
            key={editingItem ? editingItem.id : "new-task"}
            resource="tasks"
            initialData={editingItem ?? undefined}
            editing={!!editingItem}
            onSubmit={(formData) => {
              if (editingItem) {
                update({ id: editingItem.id, data: formData });
              } else {
                create(formData);
              }
              setIsOpen(false);
              setEditingItem(null);
            }}
            onCancel={() => {
              setIsOpen(false);
              setEditingItem(null);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

interface TaskCardProps {
  task: Task;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onMarkDone: () => void;
}

function TaskCard({ task, onView, onEdit, onDelete, onMarkDone }: TaskCardProps) {
  return (
    <Card
      onClick={onView}
      className="relative cursor-pointer hover:shadow-md hover:border-primary/20 transition-all duration-200 border border-border"
    >
      <CardContent className="p-4 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <h4 className="font-bold text-foreground leading-snug break-words text-sm pt-0.5">
            {task.title}
          </h4>

          <div
            className="flex items-center gap-1 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2.5 text-xs text-emerald-600 border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 dark:border-emerald-800 dark:hover:bg-emerald-950/40 font-medium"
              onClick={onMarkDone}
            >
              <CheckCircle2 className="h-3.5 w-3.5 mr-1 text-emerald-600" />
              Done
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7 p-0 rounded-full hover:bg-muted">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={onMarkDone}
                  className="text-emerald-600 focus:text-emerald-600 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5 mr-2 text-emerald-600" /> Done
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onEdit}>
                  <Pencil className="h-3.5 w-3.5 mr-2 text-primary" /> Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={onDelete}
                  className="text-destructive focus:text-destructive cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-2 text-destructive" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {task.description && (
          <p className="text-xs text-muted-foreground line-clamp-2">
            {task.description}
          </p>
        )}

        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase shrink-0 ${
              priorityColors[task.priority]
            }`}
          >
            {task.priority}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase shrink-0 ${
              statusColors[task.status]
            }`}
          >
            {statusLabels[task.status]}
          </span>
        </div>

        <div className="flex items-center justify-between text-xs text-muted-foreground pt-1.5 border-t border-border/50">
          <div className="flex items-center gap-1.5 min-w-0">
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{formatDate(task.taskDate)}</span>
          </div>
          {task.project?.name && (
            <span className="text-[10px] font-semibold text-primary truncate max-w-[50%]" title={task.project.name}>
              {task.project.name}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
