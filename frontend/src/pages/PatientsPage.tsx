import { useEffect, useState } from "react";
import { Card, Table, Input, Button, Drawer, Tag, Space, Modal, Form, InputNumber, Select, message, Descriptions, Divider, Grid } from "antd";
import { SearchOutlined, DollarOutlined, HistoryOutlined } from "@ant-design/icons";
import { apiFetch } from "../api/client";
import { getTextColumnFilter } from "../utils/tableFilters";

const { useBreakpoint } = Grid;

export default function PatientsPage() {
  const screens = useBreakpoint();
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [history, setHistory] = useState<any | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [payForm] = Form.useForm();

  const loadPatients = async (q = search) => {
    setLoading(true);
    try {
      const res = await apiFetch<any[]>(`/api/opd/patients?search=${encodeURIComponent(q)}`);
      setPatients(res);
    } catch (err: any) {
      message.error(err.message || "Failed to load patients.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatients("");
  }, []);

  const openHistory = async (patientId: number) => {
    try {
      const res = await apiFetch<any>(`/api/opd/patients/${patientId}/history`);
      setHistory(res);
    } catch (err: any) {
      message.error(err.message || "Failed to load patient history.");
    }
  };

  const handleAccountPayment = async (values: any) => {
    if (!history) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/opd/patients/${history.patient.id}/payments`, {
        method: "POST",
        body: JSON.stringify(values),
      });
      message.success("Payment recorded to patient account!");
      setPayOpen(false);
      payForm.resetFields();
      openHistory(history.patient.id);
      loadPatients();
    } catch (err: any) {
      message.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 1200, margin: "24px auto" }}>
      <Card
        title="Patients & Account Dues"
        extra={
          <Input.Search
            placeholder="Search name or phone..."
            prefix={<SearchOutlined />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onSearch={(val) => loadPatients(val)}
            style={{ width: "100%", maxWidth: 260 }}
            allowClear
          />
        }
      >
        <Table
          rowKey="id"
          loading={loading}
          scroll={{ x: "max-content" }}
          dataSource={patients}
          columns={[
            {
              title: "Patient",
              dataIndex: "name",
              sorter: (a, b) => a.name.localeCompare(b.name),
              ...getTextColumnFilter("Search patient name...", (r: any) => r.name),
              render: (n) => <strong>{n}</strong>,
            },
            {
              title: "Phone",
              dataIndex: "phone",
              ...getTextColumnFilter("Search phone...", (r: any) => r.phone || ""),
            },
            {
              title: "Age/Gender",
              filters: [
                { text: "Male", value: "Male" },
                { text: "Female", value: "Female" },
                { text: "Other", value: "Other" },
              ],
              onFilter: (value, record) => (record.gender || "") === value,
              render: (_, r) => `${r.age ?? "-"} / ${r.gender || "-"}`,
            },
            {
              title: "Open Cases",
              sorter: (a, b) => a.openCases.length - b.openCases.length,
              render: (_, r) => r.openCases.length,
            },
            {
              title: "Account Due",
              dataIndex: "dueAmount",
              sorter: (a, b) => a.dueAmount - b.dueAmount,
              filters: [
                { text: "Has Due (> ₹0)", value: "due" },
                { text: "Settled (₹0)", value: "settled" },
              ],
              onFilter: (value, record) => (value === "due" ? record.dueAmount > 0 : record.dueAmount <= 0),
              render: (d: number) => <Tag color={d > 0 ? "red" : "green"}>₹ {d.toFixed(2)}</Tag>,
            },
            {
              title: "Actions",
              render: (_, r) => (
                <Button size="small" icon={<HistoryOutlined />} onClick={() => openHistory(r.id)}>
                  Cases &amp; Ledger
                </Button>
              ),
            },
          ]}
        />
      </Card>

      <Drawer
        title={history ? `Patient Account — ${history.patient.name}` : ""}
        open={history !== null}
        onClose={() => setHistory(null)}
        width={screens.md ? 720 : "100%"}
        extra={
          history && (
            <Button type="primary" icon={<DollarOutlined />} onClick={() => setPayOpen(true)}>
              Settle Account Due
            </Button>
          )
        }
      >
        {history && (
          <>
            <Descriptions bordered size="small" column={{ xs: 1, sm: 2 }}>
              <Descriptions.Item label="Phone">{history.patient.phone || "-"}</Descriptions.Item>
              <Descriptions.Item label="Outstanding Due">
                <Tag color={(history.patient.dueAmount ?? 0) > 0 ? "red" : "green"}>
                  ₹ {Number(history.patient.dueAmount ?? 0).toFixed(2)}
                </Tag>
              </Descriptions.Item>
            </Descriptions>

            <Divider>Cases &amp; Visits</Divider>
            {history.cases.map((c: any) => (
              <Card key={c.id} size="small" title={`${c.caseNumber} — ${c.title}`} extra={<Tag>{c.status}</Tag>} style={{ marginBottom: 12 }}>
                {c.visits.map((v: any) => (
                  <div key={v.id} style={{ padding: "6px 0", borderBottom: "1px solid #f0f0f0" }}>
                    <Space>
                      <strong>{v.visitDate}</strong>
                      <Tag>Token #{v.tokenNumber}</Tag>
                      <Tag>{v.queueStatus}</Tag>
                      {v.bill && <span>Bill #{v.bill.billNumber}: ₹{v.bill.totalAmount} (Paid ₹{v.bill.paidAmount})</span>}
                    </Space>
                    {v.diagnosis && <div style={{ fontSize: 12 }}>Dx: {v.diagnosis}</div>}
                    {v.prescriptionText && <div style={{ fontSize: 12, color: "#555" }}>Rx: {v.prescriptionText}</div>}
                  </div>
                ))}
              </Card>
            ))}

            <Divider>Account Ledger</Divider>
            <Table
              size="small"
              rowKey="id"
              pagination={false}
              scroll={{ x: "max-content" }}
              dataSource={history.ledger}
              columns={[
                { title: "Type", dataIndex: "entryType", render: (t) => <Tag color={t === "charge" ? "volcano" : "green"}>{t.toUpperCase()}</Tag> },
                { title: "Amount", dataIndex: "amount", render: (a: number) => `₹ ${a.toFixed(2)}` },
                { title: "Mode", dataIndex: "paymentMode" },
                { title: "Notes", dataIndex: "notes" },
              ]}
            />
          </>
        )}
      </Drawer>

      <Modal title="Record Patient Account Payment" open={payOpen} onCancel={() => !submitting && setPayOpen(false)} footer={null}>
        <Form form={payForm} layout="vertical" onFinish={handleAccountPayment} initialValues={{ paymentMode: "Cash" }} disabled={submitting}>
          <Form.Item name="amount" label="Amount (₹)" rules={[{ required: true }]}>
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item name="paymentMode" label="Payment Mode" rules={[{ required: true }]}>
            <Select options={["Cash", "UPI", "NEFT", "Card", "Other"].map((m) => ({ value: m, label: m }))} />
          </Form.Item>
          <Form.Item name="notes" label="Notes">
            <Input placeholder="Settling previous dues" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={submitting}>
            Record Payment
          </Button>
        </Form>
      </Modal>
    </div>
  );
}
