import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Crown, Download, Zap } from "lucide-react";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { apiFetch } from "../api/client";
import { formatClinicStatus } from "../utils/formatStatus";
import { useAuth } from "../context/useAuth";
import { Alert, Badge, Button, EmptyState, Panel, StatCard } from "../components/ui/Primitives";
import { FloatingInput, FloatingSelect } from "../components/ui/Field";
import { toast } from "../components/ui/toastStore";

const INDIAN_STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

const INDIAN_STATE_GST_CODES: Record<string, string> = {
  "Jammu and Kashmir": "01",
  "Himachal Pradesh": "02",
  "Punjab": "03",
  "Chandigarh": "04",
  "Uttarakhand": "05",
  "Haryana": "06",
  "Delhi": "07",
  "Rajasthan": "08",
  "Uttar Pradesh": "09",
  "Bihar": "10",
  "Sikkim": "11",
  "Arunachal Pradesh": "12",
  "Nagaland": "13",
  "Manipur": "14",
  "Mizoram": "15",
  "Tripura": "16",
  "Meghalaya": "17",
  "Assam": "18",
  "West Bengal": "19",
  "Jharkhand": "20",
  "Odisha": "21",
  "Chhattisgarh": "22",
  "Madhya Pradesh": "23",
  "Gujarat": "24",
  "Dadra and Nagar Haveli and Daman and Diu": "26",
  "Maharashtra": "27",
  "Karnataka": "29",
  "Goa": "30",
  "Lakshadweep": "31",
  "Kerala": "32",
  "Tamil Nadu": "33",
  "Puducherry": "34",
  "Andaman and Nicobar Islands": "35",
  "Telangana": "36",
  "Andhra Pradesh": "37",
  "Ladakh": "38",
};

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

declare global {
  interface Window {
    Razorpay: any;
  }
}

export default function BillingPage() {
  const { clinic, user, refreshMe } = useAuth();
  const [months, setMonths] = useState(1);
  const [quoteData, setQuoteData] = useState<any | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [paying, setPaying] = useState(false);
  const [exportingData, setExportingData] = useState(false);

  const [billingNameOverride, setBillingName] = useState<string | null>(null);
  const [billingState, setBillingState] = useState("");
  const [billingAddressOverride, setBillingAddress] = useState<string | null>(null);
  const [customerGstin, setCustomerGstin] = useState("");
  const [billingErrs, setBillingErrs] = useState<Record<string, string>>({});

  const billingName = billingNameOverride ?? clinic?.name ?? "";
  const billingAddress = billingAddressOverride ?? clinic?.addressLines ?? "";

  const loadBilling = async (m = months) => {
    try {
      const [q, h] = await Promise.all([
        apiFetch<any>(`/api/billing/quote?months=${m}`),
        apiFetch<any[]>("/api/billing/history"),
      ]);
      setQuoteData(q);
      setHistory(h);
    } catch (err: any) {
      toast.error(err.message || "Failed to load subscription details.");
    }
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<any>(`/api/billing/quote?months=${months}`),
      apiFetch<any[]>("/api/billing/history"),
    ])
      .then(([q, h]) => {
        if (!active) return;
        setQuoteData(q);
        setHistory(h);
      })
      .catch((err: any) => {
        if (active) toast.error(err.message || "Failed to load subscription details.");
      });
    return () => {
      active = false;
    };
  }, [months]);

  const handleDownloadInvoice = async (paymentId: number) => {
    try {
      const token = localStorage.getItem("opdhub_token");
      const base = import.meta.env.VITE_API_URL || "http://localhost:5000";
      const res = await fetch(`${base}/api/billing/payments/${paymentId}/invoice`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `OPDHub-Invoice-${paymentId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      toast.error(err.message || "Could not download invoice.");
    }
  };

  const handleRenew = async () => {
    const errs: Record<string, string> = {};
    if (!billingState.trim()) errs.billingState = "State is required for GST invoicing.";
    const cleanGstin = customerGstin.trim().toUpperCase();
    if (cleanGstin && !GSTIN_REGEX.test(cleanGstin)) {
      errs.customerGstin = "Enter a valid 15-character Indian GSTIN.";
    } else if (cleanGstin && billingState.trim()) {
      const expectedCode = INDIAN_STATE_GST_CODES[billingState.trim()];
      if (expectedCode && cleanGstin.slice(0, 2) !== expectedCode) {
        errs.customerGstin = `GSTIN state code (${cleanGstin.slice(0, 2)}) does not match ${billingState.trim()} (${expectedCode}).`;
      }
    }
    setBillingErrs(errs);
    if (Object.keys(errs).length > 0) return;

    setPaying(true);
    try {
      const order = await apiFetch<any>("/api/billing/create-order", {
        method: "POST",
        body: JSON.stringify({
          months,
          billingName: billingName.trim() || clinic?.name || "",
          billingState: billingState.trim(),
          billingAddress: billingAddress.trim(),
          customerGstin: cleanGstin || null,
        }),
      });

      if (!order.keyId || !window.Razorpay) {
        toast.error("Razorpay payment gateway is unavailable. Please refresh and try again.");
        setPaying(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: "OPDHub (Proficed)",
        description: months === 12 ? "1 Year Subscription" : `${months} Month${months > 1 ? "s" : ""} Subscription`,
        order_id: order.orderId,
        prefill: { email: user?.email, name: user?.fullName },
        handler: async (resp: any) => {
          try {
            await apiFetch("/api/billing/verify", {
              method: "POST",
              body: JSON.stringify({
                razorpayOrderId: resp.razorpay_order_id,
                razorpayPaymentId: resp.razorpay_payment_id,
                razorpaySignature: resp.razorpay_signature,
              }),
            });
            toast.success("Subscription renewed successfully!");
            await refreshMe();
            await loadBilling(months);
          } catch (err: any) {
            toast.error(err.message || "Verification failed.");
          } finally {
            setPaying(false);
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      });
      rzp.open();
    } catch (err: any) {
      toast.error(err.message || "Could not initiate payment.");
      setPaying(false);
    }
  };

  const handleExportClinicData = async () => {
    setExportingData(true);
    try {
      const data = await apiFetch<{ clinicName: string; patients: any[]; bills: any[] }>("/api/billing/export-data");
      const wb = XLSX.utils.book_new();
      const patientRows = (data.patients || []).map((p) => ({
        ID: p.id,
        Name: p.name,
        Phone: p.phone || "",
        Age: p.age ?? "",
        Gender: p.gender || "",
        PendingBalance: p.dueAmount ?? 0,
      }));
      const billRows = (data.bills || []).map((b) => ({
        BillNumber: b.billNumber,
        Date: b.date,
        PatientName: b.patientName,
        PaymentMode: b.paymentMode,
        TotalAmount: b.totalAmount,
        PaidAmount: b.paidAmount,
        Status: b.paymentStatus,
      }));
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(patientRows), "Patients");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(billRows), "Bills");
      XLSX.writeFile(wb, `opdhub-clinic-data-${dayjs().format("YYYY-MM-DD")}.xlsx`);
      toast.success("Clinic data exported to Excel.");
    } catch (err: any) {
      toast.error(err.message || "Could not export clinic data.");
    } finally {
      setExportingData(false);
    }
  };

  const q = quoteData?.quote;

  return (
    <div style={{ maxWidth: 980, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
      {clinic?.isExpired && (
        <Alert
          tone="error"
          title="Subscription Expired"
          action={
            <Button
              size="sm"
              variant="secondary"
              icon={<Download size={14} />}
              loading={exportingData}
              onClick={handleExportClinicData}
            >
              Download Data (Excel)
            </Button>
          }
        >
          Your trial or subscription has expired and OPD features are disabled. We retain your clinic data for 30 days—renew below to resume operations, or download your records to Excel.
        </Alert>
      )}

      <div className="ui-grid-3">
        <StatCard label="Plan Status" value={formatClinicStatus(clinic?.status, clinic?.isExpired)} />
        <StatCard label="Days Remaining" value={`${clinic?.daysLeft ?? 0} days`} />
        <StatCard
          label={months === 12 ? "Annual Plan Savings" : "Early Renewal Discount"}
          value={`${q?.discountPercent ?? 0}% OFF`}
          accent="var(--success)"
        />
      </div>

      <Panel
        title={
          <>
            <Crown size={16} color="var(--accent)" />
            <span>Subscription & Early Renewal</span>
          </>
        }
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ maxWidth: 320 }}>
            <FloatingSelect
              label="Renewal Duration"
              value={String(months)}
              onValueChange={(v) => setMonths(Number(v))}
              options={[
                { value: "1", label: "1 Month" },
                { value: "3", label: "3 Months" },
                { value: "6", label: "6 Months" },
                { value: "12", label: "1 Year (₹799/mo + GST · Save ₹2,400)" },
              ]}
            />
          </div>

          <div
            style={{
              padding: 16,
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div style={{ fontSize: 13.5, fontWeight: 700 }}>GST & Billing Details</div>
            <div className="ui-grid-2">
              <FloatingInput
                label="Billing / Legal Name"
                value={billingName}
                onValueChange={setBillingName}
                placeholder="Clinic or Legal Entity Name"
              />
              <FloatingSelect
                label="State (Place of Supply)"
                value={billingState}
                onValueChange={(v) => {
                  setBillingState(v);
                  if (billingErrs.billingState) setBillingErrs((p) => ({ ...p, billingState: "" }));
                }}
                options={[
                  { value: "", label: "Select State / UT" },
                  ...INDIAN_STATES.map((s) => ({ value: s, label: s })),
                ]}
                error={billingErrs.billingState}
              />
            </div>
            <div className="ui-grid-2">
              <FloatingInput
                label="Billing Address"
                value={billingAddress}
                onValueChange={setBillingAddress}
                placeholder="Street, City, PIN"
              />
              <FloatingInput
                label="GSTIN (Optional)"
                value={customerGstin}
                maxLength={15}
                onValueChange={(v) => {
                  setCustomerGstin(v.toUpperCase());
                  if (billingErrs.customerGstin) setBillingErrs((p) => ({ ...p, customerGstin: "" }));
                }}
                placeholder="24AAAAA0000A1Z5"
                hint="Leave blank if unregistered (B2C). Cannot be modified after the GST Tax Invoice is issued."
                error={billingErrs.customerGstin}
              />
            </div>
          </div>

          {q && (
            <div
              style={{
                padding: 16,
                borderRadius: 8,
                background: "var(--bg-subtle)",
                border: "1px solid var(--border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 16,
              }}
            >
              <div style={{ minWidth: 260, flex: 1 }}>
                <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 6 }}>
                  SAC: <strong>998314</strong> (SaaS / IT Services)
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 13, color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>
                  {months === 12 ? (
                    <div style={{ display: "flex", justifyContent: "space-between", maxWidth: 380 }}>
                      <span>Annual Plan (12 Months @ ₹799/mo · Save ₹2,400/yr)</span>
                      <span>₹{Number(q.subtotalAmount ?? 9588).toFixed(2)}</span>
                    </div>
                  ) : (
                    <>
                      <div style={{ display: "flex", justifyContent: "space-between", maxWidth: 340 }}>
                        <span>Base Amount ({months} Month{months > 1 ? "s" : ""})</span>
                        <span>₹{Number(q.baseAmount ?? 0).toFixed(2)}</span>
                      </div>
                      {q.discountPercent > 0 && (
                        <div style={{ display: "flex", justifyContent: "space-between", maxWidth: 340, color: "var(--success)" }}>
                          <span>Discount ({q.discountPercent}%)</span>
                          <span>-₹{(Number(q.baseAmount ?? 0) - Number(q.subtotalAmount ?? 0)).toFixed(2)}</span>
                        </div>
                      )}
                      <div style={{ display: "flex", justifyContent: "space-between", maxWidth: 340 }}>
                        <span>Taxable Subtotal (₹{(Number(q.subtotalAmount ?? 0) / months).toFixed(2)}/mo)</span>
                        <span>₹{Number(q.subtotalAmount ?? 0).toFixed(2)}</span>
                      </div>
                    </>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", maxWidth: 380 }}>
                    <span>
                      GST (18% · {!billingState ? "Select state for tax split" : billingState === "Gujarat" ? "9% CGST + 9% SGST" : "18% IGST"})
                    </span>
                    <span>₹{Number(q.gstAmount ?? 0).toFixed(2)}</span>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
                  <div style={{ fontSize: 26, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                    ₹{Number(q.finalAmount ?? 0).toFixed(2)}
                  </div>
                  <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--accent)" }}>
                    Total Payable (incl. 18% GST)
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6, maxWidth: 320 }}>
                <div style={{ fontSize: 11.5, color: "var(--muted)", textAlign: "right", lineHeight: 1.45 }}>
                  By proceeding with payment, you agree to our{" "}
                  <Link to="/terms" style={{ color: "var(--accent)", textDecoration: "underline" }}>Terms</Link>,{" "}
                  <Link to="/privacy" style={{ color: "var(--accent)", textDecoration: "underline" }}>Privacy Policy</Link>, and{" "}
                  <Link to="/refund-policy" style={{ color: "var(--accent)", textDecoration: "underline" }}>Refund Policy</Link>.
                </div>
                <Button size="lg" icon={<Zap size={15} />} loading={paying} onClick={handleRenew}>
                  Pay ₹{Number(q.finalAmount ?? 0).toFixed(2)} via Razorpay
                </Button>
                <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
                  Your official GST Tax Invoice will be emailed within 24 hours of payment.
                </div>
              </div>
            </div>
          )}

          <div
            style={{
              padding: "12px 14px",
              borderRadius: 8,
              border: "1px solid var(--border)",
              background: "var(--surface)",
              fontSize: 12.5,
              color: "var(--muted)",
              lineHeight: 1.6,
            }}
          >
            <strong style={{ color: "var(--text)" }}>Early-Renewal Discount Tiers (1, 3, or 6-month renewals):</strong>{" "}
            1–6 days remaining: <strong>5% off</strong> · 7–14 days remaining: <strong>8% off</strong> · 15–29 days remaining: <strong>12% off</strong> · 30+ days remaining: <strong>20% off</strong>. The 1-Year Plan includes a flat 20% discount anytime.
          </div>
        </div>
      </Panel>

      <Panel title="Payment History" bodyStyle={{ padding: 0 }}>
        {history.length === 0 ? (
          <EmptyState title="No payment history yet" description="Completed subscription payments will appear here." />
        ) : (
          <div className="ui-table-wrap">
            <table className="ui-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Order ID</th>
                  <th>Payment ID</th>
                  <th>Days Added</th>
                  <th>Subtotal</th>
                  <th>GST (18%)</th>
                  <th>Total Paid</th>
                  <th>Status</th>
                  <th>Invoice</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id}>
                    <td>{dayjs(h.createdAt).format("DD MMM YYYY, HH:mm")}</td>
                    <td style={{ fontFamily: "monospace", fontSize: 12.5 }}>{h.razorpayOrderId || "—"}</td>
                    <td style={{ fontFamily: "monospace", fontSize: 12.5 }}>{h.razorpayPaymentId || "—"}</td>
                    <td>{h.daysAdded ?? 30}d</td>
                    <td style={{ fontVariantNumeric: "tabular-nums" }}>
                      ₹{Number(h.subtotalAmount || h.finalAmount || 0).toFixed(2)}
                    </td>
                    <td style={{ fontVariantNumeric: "tabular-nums", color: "var(--muted)" }}>
                      ₹{Number(h.gstAmount || 0).toFixed(2)}
                    </td>
                    <td style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                      ₹{Number(h.finalAmount || 0).toFixed(2)}
                    </td>
                    <td>
                      <Badge tone={h.status === "paid" || h.status === "captured" ? "green" : "amber"}>
                        {h.status ? h.status.charAt(0).toUpperCase() + h.status.slice(1) : "—"}
                      </Badge>
                    </td>
                    <td style={{ fontSize: 12.5 }}>
                      {h.invoiceUrl ? (
                        <button
                          type="button"
                          onClick={() => handleDownloadInvoice(h.id)}
                          style={{
                            fontWeight: 600,
                            background: "none",
                            border: "none",
                            padding: 0,
                            color: "var(--accent)",
                            cursor: "pointer",
                            textDecoration: "underline",
                            fontSize: 12.5,
                          }}
                        >
                          Download PDF
                        </button>
                      ) : h.status === "paid" || h.status === "captured" ? (
                        <span style={{ color: "var(--muted)" }}>Pending (within 24h)</span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
