"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Filter,
  Lock,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  FinalDisposition,
  JraVersionStatus,
  RetentionBasis,
} from "@prisma/client";
import type { JraImportPreview } from "@/lib/jra/excel";

export interface MasterJraItemView {
  id: string;
  classificationCode: string;
  archiveType: string;
  description: string;
  keywords: string[];
  unitContext: string | null;
  activeYears: number;
  inactiveYears: number;
  retentionBasis: RetentionBasis;
  retentionBasisNote: string | null;
  finalDisposition: FinalDisposition;
  specialRule: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MasterJraVersionView {
  id: string;
  versionNumber: string;
  title: string;
  effectiveDate: string;
  status: JraVersionStatus;
  notes: string | null;
  sourceDocument: {
    id: string;
    title: string;
    fileName: string;
    mimeType: string;
    fileSize: number;
    createdAt: string;
  } | null;
  items: MasterJraItemView[];
  _count: { items: number; matches: number };
}

interface MasterJraClientProps {
  user: {
    id: string;
    fullName: string;
    employeeId: string;
    roleCode: string;
    canManageJra: boolean;
  };
  initialVersions: MasterJraVersionView[];
  initialVersionId: string | null;
}

export function MasterJraClient({
  user,
  initialVersions,
  initialVersionId,
}: MasterJraClientProps) {
  const [versions, setVersions] = useState<MasterJraVersionView[]>(initialVersions);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(initialVersionId);
  const [search, setSearch] = useState("");
  const [dispositionFilter, setDispositionFilter] = useState<string>("ALL");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Modals & Panels
  const [createVersionOpen, setCreateVersionOpen] = useState(false);
  const [newVersionNumber, setNewVersionNumber] = useState("");
  const [newVersionTitle, setNewVersionTitle] = useState("");
  const [newEffectiveDate, setNewEffectiveDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [newVersionNotes, setNewVersionNotes] = useState("");
  const [versionSubmitting, setVersionSubmitting] = useState(false);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MasterJraItemView | null>(null);
  const [itemCode, setItemCode] = useState("");
  const [itemType, setItemType] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [itemKeywords, setItemKeywords] = useState("");
  const [itemUnit, setItemUnit] = useState("");
  const [itemActiveYears, setItemActiveYears] = useState(1);
  const [itemInactiveYears, setItemInactiveYears] = useState(2);
  const [itemRetentionBasis, setItemRetentionBasis] = useState<RetentionBasis>("TANGGAL_ARSIP");
  const [itemRetentionBasisNote, setItemRetentionBasisNote] = useState("");
  const [itemDisposition, setItemDisposition] = useState<FinalDisposition>("MUSNAH");
  const [itemSpecialRule, setItemSpecialRule] = useState("");
  const [itemSaving, setItemSaving] = useState(false);

  const [uploadDocOpen, setUploadDocOpen] = useState(false);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docUploading, setDocUploading] = useState(false);
  const [docPreviewText, setDocPreviewText] = useState<{
    totalPages: number;
    pages: { pageNumber: number; text: string; warning: string | null }[];
    warnings: string[];
  } | null>(null);

  const [pdfPreviewModalOpen, setPdfPreviewModalOpen] = useState(false);
  const [pdfPreviewLoading, setPdfPreviewLoading] = useState(false);
  const [pdfPreviewData, setPdfPreviewData] = useState<{
    totalPages: number;
    pages: { pageNumber: number; text: string; warning: string | null }[];
    warnings: string[];
  } | null>(null);

  const [importExcelOpen, setImportExcelOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importBatchId, setImportBatchId] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<JraImportPreview | null>(null);
  const [importing, setImporting] = useState(false);
  const [committing, setCommitting] = useState(false);

  const selectedVersion = useMemo(
    () => versions.find((v) => v.id === selectedVersionId) ?? versions[0] ?? null,
    [versions, selectedVersionId]
  );

  const isDraft = selectedVersion?.status === "DRAFT";

  const filteredItems = useMemo(() => {
    if (!selectedVersion) return [];
    const q = search.trim().toLowerCase();
    return selectedVersion.items.filter((item) => {
      const matchSearch =
        !q ||
        item.classificationCode.toLowerCase().includes(q) ||
        item.archiveType.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.toLowerCase().includes(q));

      const matchDisposition =
        dispositionFilter === "ALL" || item.finalDisposition === dispositionFilter;

      return matchSearch && matchDisposition;
    });
  }, [selectedVersion, search, dispositionFilter]);

  async function reloadVersions(preserveId?: string) {
    try {
      const res = await fetch("/api/jra/versions", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const updated: MasterJraVersionView[] = await Promise.all(
        (data.versions ?? []).map(async (v: { id: string }) => {
          const detailRes = await fetch(`/api/jra/versions/${v.id}`, { cache: "no-store" });
          if (!detailRes.ok) return v;
          const detail = await detailRes.json();
          const ver = detail.version;
          return {
            ...ver,
            effectiveDate: new Date(ver.effectiveDate).toISOString(),
            createdAt: new Date(ver.createdAt).toISOString(),
            updatedAt: new Date(ver.updatedAt).toISOString(),
            sourceDocument: ver.sourceDocument
              ? {
                  ...ver.sourceDocument,
                  createdAt: new Date(ver.sourceDocument.createdAt).toISOString(),
                }
              : null,
            items: (ver.items ?? []).map((item: { createdAt: string; updatedAt: string }) => ({
              ...item,
              createdAt: new Date(item.createdAt).toISOString(),
              updatedAt: new Date(item.updatedAt).toISOString(),
            })),
          };
        })
      );
      setVersions(updated);
      if (preserveId) {
        setSelectedVersionId(preserveId);
      } else if (!selectedVersionId && updated[0]) {
        setSelectedVersionId(updated[0].id);
      }
    } catch {
      // Keep UI responsive
    }
  }

  async function handleCreateVersion(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setVersionSubmitting(true);
    try {
      const res = await fetch("/api/jra/versions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionNumber: newVersionNumber,
          title: newVersionTitle,
          effectiveDate: newEffectiveDate,
          notes: newVersionNotes || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error });
        return;
      }
      setFeedback({
        type: "success",
        text: `Versi JRA ${data.version.versionNumber} berhasil dibuat sebagai DRAFT.`,
      });
      setCreateVersionOpen(false);
      setNewVersionNumber("");
      setNewVersionTitle("");
      setNewVersionNotes("");
      await reloadVersions(data.version.id);
    } finally {
      setVersionSubmitting(false);
    }
  }

  async function handleDeleteVersion(version: MasterJraVersionView) {
    const activeWarning = version.status === "ACTIVE"
      ? " Versi ini sedang aktif dan penghapusan akan menghapus versi yang sedang digunakan."
      : "";
    if (!confirm(`Hapus versi JRA ${version.versionNumber}? Seluruh butir JRA dan dokumen sumber pada versi ini akan ikut terhapus.${activeWarning}`)) return;
    setFeedback(null);
    const res = await fetch(`/api/jra/versions/${version.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error });
      return;
    }
    setFeedback({ type: "success", text: data.message });
    const remaining = versions.filter((item) => item.id !== version.id);
    setVersions(remaining);
    setSelectedVersionId(remaining[0]?.id ?? null);
  }

  async function handleActivateVersion(versionId: string) {
    if (!confirm("Aktifkan versi JRA ini? Versi aktif sebelumnya akan diarsipkan secara otomatis.")) {
      return;
    }
    setFeedback(null);
    const res = await fetch(`/api/jra/versions/${versionId}/activate`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error });
      return;
    }
    setFeedback({ type: "success", text: data.message });
    await reloadVersions(versionId);
  }

  function openCreateItemModal() {
    setEditingItem(null);
    setItemCode("");
    setItemType("");
    setItemDescription("");
    setItemKeywords("");
    setItemUnit("");
    setItemActiveYears(1);
    setItemInactiveYears(2);
    setItemRetentionBasis("TANGGAL_ARSIP");
    setItemRetentionBasisNote("");
    setItemDisposition("MUSNAH");
    setItemSpecialRule("");
    setItemModalOpen(true);
  }

  function openEditItemModal(item: MasterJraItemView) {
    setEditingItem(item);
    setItemCode(item.classificationCode);
    setItemType(item.archiveType);
    setItemDescription(item.description);
    setItemKeywords(item.keywords.join("; "));
    setItemUnit(item.unitContext ?? "");
    setItemActiveYears(item.activeYears);
    setItemInactiveYears(item.inactiveYears);
    setItemRetentionBasis(item.retentionBasis);
    setItemRetentionBasisNote(item.retentionBasisNote ?? "");
    setItemDisposition(item.finalDisposition);
    setItemSpecialRule(item.specialRule ?? "");
    setItemModalOpen(true);
  }

  async function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedVersion) return;
    setFeedback(null);
    setItemSaving(true);
    try {
      const payload = {
        classificationCode: itemCode,
        archiveType: itemType,
        description: itemDescription,
        keywords: itemKeywords,
        unitContext: itemUnit || null,
        activeYears: Number(itemActiveYears),
        inactiveYears: Number(itemInactiveYears),
        retentionBasis: itemRetentionBasis,
        retentionBasisNote: itemRetentionBasisNote || null,
        finalDisposition: itemDisposition,
        specialRule: itemSpecialRule || null,
      };

      const res = editingItem
        ? await fetch(`/api/jra/items/${editingItem.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch(`/api/jra/versions/${selectedVersion.id}/items`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error });
        return;
      }

      setFeedback({
        type: "success",
        text: editingItem
          ? `Butir JRA ${itemCode} berhasil diperbarui.`
          : `Butir JRA ${itemCode} berhasil ditambahkan ke versi ${selectedVersion.versionNumber}.`,
      });
      setItemModalOpen(false);
      await reloadVersions(selectedVersion.id);
    } finally {
      setItemSaving(false);
    }
  }

  async function handleDeleteItem(item: MasterJraItemView) {
    if (!confirm(`Hapus butir ${item.classificationCode} — ${item.archiveType}?`)) {
      return;
    }
    setFeedback(null);
    const res = await fetch(`/api/jra/items/${item.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error });
      return;
    }
    setFeedback({ type: "success", text: data.message });
    if (selectedVersion) {
      await reloadVersions(selectedVersion.id);
    }
  }

  async function handleUploadDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedVersion || !docFile) return;
    setFeedback(null);
    setDocUploading(true);
    setDocPreviewText(null);
    try {
      const form = new FormData();
      form.append("versionId", selectedVersion.id);
      form.append("file", docFile);

      const res = await fetch("/api/jra/documents", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error });
        return;
      }

      setFeedback({ type: "success", text: data.message });
      if (data.preview && "pages" in data.preview) {
        setDocPreviewText(data.preview);
      }
      setDocFile(null);
      await reloadVersions(selectedVersion.id);
    } finally {
      setDocUploading(false);
    }
  }

  async function handlePreviewExistingPdf(docId: string) {
    setFeedback(null);
    setPdfPreviewData(null);
    setPdfPreviewModalOpen(true);
    setPdfPreviewLoading(true);
    try {
      const res = await fetch(`/api/jra/documents/${docId}/preview`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error });
        setPdfPreviewModalOpen(false);
        return;
      }
      setPdfPreviewData(data.preview);
    } finally {
      setPdfPreviewLoading(false);
    }
  }

  async function handleDeleteDocument(docId: string) {
    if (!selectedVersion) return;
    if (!confirm("Hapus dokumen sumber ini dari versi DRAFT?")) return;
    setFeedback(null);
    const res = await fetch(`/api/jra/documents/${docId}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({ type: "error", text: data.error });
      return;
    }
    setFeedback({ type: "success", text: data.message });
    await reloadVersions(selectedVersion.id);
  }

  async function handleImportExcelPreview(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedVersion || !importFile) return;
    setFeedback(null);
    setImporting(true);
    setImportPreview(null);
    setImportBatchId(null);
    try {
      const form = new FormData();
      form.append("versionId", selectedVersion.id);
      form.append("file", importFile);

      const res = await fetch("/api/jra/imports/preview", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error });
        return;
      }
      setImportBatchId(data.batchId);
      setImportPreview(data.preview);
    } finally {
      setImporting(false);
    }
  }

  async function handleCommitImport() {
    if (!importBatchId || !selectedVersion) return;
    setFeedback(null);
    setCommitting(true);
    try {
      const res = await fetch(`/api/jra/imports/${importBatchId}/commit`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error });
        return;
      }
      setFeedback({ type: "success", text: data.message });
      setImportExcelOpen(false);
      setImportFile(null);
      setImportPreview(null);
      setImportBatchId(null);
      await reloadVersions(selectedVersion.id);
    } finally {
      setCommitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <BookOpenCheck className="w-6 h-6 text-[#2563EB]" />
            <h1 className="text-2xl font-bold text-[#0F2952]">Master JRA</h1>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Pusat referensi Jadwal Retensi Arsip berversi untuk identifikasi otomatis, klasifikasi, dan perhitungan masa retensi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/api/jra/template"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Unduh Template Excel</span>
          </a>

          {user.canManageJra && (
            <>
              <button
                type="button"
                onClick={() => setCreateVersionOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F2952] hover:bg-[#173B75] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Versi Baru</span>
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl px-4 py-3 text-sm border ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Version Selector & Summary Banner */}
      {versions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-xs">
          <BookOpenCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h2 className="text-base font-bold text-[#0F2952]">
            Belum Ada Versi Master JRA
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
            Mulai dengan membuat versi JRA pertama (status DRAFT), lalu unggah dokumen referensi PDF/Excel resmi atau impor butir retensi menggunakan template Excel.
          </p>
          {user.canManageJra && (
            <button
              type="button"
              onClick={() => setCreateVersionOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F2952] hover:bg-[#173B75] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Versi JRA Pertama</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Pilih Versi:
              </label>
              <select
                value={selectedVersion?.id ?? ""}
                onChange={(e) => setSelectedVersionId(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-semibold text-[#0F2952] bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.versionNumber} — {v.title} [{v.status}]
                  </option>
                ))}
              </select>

              {selectedVersion && (
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    selectedVersion.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : selectedVersion.status === "DRAFT"
                      ? "bg-amber-50 text-amber-800 border border-amber-200"
                      : "bg-slate-100 text-slate-600 border border-slate-200"
                  }`}
                >
                  Status: {selectedVersion.status}
                </span>
              )}
            </div>

            {selectedVersion && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500">
                  {selectedVersion.items.length} butir terdaftar • Berlaku sejak:{" "}
                  <strong>
                    {new Date(selectedVersion.effectiveDate).toLocaleDateString("id-ID")}
                  </strong>
                </span>

                {user.canManageJra && isDraft && (
                  <button
                    type="button"
                    onClick={() => handleActivateVersion(selectedVersion.id)}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                  >
                    Aktifkan Versi Ini
                  </button>
                )}

                {user.canManageJra && (
                  <button
                    type="button"
                    onClick={() => handleDeleteVersion(selectedVersion)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Hapus Versi
                  </button>
                )}

                {!isDraft && (
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500 px-2 py-1 bg-slate-100 rounded-lg">
                    <Lock className="w-3.5 h-3.5" /> Terkunci (Historis)
                  </span>
                )}
              </div>
            )}
          </div>
          {selectedVersion?.notes && (
            <p className="text-xs text-slate-600 border-t border-slate-100 pt-2.5">
              <strong>Catatan versi:</strong> {selectedVersion.notes}
            </p>
          )}
        </div>
      )}

      {/* Dokumen Sumber Card */}
      {selectedVersion && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Dokumen Sumber Resmi JRA
              </p>
              {selectedVersion.sourceDocument ? (
                <div className="flex items-center gap-2.5 mt-1">
                  {selectedVersion.sourceDocument.mimeType === "application/pdf" ? (
                    <FileText className="w-5 h-5 text-red-600" />
                  ) : (
                    <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                  )}
                  <div>
                    <p className="text-sm font-bold text-[#0F2952]">
                      {selectedVersion.sourceDocument.fileName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {(selectedVersion.sourceDocument.fileSize / 1024).toFixed(1)} KB • Diunggah:{" "}
                      {new Date(selectedVersion.sourceDocument.createdAt).toLocaleDateString("id-ID")}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500 mt-1 italic">
                  Belum ada dokumen sumber PDF/Excel yang diunggah untuk versi ini.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedVersion.sourceDocument && (
                <>
                  {selectedVersion.sourceDocument.mimeType === "application/pdf" && (
                    <button
                      type="button"
                      onClick={() => handlePreviewExistingPdf(selectedVersion.sourceDocument!.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" /> Pratinjau Teks PDF
                    </button>
                  )}
                  <a
                    href={`/api/jra/documents/${selectedVersion.sourceDocument.id}/download`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" /> Unduh Dokumen
                  </a>
                  {user.canManageJra && isDraft && (
                    <button
                      type="button"
                      onClick={() => handleDeleteDocument(selectedVersion.sourceDocument!.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Hapus
                    </button>
                  )}
                </>
              )}
              {user.canManageJra && isDraft && (
                <button
                  type="button"
                  onClick={() => {
                    setDocPreviewText(null);
                    setDocFile(null);
                    setUploadDocOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-[#2563EB] text-xs font-semibold hover:bg-blue-100 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {selectedVersion.sourceDocument ? "Ganti Dokumen" : "Unggah Dokumen JRA"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Table & Actions Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-1 items-center gap-2">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari kode klasifikasi, jenis arsip, atau kata kunci..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              />
            </div>

            <div className="relative">
              <Filter className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={dispositionFilter}
                onChange={(e) => setDispositionFilter(e.target.value)}
                className="pl-9 pr-8 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              >
                <option value="ALL">Semua Keterangan Akhir</option>
                <option value="MUSNAH">Musnah</option>
                <option value="DINILAI_KEMBALI">Dinilai Kembali</option>
                <option value="PERMANEN">Permanen</option>
              </select>
            </div>
          </div>

          {user.canManageJra && isDraft && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setImportFile(null);
                  setImportPreview(null);
                  setImportBatchId(null);
                  setImportExcelOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Impor Excel</span>
              </button>

              <button
                type="button"
                onClick={openCreateItemModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F2952] hover:bg-[#173B75] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Input Manual</span>
              </button>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Kode & Jenis Arsip</th>
                <th className="px-4 py-3.5">Uraian Informasi JRA</th>
                <th className="px-4 py-3.5">Masa Aktif</th>
                <th className="px-4 py-3.5">Masa Inaktif</th>
                <th className="px-4 py-3.5">Dasar Perhitungan</th>
                <th className="px-4 py-3.5">Keterangan Akhir</th>
                {user.canManageJra && isDraft && (
                  <th className="px-4 py-3.5 text-right">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Belum ada butir JRA yang sesuai kriteria pencarian pada versi ini.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#0F2952]">
                        {item.classificationCode}
                      </p>
                      <p className="font-medium text-slate-800">{item.archiveType}</p>
                      {item.unitContext && (
                        <span className="inline-block mt-1 text-[11px] text-slate-500">
                          Unit: {item.unitContext}
                        </span>
                      )}
                      {item.keywords.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {item.keywords.slice(0, 3).map((kw, i) => (
                            <span
                              key={i}
                              className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] text-slate-600"
                            >
                              {kw}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700 max-w-xs">
                      <p className="line-clamp-3">{item.description}</p>
                      {item.specialRule && (
                        <p className="text-[11px] text-amber-800 mt-1 italic line-clamp-1">
                          Aturan: {item.specialRule}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-slate-800">
                      {item.activeYears} Tahun
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-slate-800">
                      {item.inactiveYears} Tahun
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      <span className="font-medium">{item.retentionBasis}</span>
                      {item.retentionBasisNote && (
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {item.retentionBasisNote}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          item.finalDisposition === "MUSNAH"
                            ? "bg-red-50 text-red-700 border border-red-200"
                            : item.finalDisposition === "PERMANEN"
                            ? "bg-teal-50 text-teal-800 border border-teal-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {item.finalDisposition}
                      </span>
                    </td>
                    {user.canManageJra && isDraft && (
                      <td className="px-4 py-3.5 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => openEditItemModal(item)}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item)}
                          className="px-2 py-1 rounded-lg border border-red-200 text-red-700 text-xs hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Buat Versi JRA Baru */}
      {createVersionOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 p-6">
            <h2 className="text-base font-bold text-[#0F2952]">
              Buat Versi JRA Baru (Draft)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">
              Setiap pembaruan JRA mempertahankan versi sebelumnya agar arsip terdahulu tidak berubah.
            </p>

            <form onSubmit={handleCreateVersion} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nomor Versi
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: v2.0 atau 2026-R1"
                  value={newVersionNumber}
                  onChange={(e) => setNewVersionNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Judul Referensi JRA
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Jadwal Retensi Arsip Fasilitatif & Substantif 2026"
                  value={newVersionTitle}
                  onChange={(e) => setNewVersionTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Mulai Berlaku
                </label>
                <input
                  type="date"
                  required
                  value={newEffectiveDate}
                  onChange={(e) => setNewEffectiveDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Versi (Opsional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Keterangan dasar SK Direksi / Kebijakan kearsipan"
                  value={newVersionNotes}
                  onChange={(e) => setNewVersionNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateVersionOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={versionSubmitting}
                  className="px-4 py-2 rounded-xl bg-[#0F2952] hover:bg-[#173B75] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {versionSubmitting ? "Menyimpan..." : "Buat Versi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Input/Edit Butir Manual */}
      {itemModalOpen && selectedVersion && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-200 p-6 max-h-[92vh] overflow-y-auto">
            <h2 className="text-base font-bold text-[#0F2952]">
              {editingItem ? `Ubah Butir JRA: ${editingItem.classificationCode}` : `Tambah Butir JRA Manual ke Versi ${selectedVersion.versionNumber}`}
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Isi data sesuai dokumen resmi JRA. Jangan mengarang kode klasifikasi atau masa retensi.
            </p>

            <form onSubmit={handleSaveItem} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kode Klasifikasi
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: HM.01.01"
                    value={itemCode}
                    onChange={(e) => setItemCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jenis Arsip
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Surat Undangan Rapat"
                    value={itemType}
                    onChange={(e) => setItemType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Uraian Informasi JRA
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="Penjelasan cakupan isi jenis arsip"
                  value={itemDescription}
                  onChange={(e) => setItemDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kata Kunci / Sinonim (pisahkan titik koma)
                  </label>
                  <input
                    type="text"
                    placeholder="undangan; rapat; panggilan meeting"
                    value={itemKeywords}
                    onChange={(e) => setItemKeywords(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Konteks Unit Pengolah (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Sekretariat"
                    value={itemUnit}
                    onChange={(e) => setItemUnit(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Masa Simpan Aktif (Tahun)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={itemActiveYears}
                    onChange={(e) => setItemActiveYears(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Masa Simpan Inaktif (Tahun)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={itemInactiveYears}
                    onChange={(e) => setItemInactiveYears(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Dasar Perhitungan Retensi
                  </label>
                  <select
                    value={itemRetentionBasis}
                    onChange={(e) => setItemRetentionBasis(e.target.value as RetentionBasis)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="TANGGAL_ARSIP">Tanggal Arsip</option>
                    <option value="AKHIR_TAHUN">Akhir Tahun Penciptaan</option>
                    <option value="SELESAI_KEGIATAN">Selesai Kegiatan</option>
                    <option value="BERAKHIR_PERJANJIAN">Berakhir Perjanjian</option>
                    <option value="KHUSUS">Ketentuan Khusus</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Keterangan Akhir
                  </label>
                  <select
                    value={itemDisposition}
                    onChange={(e) => setItemDisposition(e.target.value as FinalDisposition)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                  >
                    <option value="MUSNAH">Musnah</option>
                    <option value="DINILAI_KEMBALI">Dinilai Kembali</option>
                    <option value="PERMANEN">Permanen</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Dasar Perhitungan (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Mis. Dihitung setelah audit BPK dinyatakan selesai"
                  value={itemRetentionBasisNote}
                  onChange={(e) => setItemRetentionBasisNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ketentuan Khusus JRA (Opsional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Aturan pemusnahan atau penyerahan arsip permanen ke ANRI"
                  value={itemSpecialRule}
                  onChange={(e) => setItemSpecialRule(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={itemSaving}
                  className="px-4 py-2 rounded-xl bg-[#0F2952] hover:bg-[#173B75] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {itemSaving ? "Menyimpan..." : "Simpan Butir"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Unggah Dokumen PDF/Excel JRA + Pratinjau Manual */}
      {uploadDocOpen && selectedVersion && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-200 p-6 max-h-[92vh] overflow-y-auto">
            <h2 className="text-base font-bold text-[#0F2952]">
              Unggah Dokumen Sumber JRA (PDF / Excel)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">
              Isi dokumen PDF tidak otomatis masuk ke database. Sistem menampilkan teks terstruktur untuk diperiksa secara manual terlebih dahulu demi menjaga akurasi kearsipan.
            </p>

            <form onSubmit={handleUploadDoc} className="space-y-4">
              <div className="border-2 border-dashed border-slate-300 rounded-2xl p-6 text-center hover:border-[#2563EB] transition">
                <input
                  type="file"
                  id="jra-doc-file"
                  accept=".pdf,.xlsx,.xls"
                  onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
                <label
                  htmlFor="jra-doc-file"
                  className="cursor-pointer flex flex-col items-center justify-center gap-2"
                >
                  <Upload className="w-8 h-8 text-[#2563EB]" />
                  <span className="text-sm font-semibold text-[#0F2952]">
                    {docFile ? docFile.name : "Klik untuk memilih file PDF atau Excel"}
                  </span>
                  <span className="text-xs text-slate-500">
                    Maksimal 20 MB • Hanya teks/tabel digital (Tanpa OCR)
                  </span>
                </label>
              </div>

              {docPreviewText && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F2952]">
                      Pratinjau Teks Digital PDF ({docPreviewText.totalPages} Halaman)
                    </span>
                    <span className="text-[11px] text-teal-700 font-semibold">
                      Teks Asli (Tanpa OCR)
                    </span>
                  </div>

                  {docPreviewText.warnings.length > 0 && (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-xs text-amber-900">
                      {docPreviewText.warnings.join("; ")}
                    </div>
                  )}

                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-200 text-xs">
                    {docPreviewText.pages.map((p) => (
                      <div key={p.pageNumber} className="py-2">
                        <p className="font-semibold text-slate-700">
                          Halaman {p.pageNumber}:
                        </p>
                        <p className="text-slate-600 font-mono text-[11px] mt-0.5 whitespace-pre-wrap">
                          {p.text ? p.text.slice(0, 300) + "..." : "Tidak ada teks"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadDocOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  type="submit"
                  disabled={!docFile || docUploading}
                  className="px-4 py-2 rounded-xl bg-[#0F2952] hover:bg-[#173B75] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {docUploading ? "Mengunggah & Memeriksa..." : "Unggah & Simpan Dokumen"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Impor Excel + Validasi & Pratinjau */}
      {importExcelOpen && selectedVersion && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl border border-slate-200 p-6 max-h-[92vh] overflow-y-auto">
            <h2 className="text-base font-bold text-[#0F2952]">
              Impor Butir JRA dari Excel ke Versi {selectedVersion.versionNumber}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">
              Gunakan template resmi. Data divalidasi terlebih dahulu (kolom, masa retensi, duplikasi) dan hanya disimpan setelah Anda konfirmasi.
            </p>

            <form onSubmit={handleImportExcelPreview} className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  accept=".xlsx"
                  required
                  onChange={(e) => {
                    setImportFile(e.target.files?.[0] ?? null);
                    setImportPreview(null);
                    setImportBatchId(null);
                  }}
                  className="text-xs sm:text-sm text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#2563EB] hover:file:bg-blue-100"
                />
                <button
                  type="submit"
                  disabled={!importFile || importing}
                  className="px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {importing ? "Menganalisis..." : "Validasi & Pratinjau"}
                </button>
              </div>

              {importPreview && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="px-3 py-1 rounded-full bg-slate-100 font-semibold text-slate-700">
                      Total: {importPreview.totalRows} baris
                    </span>
                    <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200">
                      Valid: {importPreview.validRows} baris
                    </span>
                    {importPreview.errorRows > 0 && (
                      <span className="px-3 py-1 rounded-full bg-red-50 text-red-700 font-semibold border border-red-200">
                        Error: {importPreview.errorRows} baris
                      </span>
                    )}
                  </div>

                  {importPreview.errors.length > 0 && (
                    <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-800 max-h-32 overflow-y-auto space-y-1">
                      {importPreview.errors.map((err, i) => (
                        <p key={i}>
                          <strong>Baris {err.rowNumber}:</strong> {err.messages.join(", ")}
                        </p>
                      ))}
                    </div>
                  )}

                  <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="px-3 py-2">Baris</th>
                          <th className="px-3 py-2">Kode</th>
                          <th className="px-3 py-2">Jenis Arsip</th>
                          <th className="px-3 py-2">Aktif</th>
                          <th className="px-3 py-2">Inaktif</th>
                          <th className="px-3 py-2">Akhir</th>
                          <th className="px-3 py-2">Status Validasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {importPreview.rows.slice(0, 50).map((r) => (
                          <tr key={r.rowNumber} className={r.errors.length > 0 ? "bg-red-50/50" : ""}>
                            <td className="px-3 py-2 font-mono">{r.rowNumber}</td>
                            <td className="px-3 py-2 font-bold">{r.classificationCode}</td>
                            <td className="px-3 py-2">{r.archiveType}</td>
                            <td className="px-3 py-2">{r.activeYears} thn</td>
                            <td className="px-3 py-2">{r.inactiveYears} thn</td>
                            <td className="px-3 py-2">{r.finalDisposition}</td>
                            <td className="px-3 py-2">
                              {r.errors.length === 0 ? (
                                <span className="text-emerald-700 font-semibold flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Lolos
                                </span>
                              ) : (
                                <span className="text-red-700 font-semibold flex items-center gap-1">
                                  <AlertTriangle className="w-3.5 h-3.5" /> Gagal
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {importPreview.rows.length > 50 && (
                    <p className="text-[11px] text-slate-500 italic">
                      Menampilkan 50 baris pertama dari {importPreview.rows.length} baris pratinjau.
                    </p>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setImportExcelOpen(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Tutup
                </button>
                {importPreview && importPreview.validRows > 0 && (
                  <button
                    type="button"
                    onClick={handleCommitImport}
                    disabled={committing}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                  >
                    {committing ? "Menyimpan ke Database..." : `Simpan ${importPreview.validRows} Butir Valid`}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Pratinjau Teks PDF Tersimpan (Tanpa OCR) */}
      {pdfPreviewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-white rounded-2xl shadow-xl border border-slate-200 p-6 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-[#0F2952]">
                  Pratinjau Teks Digital Dokumen JRA (Tanpa OCR)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Teks diekstrak langsung dari text layer PDF sebagai bahan verifikasi manual arsiparis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPdfPreviewModalOpen(false)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="mt-4 flex-1 overflow-y-auto space-y-3">
              {pdfPreviewLoading ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  Memuat lapisan teks PDF...
                </p>
              ) : pdfPreviewData ? (
                <>
                  {pdfPreviewData.warnings.length > 0 && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                      {pdfPreviewData.warnings.join("; ")}
                    </div>
                  )}
                  <div className="text-xs text-slate-500">
                    Total halaman terbaca: <strong>{pdfPreviewData.totalPages}</strong>
                  </div>
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                    {pdfPreviewData.pages.map((p) => (
                      <div key={p.pageNumber} className="p-3 bg-slate-50/50">
                        <p className="text-xs font-bold text-[#0F2952]">
                          Halaman {p.pageNumber}
                        </p>
                        {p.warning && (
                          <p className="text-[11px] text-amber-700 mt-0.5">{p.warning}</p>
                        )}
                        <pre className="text-[11px] font-mono text-slate-700 whitespace-pre-wrap mt-1">
                          {p.text || "Tidak ada lapisan teks pada halaman ini."}
                        </pre>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-500 text-center py-8">
                  Pratinjau tidak tersedia.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
