import { useState, useEffect, useRef, useMemo } from "react";
import { useMasterData } from "../../hooks/use-master-data";
import { apiRequest } from "../../lib/api";
import type { Project, Area, Color, ProjectAreaColor } from "../../types/master";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Badge } from "../ui/badge";
import { toast } from "../../hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { SearchableSelect } from "../ui/SearchableSelect";
import {
  FolderOpen,
  Plus,
  Trash2,
  Search,
  Paintbrush,
  Loader2,
  Layers,
  ChevronDown,
  ChevronRight,
  ArrowLeft,
  Copy,
  Upload,
  Download,
} from "lucide-react";

// Generate clean initials (e.g. "Living Room" -> "LR")
const getInitials = (name: string) => {
  if (!name) return "PR";
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

// Return a tailored color scheme for project avatars based on name hash
const getAvatarColor = (name: string) => {
  return "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20";
};

export default function SiteColorsPage() {
  const projectsQuery = useMasterData<Project>("projects");
  const projectsData = projectsQuery.data;
  const loadingProjects = projectsQuery.isLoading;
  const colorsQuery = useMasterData<Color>("colors");
  const areasQuery = useMasterData<Area>("areas");
  const colorsData = colorsQuery.data;
  const globalAreasData = areasQuery.data;

  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [mappings, setMappings] = useState<ProjectAreaColor[]>([]);
  const [loadingMappings, setLoadingMappings] = useState(false);

  // Search keyword for projects list sidebar filter
  const [projectSearch, setProjectSearch] = useState("");

  // Modal states for mapping colors
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedArea, setSelectedArea] = useState<Area | null>(null);
  const [modalColorName, setModalColorName] = useState("");
  const [modalShade, setModalShade] = useState("");
  const [modalAreaSearch, setModalAreaSearch] = useState("");
  const [modalAreaOpen, setModalAreaOpen] = useState(false);
  const modalAreaRef = useRef<HTMLDivElement>(null);
  const [creatingArea, setCreatingArea] = useState(false);
  const [modalDescription, setModalDescription] = useState("");

  // Modal states for duplicating mappings from another project
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
  const [duplicateSourceProject, setDuplicateSourceProject] = useState<Project | null>(null);
  const [modalDupProjectSearch, setModalDupProjectSearch] = useState("");
  const [modalDupProjectOpen, setModalDupProjectOpen] = useState(false);
  const modalDupProjectRef = useRef<HTMLDivElement>(null);
  const [copyingMappings, setCopyingMappings] = useState(false);

  // Click outside utility for dropdowns
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (modalAreaRef.current && !modalAreaRef.current.contains(e.target as Node)) {
        setModalAreaOpen(false);
      }
      if (modalDupProjectRef.current && !modalDupProjectRef.current.contains(e.target as Node)) {
        setModalDupProjectOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Fetch color mappings for the selected project
  const fetchProjectColorMappings = async (projectId: string) => {
    setLoadingMappings(true);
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
      setLoadingMappings(false);
    }
  };

  useEffect(() => {
    if (selectedProject) {
      fetchProjectColorMappings(selectedProject.id);
    } else {
      setMappings([]);
    }
  }, [selectedProject]);

  const openAddModal = () => {
    setSelectedArea(null);
    setModalAreaSearch("");
    setModalColorName("");
    setModalShade("");
    setModalDescription("");
    setModalAreaOpen(false);
    setIsAddModalOpen(true);
  };

  const openDuplicateModal = () => {
    setDuplicateSourceProject(null);
    setModalDupProjectSearch("");
    setModalDupProjectOpen(false);
    setIsDuplicateModalOpen(true);
  };

  // Global areas (full list — modal handles local search & 20-row pagination)
  const filteredGlobalAreas = useMemo(() => {
    return Array.isArray(globalAreasData) ? globalAreasData : [];
  }, [globalAreasData]);

  // Create global area inline
  const handleCreateGlobalAreaInline = async (name: string) => {
    if (!name.trim()) return;
    setCreatingArea(true);
    try {
      const created = await apiRequest.create<Area>("areas", { name: name.trim() });
      const fullCreated = { ...created, name: name.trim() };
      setSelectedArea(fullCreated);
      setModalAreaSearch(name.trim());
      setModalAreaOpen(false);
      toast({
        title: "Area created",
        description: `Created global area "${created.name}".`,
      });
    } catch (err: any) {
      toast({
        title: "Failed to create area",
        description: err.message || "An error occurred.",
        variant: "destructive",
      });
    } finally {
      setCreatingArea(false);
    }
  };

  // Save color-area mapping to project
  const handleSaveMapping = async () => {
    if (!selectedProject) return;
    if (!selectedArea) {
      toast({
        title: "Area required",
        description: "Please select or create a site room area.",
        variant: "destructive",
      });
      return;
    }
    const shadeVal = modalShade.trim();
    if (!shadeVal) {
      toast({
        title: "Shade number required",
        description: "Shade number is compulsory.",
        variant: "destructive",
      });
      return;
    }

    const colorNameVal = modalColorName.trim() || shadeVal;

    setCreatingArea(true);
    try {
      // Find or create color in colors catalog
      let colorRecord: Color | undefined = colorsData?.find(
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

      // Check duplicate
      const isDuplicate = mappings.some(
        (m) => m.areaId === selectedArea.id && m.colorId === colorRecord!.id
      );
      if (isDuplicate) {
        toast({
          title: "Mapping already exists",
          description: `"${colorNameVal}" (${shadeVal}) is already assigned to "${selectedArea.name}".`,
          variant: "destructive",
        });
        setCreatingArea(false);
        return;
      }

      const payload = {
        projectId: selectedProject.id,
        areaId: selectedArea.id,
        colorId: colorRecord.id,
        description: modalDescription.trim() || null,
      };
      const result = await apiRequest.create<ProjectAreaColor>("project-area-colors", payload);

      const mappingWithColor: ProjectAreaColor = {
        ...result,
        projectId: selectedProject.id,
        areaId: selectedArea.id,
        colorId: colorRecord.id,
        description: modalDescription.trim() || null,
        area: selectedArea,
        color: colorRecord,
      };

      setMappings((prev) => [mappingWithColor, ...prev]);
      setIsAddModalOpen(false);
      toast({
        title: "Mapping created",
        description: `Successfully mapped Color "${colorNameVal}" and Shade "${shadeVal}" to "${selectedArea.name}".`,
      });
    } catch (err: any) {
      toast({
        title: "Failed to map color",
        description: err.message || "An error occurred.",
        variant: "destructive",
      });
    } finally {
      setCreatingArea(false);
    }
  };

  // Duplicate color mappings from another project
  const handleDuplicateMappings = async () => {
    if (!selectedProject || !duplicateSourceProject) return;

    setCopyingMappings(true);
    try {
      // 1. Fetch source project color mappings
      const sourceMappings = await apiRequest.fetchAll<ProjectAreaColor>("project-area-colors", {
        projectId: duplicateSourceProject.id,
      });

      if (!Array.isArray(sourceMappings) || sourceMappings.length === 0) {
        toast({
          title: "No mappings found",
          description: `"${duplicateSourceProject.name}" has no color mappings configured.`,
          variant: "destructive",
        });
        return;
      }

      // 2. Filter out mappings that already exist in target project
      const existingKeySet = new Set(mappings.map((m) => `${m.areaId}_${m.colorId}`));
      const newMappingsToCopy = sourceMappings.filter(
        (sm) => !existingKeySet.has(`${sm.areaId}_${sm.colorId}`)
      );

      if (newMappingsToCopy.length === 0) {
        toast({
          title: "All mappings already exist",
          description: `All color mappings from "${duplicateSourceProject.name}" are already configured here.`,
        });
        setIsDuplicateModalOpen(false);
        return;
      }

      // 3. Create mappings in database
      const createdMappings: ProjectAreaColor[] = [];
      for (const sm of newMappingsToCopy) {
        if (!sm.area || !sm.color) continue;
        const payload = {
          projectId: selectedProject.id,
          areaId: sm.areaId,
          colorId: sm.colorId,
          description: sm.description || null,
        };
        const result = await apiRequest.create<ProjectAreaColor>("project-area-colors", payload);
        createdMappings.push({
          ...result,
          projectId: selectedProject.id,
          areaId: sm.areaId,
          colorId: sm.colorId,
          description: sm.description || null,
          area: sm.area,
          color: sm.color,
        });
      }

      setMappings((prev) => [...createdMappings, ...prev]);
      setIsDuplicateModalOpen(false);
      toast({
        title: "Mappings duplicated",
        description: `Successfully duplicated ${createdMappings.length} color mapping(s) from "${duplicateSourceProject.name}".`,
      });
    } catch (err: any) {
      toast({
        title: "Failed to duplicate mappings",
        description: err.message || "An error occurred.",
        variant: "destructive",
      });
    } finally {
      setCopyingMappings(false);
    }
  };

  // Unassign Color from Area
  const handleUnassignColor = async (areaId: string, mappingId: string, colorName: string) => {
    if (!window.confirm("Are you sure you want to remove this color mapping?")) {
      return;
    }
    try {
      await apiRequest.delete("project-area-colors", mappingId);
      setMappings((prev) => prev.filter((m) => m.id !== mappingId));
      toast({
        title: "Color unassigned",
        description: `Removed "${colorName}" mapping.`,
      });
    } catch (err: any) {
      toast({
        title: "Failed to unassign color",
        description: err.message || "An error occurred.",
        variant: "destructive",
      });
    }
  };

  const importFileInputRef = useRef<HTMLInputElement>(null);

  const exportSiteColorsCSV = () => {
    if (!selectedProject) return;
    const headers = ["Area", "Color", "Shade", "Stage", "Description"];
    const rows = mappings.map(m => [
      m.area?.name || "",
      m.color?.name || "",
      m.color?.shade || "",
      m.stage || "Putty",
      m.description || ""
    ].map(val => {
      const strVal = String(val).replace(/"/g, '""');
      return strVal.includes(",") || strVal.includes("\n") || strVal.includes('"') ? `"${strVal}"` : strVal;
    }).join(","));

    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    const safeName = selectedProject.name.replace(/[^a-zA-Z0-9_-]/g, "_");
    link.setAttribute("download", `site_colors_${safeName}_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "Export completed",
      description: `Exported ${mappings.length} color mapping records for ${selectedProject.name}.`,
    });
  };

  const parseCSVRows = (text: string): string[][] => {
    const cleanText = text.replace(/^\uFEFF/, "");
    const result: string[][] = [];
    let row: string[] = [];
    let cell = "";
    let insideQuote = false;

    for (let i = 0; i < cleanText.length; i++) {
      const char = cleanText[i];
      const nextChar = cleanText[i + 1];

      if (insideQuote) {
        if (char === '"') {
          if (nextChar === '"') {
            cell += '"';
            i++;
          } else {
            insideQuote = false;
          }
        } else {
          cell += char;
        }
      } else {
        if (char === '"') {
          insideQuote = true;
        } else if (char === ',') {
          row.push(cell.trim());
          cell = "";
        } else if (char === '\r' || char === '\n') {
          row.push(cell.trim());
          cell = "";
          if (row.length > 0 && row.some(x => x !== "")) {
            result.push(row);
          }
          row = [];
          if (char === '\r' && nextChar === '\n') {
            i++;
          }
        } else {
          cell += char;
        }
      }
    }
    if (cell !== "" || row.length > 0) {
      row.push(cell.trim());
      if (row.some(x => x !== "")) {
        result.push(row);
      }
    }
    return result;
  };

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedProject) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      toast({
        title: "Invalid file format",
        description: "Please upload a valid CSV file.",
        variant: "destructive",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const rows = parseCSVRows(text);
        if (rows.length <= 1) {
          toast({
            title: "Empty CSV",
            description: "CSV file contains no data rows.",
            variant: "destructive",
          });
          return;
        }

        const headers = rows[0].map(h => h.trim().toLowerCase());
        const areaIdx = headers.findIndex(h => h.includes("area"));
        const colorIdx = headers.findIndex(h => h === "color" || h.includes("color name"));
        const shadeIdx = headers.findIndex(h => h.includes("shade"));
        const stageIdx = headers.findIndex(h => h.includes("stage"));
        const descIdx = headers.findIndex(h => h.includes("desc") || h.includes("remark"));

        if (areaIdx === -1 || (colorIdx === -1 && shadeIdx === -1)) {
          toast({
            title: "Invalid CSV format",
            description: 'CSV must contain at least "Area" and ("Color" or "Shade") columns.',
            variant: "destructive",
          });
          return;
        }

        let importedCount = 0;
        let skippedCount = 0;

        for (let i = 1; i < rows.length; i++) {
          const cells = rows[i];
          const areaName = cells[areaIdx]?.trim();
          const shadeVal = shadeIdx !== -1 ? cells[shadeIdx]?.trim() : "";
          const colorName = colorIdx !== -1 ? cells[colorIdx]?.trim() : shadeVal;
          const stageVal = stageIdx !== -1 ? cells[stageIdx]?.trim() : "Putty";
          const descVal = descIdx !== -1 ? cells[descIdx]?.trim() : "";

          if (!areaName || (!shadeVal && !colorName)) continue;

          // Find or create area
          let area = globalAreasData?.find(a => a.name.toLowerCase().trim() === areaName.toLowerCase());
          if (!area) {
            area = await apiRequest.create<Area>("areas", { name: areaName });
          }

          // Find or create color
          const finalShade = shadeVal || colorName;
          const finalColorName = colorName || shadeVal;
          let color = colorsData?.find(c => 
            c.shade?.toLowerCase().trim() === finalShade.toLowerCase() &&
            c.name?.toLowerCase().trim() === finalColorName.toLowerCase()
          );
          if (!color) {
            color = await apiRequest.create<Color>("colors", {
              name: finalColorName,
              shade: finalShade,
            });
          }

          // Check if already mapped
          const alreadyMapped = mappings.some(m => m.areaId === area!.id && m.colorId === color!.id);
          if (alreadyMapped) {
            skippedCount++;
            continue;
          }

          await apiRequest.create("project-area-colors", {
            projectId: selectedProject.id,
            areaId: area.id,
            colorId: color.id,
            stage: stageVal || "Putty",
            description: descVal || null,
          });
          importedCount++;
        }

        toast({
          title: "Import complete",
          description: `Successfully imported ${importedCount} color mapping(s).${skippedCount > 0 ? ` Skipped ${skippedCount} duplicate(s).` : ""}`,
        });

        await fetchProjectColorMappings(selectedProject.id);
      } catch (err: any) {
        toast({
          title: "Import failed",
          description: err.message || "Failed to parse or import CSV.",
          variant: "destructive",
        });
      }
    };
    reader.readAsText(file);
    if (importFileInputRef.current) importFileInputRef.current.value = "";
  };

  // Filter projects by search query in list
  const filteredProjects = useMemo(() => {
    const list = Array.isArray(projectsData) ? projectsData : [];
    const term = projectSearch.toLowerCase().trim();
    if (!term) return list;
    return list.filter((p) => p.name?.toLowerCase().includes(term) || p.customer?.name?.toLowerCase().includes(term));
  }, [projectsData, projectSearch]);


  // Filter project dropdown list to duplicate from
  const filteredDupSourceProjects = useMemo(() => {
    const list = Array.isArray(projectsData) ? projectsData : [];
    return list.filter((p) => p.id !== selectedProject?.id);
  }, [projectsData, selectedProject]);

  if (!selectedProject) {
    return (
      <div className="space-y-6 sm:space-y-8 animate-fade-in w-full">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 font-display flex items-center gap-2.5">
              <Paintbrush className="h-7 w-7 text-primary animate-pulse" />
              Site Colors Mapping
            </h1>
          </div>
        </div>

        {/* Search & Filter Header */}
        <Card className="border border-slate-200/80 dark:border-zinc-800/80 shadow-md bg-white/70 dark:bg-zinc-950/70 backdrop-blur-md rounded-2xl">
          <CardContent className="p-4 flex items-center justify-between gap-4">
            <div className="relative w-full max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                className="pl-10 rounded-xl border-slate-200 dark:border-zinc-850"
                placeholder="Search paint projects by name or customer..."
                value={projectSearch}
                onChange={(e) => setProjectSearch(e.target.value)}
              />
            </div>
            <Badge className="bg-primary/10 text-primary border-primary/20 hover:bg-primary/20 text-xs px-3.5 py-1.5 font-bold rounded-full select-none shadow-sm shrink-0">
              {filteredProjects.length} Active Sites
            </Badge>
          </CardContent>
        </Card>

        {/* Projects Grid List */}
        {loadingProjects ? (
          <div className="flex flex-col items-center justify-center py-32 gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-semibold text-slate-500 animate-pulse">Loading active projects...</p>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="p-20 text-center rounded-2xl bg-white/40 dark:bg-zinc-950/40 border border-slate-200 dark:border-zinc-800 flex flex-col items-center justify-center space-y-4">
            <FolderOpen className="h-12 w-12 text-slate-300 dark:text-zinc-700 animate-bounce" />
            <div className="space-y-1.5">
              <h3 className="font-extrabold text-slate-800 dark:text-slate-200 text-base tracking-tight">
                No Projects Found
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-450 max-w-sm">
                Try searching for a different keyword or add a new project in the projects master database page.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProjects.map((p) => (
              <Card
                key={p.id}
                className="group border border-slate-200/70 hover:border-primary/50 dark:border-zinc-800/80 dark:hover:border-primary/50 shadow-sm hover:shadow-xl transition-all duration-300 bg-white/70 dark:bg-zinc-950/70 rounded-2xl overflow-hidden cursor-pointer hover:scale-[1.01]"
                onClick={() => setSelectedProject(p)}
              >
                <CardContent className="p-6 flex flex-col justify-between h-44 bg-white dark:bg-zinc-950">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className={`h-11 w-11 rounded-xl flex items-center justify-center font-black text-sm border shadow-inner ${getAvatarColor(p.name)}`}>
                        {getInitials(p.name)}
                      </div>
                      <div className="space-y-0.5 max-w-[160px] md:max-w-[200px] truncate">
                        <h3 className="font-black text-slate-900 dark:text-slate-100 text-sm tracking-tight truncate leading-tight group-hover:text-primary transition-colors">
                          {p.name}
                        </h3>
                        <p className="text-[11px] text-slate-400 dark:text-zinc-500 font-bold truncate">
                          Customer: {p.customer?.name || "—"}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 text-slate-300 dark:text-zinc-700 group-hover:text-primary group-hover:translate-x-1 transition-all duration-300" />
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 dark:border-zinc-900/60 pt-4 mt-auto">
                    <span className="text-[10px] text-slate-400 font-bold font-mono">
                      Scheduled: {p.projectDate ? new Date(p.projectDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                    </span>
                    <Badge variant="outline" className="text-[10px] font-bold py-0.5 px-2 border-slate-200 dark:border-zinc-800 text-slate-500">
                      Configure Mappings
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in w-full">
      {/* Back to Projects link */}
      <div className="flex items-center">
        <Button
          variant="ghost"
          size="sm"
          className="text-xs font-bold text-slate-500 hover:text-primary flex items-center gap-1 bg-white/40 dark:bg-zinc-900/40 border border-slate-200/50 dark:border-zinc-800/50 rounded-xl px-3 py-1.5 shadow-sm"
          onClick={() => setSelectedProject(null)}
        >
          <ArrowLeft className="h-4 w-4" /> Back to Sites
        </Button>
      </div>

      {/* Selected Project Details Banner Card */}
      <Card className="border border-slate-200/80 dark:border-zinc-800/80 shadow-md bg-white/70 dark:bg-zinc-950/70 backdrop-blur-md rounded-2xl overflow-hidden animate-fade-in">
        <div className="p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50/40 dark:bg-zinc-900/30">
          <div className="flex items-center gap-4">
            <div className={`h-14 w-14 rounded-xl flex items-center justify-center font-black text-lg border shadow-sm ${getAvatarColor(selectedProject.name)}`}>
              {getInitials(selectedProject.name)}
            </div>
            <div className="space-y-0.5">
              <p className="text-[10px] font-bold text-primary uppercase tracking-widest">
                Paint Site Details
              </p>
              <h3 className="font-extrabold text-slate-900 dark:text-slate-100 text-xl tracking-tight leading-tight">
                {selectedProject.name}
              </h3>
              <p className="text-xs text-slate-500 font-semibold">
                Customer: {selectedProject.customer?.name || "—"} • Scheduled: {selectedProject.projectDate ? new Date(selectedProject.projectDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
              </p>
            </div>
          </div>
          <Badge className="bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/50 text-xs px-3.5 py-1.5 font-bold rounded-full select-none shadow-sm shrink-0">
            {mappings.length} Color Schemes Assigned
          </Badge>
        </div>
      </Card>

      {/* Mappings Table list card */}
      {loadingMappings ? (
        <div className="flex flex-col items-center justify-center py-24 bg-white/40 dark:bg-zinc-950/40 rounded-2xl border border-slate-200 dark:border-zinc-800">
          <Loader2 className="h-8 w-8 animate-spin text-primary mb-3" />
          <p className="text-sm font-semibold text-slate-500 animate-pulse">
            Fetching mapping assignments...
          </p>
        </div>
      ) : mappings.length === 0 ? (
        <Card className="border border-slate-200 dark:border-zinc-800/80 shadow-md rounded-2xl bg-white dark:bg-zinc-950">
          <CardHeader className="p-6 border-b border-slate-100 dark:border-zinc-900/60 flex flex-row items-center justify-between">
            <div className="space-y-0.5">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Layers className="h-4 w-4 text-primary" />
                Room Color Schemes
              </CardTitle>
              <CardDescription className="text-xs">
                Configure what color and shade allocations are applied to specific site rooms.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="file"
                ref={importFileInputRef}
                onChange={handleImportCSV}
                accept=".csv"
                className="hidden"
              />
              <Button
                onClick={() => importFileInputRef.current?.click()}
                variant="outline"
                size="sm"
                className="font-bold text-xs rounded-xl"
              >
                <Upload className="h-4 w-4 mr-1.5" /> Import CSV
              </Button>
              <Button
                onClick={exportSiteColorsCSV}
                variant="outline"
                size="sm"
                className="font-bold text-xs rounded-xl"
              >
                <Download className="h-4 w-4 mr-1.5" /> Export CSV
              </Button>
              <Button onClick={openDuplicateModal} variant="outline" size="sm" className="font-bold text-xs rounded-xl">
                <Copy className="h-4 w-4 mr-1.5" /> Duplicate Mappings
              </Button>
              <Button onClick={openAddModal} size="sm" className="font-bold text-xs shadow-sm shadow-primary/20 rounded-xl">
                <Plus className="h-4 w-4 mr-1.5" /> Add Mapping
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-14 text-center flex flex-col items-center justify-center space-y-3.5">
            <div className="h-12 w-12 rounded-full bg-slate-100 dark:bg-zinc-950 flex items-center justify-center">
              <Paintbrush className="h-5 w-5 text-slate-400 dark:text-zinc-650 animate-pulse" />
            </div>
            <div className="space-y-1">
              <p className="font-bold text-slate-700 dark:text-slate-300 text-sm">
                No Colors Configured Yet
              </p>
              <p className="text-xs text-slate-400 dark:text-zinc-500 max-w-sm">
                Use the "Add Mapping" button or "Import CSV" to start linking paint colors to site coordinate areas.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border border-slate-200 dark:border-zinc-800/80 shadow-md rounded-2xl bg-white dark:bg-zinc-950 overflow-hidden">
          <CardHeader className="p-6 border-b border-slate-100 dark:border-zinc-900/60 flex flex-row items-center justify-between">
            <div className="space-y-0.5">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Layers className="h-4 w-4 text-primary" />
                Room Color Schemes
              </CardTitle>
              <CardDescription className="text-xs">
                List of assigned color/shade configurations mapped to site locations.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={() => importFileInputRef.current?.click()}
                variant="outline"
                size="sm"
                className="font-bold text-xs rounded-xl"
              >
                <Upload className="h-4 w-4 mr-1.5" /> Import CSV
              </Button>
              <Button
                onClick={exportSiteColorsCSV}
                variant="outline"
                size="sm"
                className="font-bold text-xs rounded-xl"
              >
                <Download className="h-4 w-4 mr-1.5" /> Export CSV
              </Button>
              <Button onClick={openDuplicateModal} variant="outline" size="sm" className="font-bold text-xs rounded-xl">
                <Copy className="h-4 w-4 mr-1.5" /> Duplicate Mappings
              </Button>
              <Button onClick={openAddModal} size="sm" className="font-bold text-xs shadow-sm shadow-primary/20 rounded-xl">
                <Plus className="h-4 w-4 mr-1.5" /> Add Mapping
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-zinc-900/60 bg-slate-50/50 dark:bg-zinc-900/10">
                    <th className="p-4 pl-6 text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-widest">Site Area</th>
                    <th className="p-4 text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-widest">Color</th>
                    <th className="p-4 text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-widest">Shade</th>
                    <th className="p-4 text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-widest">Description</th>
                    <th className="p-4 text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-widest text-right pr-6">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-900/60">
                  {mappings.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/30 dark:hover:bg-zinc-900/10 transition-colors">
                      <td className="p-4 pl-6 text-sm font-bold text-slate-800 dark:text-slate-100">
                        {m.area?.name || "—"}
                      </td>
                      <td className="p-4 text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {m.color?.name || "—"}
                      </td>
                      <td className="p-4">
                        {m.color?.shade ? (
                          <Badge variant="outline" className="font-mono font-bold text-xs bg-slate-100/70 dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-slate-100 px-2.5 py-0.5">
                            {m.color.shade}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground italic text-xs font-normal">—</span>
                        )}
                      </td>
                      <td className="p-4 text-xs text-slate-600 dark:text-zinc-400 font-semibold max-w-[220px] truncate">
                        {m.description || <span className="text-muted-foreground italic font-normal">—</span>}
                      </td>
                      <td className="p-4 text-right pr-6">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all rounded-lg"
                          onClick={() => handleUnassignColor(m.areaId, m.id, m.color?.name || "color")}
                        >
                          <Trash2 className="h-4.5 w-4.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add Mapping Dialog Modal */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="max-w-md overflow-visible rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold tracking-tight">Add Site Color Mapping</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 pt-3 overflow-visible">
            {/* Select Area Dropdown */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">
                Select Area *
              </label>
              <SearchableSelect
                value={selectedArea?.id || ""}
                displayValue={modalAreaSearch}
                options={filteredGlobalAreas.map((a) => ({ id: a.id, label: a.name }))}
                placeholder="Type to search or select global area..."
                onSearchChange={(val) => {
                  setModalAreaSearch(val);
                  if (!val) setSelectedArea(null);
                }}
                onSelect={(id, label) => {
                  const area = globalAreasData?.find((a) => a.id === id);
                  setSelectedArea(area || null);
                  setModalAreaSearch(label);
                }}
                onClear={() => {
                  setSelectedArea(null);
                  setModalAreaSearch("");
                }}
                onEnter={(val) => areasQuery.forceServerSearch(val)}
                hasMoreBackend={areasQuery.hasNextPage}
                onLoadMore={areasQuery.fetchNextPage}
                isLoadingMore={areasQuery.isFetchingNextPage}
                isSearching={areasQuery.isServerSearching}
                totalCount={areasQuery.totalCount}
              />
              {modalAreaSearch.trim() && !filteredGlobalAreas.some((a) => a.name.toLowerCase() === modalAreaSearch.toLowerCase().trim()) && (
                <button
                  type="button"
                  onClick={() => handleCreateGlobalAreaInline(modalAreaSearch)}
                  className="mt-1 text-xs text-primary font-bold flex items-center gap-1 hover:underline text-left focus:outline-none"
                >
                  <Plus className="h-3.5 w-3.5 mr-0.5" /> Create global area: "{modalAreaSearch}"
                </button>
              )}
            </div>

            {/* Direct Color & Compulsory Shade Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">
                  Color
                </label>
                <Input
                  className="rounded-xl border-slate-200 dark:border-zinc-800 text-sm font-semibold"
                  placeholder="e.g. Royal Blue / Off White"
                  value={modalColorName}
                  onChange={(e) => setModalColorName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">
                  Shade * <span className="text-rose-500 font-bold">(Compulsory)</span>
                </label>
                <Input
                  className="rounded-xl border-slate-200 dark:border-zinc-800 text-sm font-semibold font-mono"
                  placeholder="e.g. 8214 / L102"
                  value={modalShade}
                  onChange={(e) => setModalShade(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Description Input */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">
                Description / Remarks (Optional)
              </label>
              <Input
                className="rounded-xl border-slate-200 dark:border-zinc-800 focus:ring-primary/20 focus:border-primary text-sm font-semibold"
                placeholder="e.g. Living room primary wall, double coat"
                value={modalDescription}
                onChange={(e) => setModalDescription(e.target.value)}
              />
            </div>

            {/* Action buttons */}
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-zinc-900/60">
              <Button type="button" variant="ghost" className="rounded-xl font-semibold px-5 py-2" onClick={() => setIsAddModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                className="rounded-xl font-semibold px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white"
                onClick={handleSaveMapping}
                disabled={creatingArea}
              >
                {creatingArea ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    Adding...
                  </>
                ) : (
                  "Add Color Mapping"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Duplicate Mappings Dialog Modal */}
      <Dialog open={isDuplicateModalOpen} onOpenChange={setIsDuplicateModalOpen}>
        <DialogContent className="max-w-md overflow-visible rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-extrabold tracking-tight">Duplicate Color Mappings</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 pt-3 overflow-visible">
            <p className="text-xs text-muted-foreground">
              Select another project site to copy all its configured room area and color code mapping configurations.
            </p>

            {/* Select Project to Copy From */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest block">
                Copy From Project *
              </label>
              <SearchableSelect
                value={duplicateSourceProject?.id || ""}
                displayValue={modalDupProjectSearch}
                options={filteredDupSourceProjects.map((p) => ({ id: p.id, label: p.customer?.name ? `${p.name} (${p.customer.name})` : p.name }))}
                placeholder="Select source project..."
                onSearchChange={(val) => {
                  setModalDupProjectSearch(val);
                  if (!val) setDuplicateSourceProject(null);
                }}
                onSelect={(id, label) => {
                  const p = projectsData?.find((proj) => proj.id === id);
                  setDuplicateSourceProject(p || null);
                  setModalDupProjectSearch(p?.name || label);
                }}
                onClear={() => {
                  setDuplicateSourceProject(null);
                  setModalDupProjectSearch("");
                }}
                onEnter={(val) => projectsQuery.forceServerSearch(val)}
                hasMoreBackend={projectsQuery.hasNextPage}
                onLoadMore={projectsQuery.fetchNextPage}
                isLoadingMore={projectsQuery.isFetchingNextPage}
                isSearching={projectsQuery.isServerSearching}
                totalCount={projectsQuery.totalCount}
              />
            </div>

            {/* Action buttons */}
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-zinc-900/60">
              <Button type="button" variant="ghost" className="rounded-xl font-semibold px-5 py-2" onClick={() => setIsDuplicateModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                className="rounded-xl font-semibold px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white"
                onClick={handleDuplicateMappings}
                disabled={copyingMappings}
              >
                {copyingMappings ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                    Duplicating...
                  </>
                ) : (
                  "Duplicate Mappings"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
