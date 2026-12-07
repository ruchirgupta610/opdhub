import { useEffect, useState } from "react";
import { Card, Table, Input, DatePicker, Select, Button, Space, Tag, Modal, message, Row, Col, Statistic } from "antd";
import { FileExcelOutlined, EyeOutlined, PrinterOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import PrintReceipt, { type PrintableBill } from "../components/PrintReceipt";
import { printBillDirectly } from "../utils/printBill";

const { RangePicker } = DatePicker;

export default function BillsPage() {
  const { clinic } = useAuth();
  const [bills, setBills] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [patientName, setPatientName] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<string | undefined>();
  const [dates, setDates] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null);
  const [previewBill, setPreviewBill] = useState<PrintableBill | null>(null);

  const loadBills = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: "10" });
      if (patientName.trim()) params.set("patientName", patientName.trim());
      if (paymentStatus) params.set("paymentStatus", paymentStatus);
      if (dates?.[0]) params.set("startDate", dates[0].format("YYYY-MM-DD"));
      if (dates?.[1]) params.set("endDate", dates[1].format("YYYY-MM-DD"));

      const res = await apiFetch<{ data: any[]; total: number }>(`/api/bills?${params}`);
      setBills(res.data);
      setTotal(res.total);
    } catch (err: any) {
      message.error(err.message || "Failed to load bills.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBills();
  }, [page, patientName, paymentStatus, dates]);

  const handleExport = async () => {
    try {
      const start = dates?.[0]?.format("YYYY-MM-DD") || dayjs().startOf("month").format("YYYY-MM-DD");
      const end = dates?.[1]?.format("YYYY-MM-DD") || dayjs().format("YYYY-MM-DD");
      const rows = await apiFetch<any[]>(`/api/bills/export?startDate=${start}&endDate=${end}`);
      if (rows.length === 0) {
        message.info("No bills found in the selected date range.");
        return;
      }
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Bills");
      XLSX.writeFile(wb, `OPDHub_Bills_${start}_to_${end}.xlsx`);
      message.success("Excel report downloaded.");
    } catch (err: any) {
      message.error(err.message || "Failed to export Excel report.");
    }
  };

  const pageBilled = bills.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
  const pagePaid = bills.reduce((s, b) => s + Number(b.paidAmount || 0), 0);
  const pageDue = Math.max(0, pageBilled - pagePaid);

  return (
    <div style={{ maxWidth: 1200, margin: "24px auto" }}>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col xs={24} md={8}>
          <Card><Statistic title="Billed (This Page)" value={pageBilled} precision={2} prefix="₹" /></Card>
        </Col>
        <Col xs={24} md={8}>
          <Card><Statistic title="Collected (This Page)" value={pagePaid} precision={2} prefix="₹" valueStyle={{ color: "#10b981" }} /></Card>
        </Col>
        <Col xs={24} md={8}>
          <Card><Statistic title="Pending Balance (This Page)" value={pageDue} precision={2} prefix="₹" valueStyle={{ color: pageDue > 0 ? "#f59e0b" : undefined }} /></Card>
        </Col>
      </Row>
      <Card
        title="All Bills &amp; Reports"
        extra={
          <Space wrap>
            <Input.Search placeholder="Patient name..." onSearch={setPatientName} allowClear style={{ width: 200 }} />
            <RangePicker value={dates} onChange={(v) => setDates(v as any)} format="YYYY-MM-DD" />
            <Select
              allowClear
              placeholder="Status"
              style={{ width: 130 }}
              onChange={setPaymentStatus}
              options={[
                { value: "paid", label: "Paid" },
                { value: "partial", label: "Partial" },
                { value: "unpaid", label: "Unpaid" },
              ]}
            />
            <Button icon={<FileExcelOutlined />} onClick={handleExport} style={{ color: "#217346", borderColor: "#217346" }}>
              Export Excel
            </Button>
          </Space>
        }
      >
        <Table
          rowKey="id"
          loading={loading}
          dataSource={bills}
          pagination={{ current: page, pageSize: 10, total, onChange: setPage }}
          columns={[
            { title: "Bill #", dataIndex: "billNumber", width: 90 },
            { title: "Date", dataIndex: "date", width: 120 },
            { title: "Patient", dataIndex: "patientName" },
            { title: "Mode", dataIndex: "paymentMode", width: 100 },
            { title: "Total", dataIndex: "totalAmount", render: (v: number) => `₹ ${v.toFixed(2)}` },
            { title: "Paid", dataIndex: "paidAmount", render: (v: number) => `₹ ${v.toFixed(2)}` },
            {
              title: "Status",
              dataIndex: "paymentStatus",
              render: (s: string) => <Tag color={s === "paid" ? "green" : s === "partial" ? "orange" : "red"}>{s.toUpperCase()}</Tag>,
            },
            {
              title: "Actions",
              render: (_, r) => (
                <Space>
                  <Button
                    size="small"
                    icon={<EyeOutlined />}
                    onClick={async () => {
                      try {
                        const full = await apiFetch<PrintableBill>(`/api/bills/${r.id}`);
                        setPreviewBill(full);
                      } catch (err: any) {
                        message.error(err.message || "Failed to load receipt.");
                      }
                    }}
                  />
                  {clinic && (
                    <Button
                      size="small"
                      icon={<PrinterOutlined />}
                      onClick={async () => {
                        try {
                          const full = await apiFetch<PrintableBill>(`/api/bills/${r.id}`);
                          printBillDirectly(full, clinic);
                        } catch (err: any) {
                          message.error(err.message || "Failed to print receipt.");
                        }
                      }}
                    />
                  )}
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={previewBill ? `Receipt #${previewBill.billNumber}` : ""}
        open={previewBill !== null}
        onCancel={() => setPreviewBill(null)}
        width={760}
        footer={[
          <Button key="close" onClick={() => setPreviewBill(null)}>Close</Button>,
          clinic && previewBill && (
            <Button key="print" type="primary" icon={<PrinterOutlined />} onClick={() => printBillDirectly(previewBill, clinic)}>
              Print
            </Button>
          ),
        ]}
      >
        {previewBill && clinic && <PrintReceipt bill={previewBill} clinic={clinic} />}
      </Modal>
    </div>
  );
}
