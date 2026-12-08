import { useEffect, useState } from "react";
import { Card, Select, Button, Typography, Tag, Table, Alert, Space, message, Statistic, Row, Col } from "antd";
import { CrownOutlined, ThunderboltOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";

const { Title, Text } = Typography;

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
      message.error(err.message || "Failed to load subscription details.");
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

      if (!order.keyId || order.orderId.startsWith("order_local_")) {
        // Local mock mode when Razorpay keys are not set
        await apiFetch("/api/billing/verify", {
          method: "POST",
          body: JSON.stringify({
            razorpayOrderId: order.orderId,
            razorpayPaymentId: `pay_local_${Date.now()}`,
            razorpaySignature: "local_mock",
          }),
        });
        message.success("Subscription renewed successfully.");
        await refreshMe();
        await loadBilling(months);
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
            message.success("Subscription renewed successfully!");
            await refreshMe();
            await loadBilling(months);
          } catch (err: any) {
            message.error(err.message);
          } finally {
            setPaying(false);
          }
        },
        modal: { ondismiss: () => setPaying(false) },
      });
      rzp.open();
    } catch (err: any) {
      message.error(err.message);
      setPaying(false);
    }
  };

  const q = quoteData?.quote;

  return (
    <div style={{ maxWidth: 960, margin: "24px auto" }}>
      {clinic?.isExpired && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message="Your trial or subscription has expired. Renew below to unlock OPD operations."
        />
      )}

      <Card title={<Space><CrownOutlined /> Subscription &amp; Early Renewal</Space>} style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
          <Col xs={24} sm={8}><Statistic title="Plan Status" value={clinic?.status?.toUpperCase() || "-"} /></Col>
          <Col xs={24} sm={8}><Statistic title="Days Remaining" value={clinic?.daysLeft ?? 0} suffix="days" /></Col>
          <Col xs={24} sm={8}>
            <Statistic
              title="Early Renewal Discount"
              value={q?.discountPercent ?? 0}
              suffix="% OFF"
              valueStyle={{ color: "#52c41a" }}
            />
          </Col>
        </Row>

        <Space direction="vertical" style={{ width: "100%" }} size="middle">
          <div>
            <Text strong style={{ marginRight: 12 }}>Select Renewal Duration:</Text>
            <Select
              value={months}
              onChange={setMonths}
              style={{ width: 200 }}
              options={[
                { value: 1, label: "1 Month (₹999 base)" },
                { value: 3, label: "3 Months (₹2,997 base)" },
                { value: 6, label: "6 Months (₹5,994 base)" },
                { value: 12, label: "12 Months (₹11,988 base)" },
              ]}
            />
          </div>

          {q && (
            <Card size="small" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-border)" }}>
              <Title level={5} style={{ marginTop: 0 }}>
                Payable: ₹{q.finalAmount.toFixed(2)}{" "}
                {q.discountPercent > 0 && (
                  <Text delete type="secondary" style={{ fontSize: 14 }}>
                    ₹{q.baseAmount.toFixed(2)}
                  </Text>
                )}
              </Title>
              <Text type="secondary">
                Early renewal adds {q.daysToAdd} days on top of your existing validity → New expiry:{" "}
                <strong>{dayjs(q.projectedNewExpiry).format("DD MMM YYYY")}</strong>
              </Text>
            </Card>
          )}

          <Button type="primary" size="large" icon={<ThunderboltOutlined />} loading={paying} onClick={handleRenew}>
            {quoteData?.isMockMode ? "Renew Subscription" : "Pay with Razorpay"}
          </Button>
        </Space>
      </Card>

      <Card title="Payment History">
        <Table
          rowKey="id"
          scroll={{ x: "max-content" }}
          dataSource={history}
          pagination={false}
          columns={[
            { title: "Order ID", dataIndex: "razorpayOrderId" },
            { title: "Base ₹", dataIndex: "baseAmount" },
            { title: "Discount", dataIndex: "discountPercent", render: (d) => `${d}%` },
            { title: "Paid ₹", dataIndex: "finalAmount", render: (a: number) => <strong>₹{a.toFixed(2)}</strong> },
            { title: "Days", dataIndex: "daysAdded" },
            { title: "Status", dataIndex: "status", render: (s: string) => <Tag color={s === "paid" ? "green" : "orange"}>{s.toUpperCase()}</Tag> },
          ]}
        />
      </Card>
    </div>
  );
}
