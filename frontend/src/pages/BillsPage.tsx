import { useEffect, useState } from "react";
import { Download, Edit3, Eye, Plus, Printer, RefreshCw, Search, Trash2 } from "lucide-react";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/useAuth";
import PrintReceipt, { type PrintableBill } from "../components/PrintReceipt";
import { printBillDirectly } from "../utils/printBill";
import { Badge, Button, ConfirmModal, EmptyState, Modal, Panel, StatCard } from "../components/ui/Primitives";
import { FloatingInput, FloatingSelect } from "../components/ui/Field";
import { toast } from "../components/ui/toastStore";

interface BillRow {
  id: number;
  billNumber: number;
  date: string;
  patientName: string;
  patientPhone?: string;
  paymentMode: string;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: string;
}

export default function BillsPage() {
  const { clinic, user } = useAuth();
  const isDoctorOrAdmin = user?.role === "doctor" || user?.role === "superadmin";
  const canEdit = isDoctorOrAdmin || Boolean(clinic?.receptionistCanEditBills);
  const canDelete = isDoctorOrAdmin || Boolean(clinic?.receptionistCanDeleteBills);

  const [bills, setBills] = useState<BillRow[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<any | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [paymentModeFilter, setPaymentModeFilter] = useState("");
  const [appliedFilters, setAppliedFilters] = useState({ search: "", startDate: "", endDate: "" });
  const [loading, setLoading] = useState(false);

  const [previewBill, setPreviewBill] = useState<PrintableBill | null>(null);
  const [editingBill, setEditingBill] = useState<PrintableBill | null>(null);
  const [editItems, setEditItems] = useState<{ lineItem: string; amount: number }[]>([]);
  const [editMode, setEditMode] = useState("Cash");
  const [editPaid, setEditPaid] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [investigations, setInvestigations] = useState<any[]>([]);
  const [addCatalogId, setAddCatalogId] = useState("");

  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadBills = async (
    p = page,
    overrides?: { search?: string; startDate?: string; endDate?: string; paymentModeFilter?: string }
  ) => {
    setLoading(true);
    try {
      const s = (overrides?.search ?? search).trim();
      const sd = overrides?.startDate ?? startDate;
      const ed = overrides?.endDate ?? endDate;
      const pm = overrides?.paymentModeFilter ?? paymentModeFilter;

      const params = new URLSearchParams({
        page: String(p),
        pageSize: String(pageSize),
      });
      if (s) {
        if (/^#?\d+$/.test(s)) {
          params.set("billNumber", s.replace(/^#/, ""));
        } else {
          params.set("patientName", s);
        }
      }
      if (sd) params.set("startDate", sd);
      if (ed) params.set("endDate", ed);
      if (pm) params.set("paymentModes", pm);

      const [res, sum] = await Promise.all([
        apiFetch<{ data: BillRow[]; total: number }>(`/api/bills?${params}`),
        apiFetch<any>("/api/bills/summary").catch(() => null),
      ]);
      setBills(res.data || []);
      setTotal(res.total || 0);
      setSummary(sum);
    } catch (err: any) {
      toast.error(err.message || "Failed to load bills.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const s = appliedFilters.search.trim();
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (s) {
      if (/^#?\d+$/.test(s)) {
        params.set("billNumber", s.replace(/^#/, ""));
      } else {
        params.set("patientName", s);
      }
    }
    if (appliedFilters.startDate) params.set("startDate", appliedFilters.startDate);
    if (appliedFilters.endDate) params.set("endDate", appliedFilters.endDate);
    if (paymentModeFilter) params.set("paymentModes", paymentModeFilter);

    Promise.all([
      apiFetch<{ data: BillRow[]; total: number }>(`/api/bills?${params}`),
      apiFetch<any>("/api/bills/summary").catch(() => null),
    ])
      .then(([res, sum]) => {
        if (!active) return;
        setBills(res.data || []);
        setTotal(res.total || 0);
        setSummary(sum);
      })
      .catch((err: any) => {
        if (active) toast.error(err.message || "Failed to load bills.");
      });
    return () => {
      active = false;
    };
  }, [page, pageSize, paymentModeFilter, appliedFilters]);

  useEffect(() => {
    apiFetch<any[]>("/api/clinic/investigations").then(setInvestigations).catch(() => {});
  }, []);

  const handlePrint = async (id: number) => {
    if (!clinic) return;
    try {
      const full = await apiFetch<PrintableBill>(`/api/bills/${id}`);
      printBillDirectly(full, clinic);
    } catch (err: any) {
      toast.error(err.message || "Could not print receipt.");
    }
  };

  const handlePreview = async (id: number) => {
    try {
      const full = await apiFetch<PrintableBill>(`/api/bills/${id}`);
      setPreviewBill(full);
    } catch (err: any) {
      toast.error(err.message || "Could not load receipt.");
    }
  };

  const handleOpenEdit = async (id: number) => {
    try {
      const full = await apiFetch<PrintableBill>(`/api/bills/${id}`);
      setEditingBill(full);
      setEditItems((full.items || []).map((i) => ({ lineItem: i.lineItem, amount: i.amount })));
      setAddCatalogId("");
      setEditMode(full.paymentMode || "Cash");
      setEditPaid(String(full.paidAmount ?? full.totalAmount));
    } catch (err: any) {
      toast.error(err.message || "Could not load bill.");
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBill) return;
    setSavingEdit(true);
    try {
      await apiFetch(`/api/bills/${editingBill.id}`, {
        method: "PUT",
        body: JSON.stringify({
          date: editingBill.date,
          paymentMode: editMode,
          paidAmount: Number(editPaid || 0),
          items: editItems,
        }),
      });
      toast.success("Bill updated!");
      setEditingBill(null);
      loadBills(page);
    } catch (err: any) {
      toast.error(err.message || "Failed to update bill.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (deleteId === null) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/bills/${deleteId}`, { method: "DELETE" });
      toast.success("Bill deleted.");
      setDeleteId(null);
      loadBills(page);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete bill.");
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      const s = startDate || dayjs().startOf("month").format("YYYY-MM-DD");
      const e = endDate || dayjs().format("YYYY-MM-DD");
      const rows = await apiFetch<any[]>(`/api/bills/export?startDate=${s}&endDate=${e}`);
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Bills");
      XLSX.writeFile(wb, `opdhub-bills-${s}-to-${e}.xlsx`);
    } catch (err: any) {
      toast.error(err.message || "Export failed.");
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {summary && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div className="ui-grid-4">
            <StatCard label="Today's Collection" value={`₹${Number(summary.todayPaid ?? 0).toFixed(2)}`} />
            <StatCard label="Monthly Collection" value={`₹${Number(summary.monthPaid ?? 0).toFixed(2)}`} accent="var(--accent)" />
            <StatCard
              label="Pending Collection"
              value={`₹${Number(summary.totalPending ?? 0).toFixed(2)}`}
              accent="var(--warning)"
            />
            <StatCard label="Total Bills" value={total} />
          </div>
          {(summary.byPaymentMode || []).length > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>Collection by Mode:</span>
              {summary.byPaymentMode.map((m: any) => (
                <Badge key={m.mode} tone="neutral">
                  {m.mode}: ₹{Number(m.paidAmount ?? 0).toFixed(2)} ({m.count})
                </Badge>
              ))}
            </div>
          )}
        </div>
      )}

      <Panel
        title="All Bills & Collections"
        extra={
          <>
            <Button variant="secondary" icon={<RefreshCw size={14} />} loading={loading} onClick={() => loadBills(page)}>
              Refresh
            </Button>
            <Button variant="secondary" icon={<Download size={14} />} onClick={handleExport}>
              Export Excel
            </Button>
          </>
        }
      >
        <div className="ui-grid-4" style={{ marginBottom: 18 }}>
          <FloatingInput
            label="Search Patient or Bill #"
            prefix={<Search size={15} />}
            value={search}
            onValueChange={setSearch}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                setPage(1);
                setAppliedFilters({ search, startDate, endDate });
              }
            }}
          />
          <FloatingInput label="From Date" type="date" value={startDate} onValueChange={setStartDate} />
          <FloatingInput label="To Date" type="date" value={endDate} onValueChange={setEndDate} />
          <FloatingSelect
            label="Payment Mode"
            value={paymentModeFilter}
            onValueChange={setPaymentModeFilter}
            options={[
              { value: "", label: "All Modes" },
              { value: "Cash", label: "Cash" },
              { value: "UPI", label: "UPI" },
              { value: "Card", label: "Card" },
            ]}
          />
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <Button onClick={() => { setPage(1); setAppliedFilters({ search, startDate, endDate }); }}>
            Apply Filters
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setSearch("");
              setStartDate("");
              setEndDate("");
              setPaymentModeFilter("");
              setPage(1);
              setAppliedFilters({ search: "", startDate: "", endDate: "" });
            }}
          >
            Reset
          </Button>
        </div>

        {bills.length === 0 ? (
          <EmptyState title="No bills found" description="Adjust your filters or complete a consultation on the OPD Desk." />
        ) : (
          <>
            <div className="ui-table-wrap">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Bill #</th>
                    <th>Date</th>
                    <th>Patient</th>
                    <th>Mode</th>
                    <th>Total</th>
                    <th>Paid</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bills.map((b) => (
                    <tr key={b.id}>
                      <td style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>#{b.billNumber}</td>
                      <td style={{ whiteSpace: "nowrap" }}>{dayjs(b.date).format("DD MMM YYYY")}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{b.patientName}</div>
                        {b.patientPhone && <div style={{ fontSize: 12, color: "var(--muted)" }}>{b.patientPhone}</div>}
                      </td>
                      <td>{b.paymentMode}</td>
                      <td style={{ fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>₹{Number(b.totalAmount).toFixed(2)}</td>
                      <td style={{ fontVariantNumeric: "tabular-nums", color: "var(--success)" }}>
                        ₹{Number(b.paidAmount).toFixed(2)}
                      </td>
                      <td>
                        {(() => {
                          const st = (b.paymentStatus || "").toLowerCase();
                          const label = st ? st.charAt(0).toUpperCase() + st.slice(1) : "Unpaid";
                          return (
                            <Badge tone={st === "paid" ? "green" : st === "partial" ? "amber" : "red"}>
                              {label}
                            </Badge>
                          );
                        })()}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <Button size="sm" variant="secondary" icon={<Eye size={13} />} onClick={() => handlePreview(b.id)}>
                            View
                          </Button>
                          <Button size="sm" variant="secondary" icon={<Printer size={13} />} onClick={() => handlePrint(b.id)}>
                            Print
                          </Button>
                          {canEdit && (
                            <Button size="sm" variant="secondary" icon={<Edit3 size={13} />} onClick={() => handleOpenEdit(b.id)}>
                              Edit
                            </Button>
                          )}
                          {canDelete && (
                            <Button size="sm" variant="danger-outline" icon={<Trash2 size={13} />} onClick={() => setDeleteId(b.id)}>
                              Delete
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
                <span style={{ fontSize: 13, color: "var(--muted)" }}>
                  Page {page} of {totalPages} ({total} bills)
                </span>
                <div style={{ display: "flex", gap: 8 }}>
                  <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    Previous
                  </Button>
                  <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Panel>

      {/* Receipt Preview Modal */}
      <Modal
        open={previewBill !== null}
        onClose={() => setPreviewBill(null)}
        title={`Receipt #${previewBill?.billNumber ?? ""}`}
        width={760}
        footer={
          previewBill &&
          clinic && (
            <Button icon={<Printer size={14} />} onClick={() => printBillDirectly(previewBill, clinic)}>
              Print Receipt
            </Button>
          )
        }
      >
        {previewBill && clinic && <PrintReceipt bill={previewBill} clinic={clinic} />}
      </Modal>

      {/* Edit Bill Modal */}
      <Modal open={editingBill !== null} onClose={() => setEditingBill(null)} title={`Edit Bill #${editingBill?.billNumber ?? ""}`} width={520}>
        <form onSubmit={handleSaveEdit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {editingBill && (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--muted)" }}>Line Items</div>
                {editItems.map((it, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 10px",
                      border: "1px solid var(--border)",
                      borderRadius: 6,
                      fontSize: 13,
                    }}
                  >
                    <span style={{ flex: 1, fontWeight: 600 }}>{it.lineItem}</span>
                    <span style={{ fontVariantNumeric: "tabular-nums" }}>₹{Number(it.amount).toFixed(2)}</span>
                    <Button
                      size="sm"
                      type="button"
                      variant="danger-outline"
                      icon={<Trash2 size={12} />}
                      onClick={() => setEditItems((prev) => prev.filter((_, i) => i !== idx))}
                    />
                  </div>
                ))}

                {investigations.length > 0 && (
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <div style={{ flex: 1 }}>
                      <FloatingSelect
                        label="Add from Catalog"
                        value={addCatalogId}
                        onValueChange={setAddCatalogId}
                        options={[
                          { value: "", label: "Select catalog item..." },
                          ...investigations.map((inv) => ({
                            value: String(inv.id),
                            label: `${inv.name} (₹${inv.defaultAmount})`,
                          })),
                        ]}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      icon={<Plus size={14} />}
                      disabled={!addCatalogId}
                      onClick={() => {
                        const inv = investigations.find((i) => String(i.id) === addCatalogId);
                        if (!inv) return;
                        setEditItems((prev) => [...prev, { lineItem: inv.name, amount: Number(inv.defaultAmount ?? 0) }]);
                        setAddCatalogId("");
                      }}
                    >
                      Add
                    </Button>
                  </div>
                )}
              </div>

              <div
                style={{
                  padding: "10px 12px",
                  borderRadius: 6,
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border)",
                  fontSize: 13,
                  fontWeight: 700,
                  fontVariantNumeric: "tabular-nums",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span>Bill Total</span>
                <span>₹{editItems.reduce((sum, i) => sum + Number(i.amount || 0), 0).toFixed(2)}</span>
              </div>
            </>
          )}
          <FloatingSelect
            label="Payment Mode"
            value={editMode}
            onValueChange={setEditMode}
            options={[
              { value: "Cash", label: "Cash" },
              { value: "UPI", label: "UPI" },
              { value: "Card", label: "Card" },
            ]}
          />
          <FloatingInput label="Paid Amount (₹)" type="number" min={0} value={editPaid} onValueChange={setEditPaid} />
          <Button type="submit" block loading={savingEdit}>
            Save Changes
          </Button>
        </form>
      </Modal>

      <ConfirmModal
        open={deleteId !== null}
        title="Delete Bill?"
        description="This permanently deletes the bill and removes its charge and payment entries from the patient's dues ledger. Are you sure?"
        confirmText="Delete Bill"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
