import { useEffect, useState } from "react";
import { Crown, Zap } from "lucide-react";
import dayjs from "dayjs";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Alert, Badge, Button, EmptyState, Panel, StatCard } from "../components/ui/Primitives";
import { FloatingSelect } from "../components/ui/Field";
import { toast } from "../components/ui/Toast";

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
    loadBilling(months);
  }, [months]);

  const handleRenew = async () => {
    setPaying(true);
    try {
      const order = await apiFetch<any>("/api/billing/create-order", {
        method: "POST",
        body: JSON.stringify({ months }),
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
        name: "OPDHub SaaS",
        description: `${months} Month(s) Subscription Renewal`,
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

  const q = quoteData?.quote;

  return (
    <div style={{ maxWidth: 980, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
      {clinic?.isExpired && (
        <Alert tone="error" title="Subscription Expired">
          Your trial or subscription has expired. Renew below to unlock OPD operations.
        </Alert>
      )}

      <div className="ui-grid-3">
        <StatCard label="Plan Status" value={(clinic?.status || "-").toUpperCase()} />
        <StatCard label="Days Remaining" value={`${clinic?.daysLeft ?? 0} days`} />
        <StatCard
          label="Early Renewal Discount"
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
                { value: "12", label: "12 Months (Best Value)" },
              ]}
            />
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
              <div>
                <div style={{ fontSize: 13, color: "var(--muted)" }}>
                  Base: ₹{q.baseAmount ?? q.subtotal ?? q.finalAmount}
                  {q.discountPercent > 0 ? ` · Discount: ${q.discountPercent}%` : ""}
                </div>
                <div style={{ fontSize: 26, fontWeight: 800, marginTop: 2, fontVariantNumeric: "tabular-nums" }}>
                  ₹{q.finalAmount}
                </div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 4 }}>
                  All prices are final and inclusive of applicable taxes (no extra GST at checkout).
                </div>
              </div>
              <Button size="lg" icon={<Zap size={15} />} loading={paying} onClick={handleRenew}>
                Pay ₹{q.finalAmount} via Razorpay
              </Button>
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
            <strong style={{ color: "var(--text)" }}>Early-Renewal Discount Tiers:</strong>{" "}
            1–6 days remaining: <strong>5% off</strong> · 7–14 days remaining: <strong>8% off</strong> · 15–29 days remaining: <strong>12% off</strong> · 30+ days remaining: <strong>20% off</strong>.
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
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id}>
                    <td>{dayjs(h.createdAt).format("DD MMM YYYY, HH:mm")}</td>
                    <td style={{ fontFamily: "monospace", fontSize: 12.5 }}>{h.razorpayOrderId || "—"}</td>
                    <td style={{ fontFamily: "monospace", fontSize: 12.5 }}>{h.razorpayPaymentId || "—"}</td>
                    <td>{h.daysAdded ?? 30}d</td>
                    <td style={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>₹{h.finalAmount ?? 0}</td>
                    <td>
                      <Badge tone={h.status === "paid" || h.status === "captured" ? "green" : "amber"}>
                        {h.status}
                      </Badge>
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
