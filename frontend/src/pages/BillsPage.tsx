import { useEffect, useState } from "react";
import {
  Card, Table, Input, InputNumber, DatePicker, Select, Button, Space, Tag, Modal,
  message, Row, Col, Statistic, Checkbox, Flex, Popconfirm, Form, Divider
} from "antd";
import type { ColumnsType, TablePaginationConfig } from "antd/es/table";
import type { SorterResult } from "antd/es/table/interface";
import {
  FileExcelOutlined, EyeOutlined, PrinterOutlined, EditOutlined,
  DeleteOutlined, SearchOutlined, FilterFilled, ReloadOutlined, PlusOutlined
} from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import * as XLSX from "xlsx";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import PrintReceipt, { type PrintableBill } from "../components/PrintReceipt";
import { printBillDirectly } from "../utils/printBill";
import FloatFormItem from "../components/FloatFormItem";

const { RangePicker } = DatePicker;
const PAYMENT_MODES = ["Cash", "UPI", "NEFT", "Card", "Other"];

interface BillRow {
  id: number;
  billNumber: number;
  date: string;
  patientName: string;
  patientId: number;
  paymentMode: string;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: string;
}

export default function BillsPage() {
  const { user, clinic } = useAuth();
  const [bills, setBills] = useState<BillRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<any | null>(null);

  // Column Filters (exact CliniVault parity)
  const [billNumberFilter, setBillNumberFilter] = useState<number | undefined>(undefined);
  const [dateRange, setDateRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [patientNameFilter, setPatientNameFilter] = useState<string>("");
  const [selectedPaymentModes, setSelectedPaymentModes] = useState<string[]>([]);
  const [minAmountFilter, setMinAmountFilter] = useState<number | undefined>(undefined);
  const [maxAmountFilter, setMaxAmountFilter] = useState<number | undefined>(undefined);

  // Pagination & Sorting
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortBy, setSortBy] = useState<"BillNumber" | "Date" | "PatientName" | "TotalAmount">("BillNumber");
  const [sortOrder, setSortOrder] = useState<"ASC" | "DESC">("DESC");

  // Preview & Edit Modals
  const [previewBill, setPreviewBill] = useState<PrintableBill | null>(null);
  const [editingBill, setEditingBill] = useState<PrintableBill | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm] = Form.useForm();

  const canEdit = user?.role === "doctor" || Boolean(clinic?.receptionistCanEditBills);
  const canDelete = user?.role === "doctor" || Boolean(clinic?.receptionistCanDeleteBills);

  const loadBills = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        sortBy,
        sortOrder,
      });
      if (billNumberFilter !== undefined) params.set("billNumber", String(billNumberFilter));
      if (patientNameFilter.trim()) params.set("patientName", patientNameFilter.trim());
      if (dateRange?.[0]) params.set("startDate", dateRange[0].format("YYYY-MM-DD"));
      if (dateRange?.[1]) params.set("endDate", dateRange[1].format("YYYY-MM-DD"));
      if (selectedPaymentModes.length > 0) params.set("paymentModes", selectedPaymentModes.join(","));
      if (minAmountFilter !== undefined) params.set("minAmount", String(minAmountFilter));
      if (maxAmountFilter !== undefined) params.set("maxAmount", String(maxAmountFilter));

      const [res, sumRes] = await Promise.all([
        apiFetch<{ data: BillRow[]; total: number }>(`/api/bills?${params}`),
        apiFetch<any>("/api/bills/summary").catch(() => null),
      ]);
      setBills(res.data);
      setTotal(res.total);
      if (sumRes) setSummary(sumRes);
    } catch (err: any) {
      message.error(err.message || "Failed to load bills.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBills();
  }, [
    page,
    pageSize,
    billNumberFilter,
    dateRange,
    patientNameFilter,
    selectedPaymentModes,
    minAmountFilter,
    maxAmountFilter,
    sortBy,
    sortOrder,
  ]);

  const handleTableChange = (
    pagination: TablePaginationConfig,
    _: unknown,
    sorter: SorterResult<BillRow> | SorterResult<BillRow>[]
  ) => {
    if (pagination.current) setPage(pagination.current);
    if (pagination.pageSize) setPageSize(pagination.pageSize);

    if (!Array.isArray(sorter) && sorter.field) {
      const map: Record<string, "BillNumber" | "Date" | "PatientName" | "TotalAmount"> = {
        billNumber: "BillNumber",
        date: "Date",
        patientName: "PatientName",
        totalAmount: "TotalAmount",
      };
      const mapped = map[sorter.field as string];
      if (mapped) {
        setSortBy(mapped);
        setSortOrder(sorter.order === "ascend" ? "ASC" : "DESC");
      }
    }
  };

  const handleResetAllFilters = () => {
    setBillNumberFilter(undefined);
    setDateRange(null);
    setPatientNameFilter("");
    setSelectedPaymentModes([]);
    setMinAmountFilter(undefined);
    setMaxAmountFilter(undefined);
    setPage(1);
  };

  const hasActiveFilters =
    billNumberFilter !== undefined ||
    dateRange !== null ||
    patientNameFilter !== "" ||
    selectedPaymentModes.length > 0 ||
    minAmountFilter !== undefined ||
    maxAmountFilter !== undefined;

  const handleOpenPreview = async (id: number) => {
    try {
      const full = await apiFetch<PrintableBill>(`/api/bills/${id}`);
      setPreviewBill(full);
    } catch (err: any) {
      message.error(err.message || "Failed to load receipt.");
    }
  };

  const handleOpenEdit = async (id: number) => {
    try {
      const full = await apiFetch<PrintableBill>(`/api/bills/${id}`);
      setEditingBill(full);
      editForm.setFieldsValue({
        date: dayjs(full.date),
        paymentMode: full.paymentMode,
        paidAmount: full.paidAmount,
        items: full.items.map((i) => ({ lineItem: i.lineItem, amount: i.amount })),
      });
    } catch (err: any) {
      message.error(err.message || "Failed to load bill for editing.");
    }
  };

  const handleSaveEdit = async (values: any) => {
    if (!editingBill) return;
    const payload = {
      date: values.date.format("YYYY-MM-DD"),
      paymentMode: values.paymentMode,
      paidAmount: Number(values.paidAmount ?? 0),
      items: (values.items || []).map((i: any) => ({
        lineItem: (i.lineItem ?? "").trim(),
        amount: Number(i.amount ?? 0),
      })),
    };
    const orig = {
      date: editingBill.date,
      paymentMode: editingBill.paymentMode,
      paidAmount: Number(editingBill.paidAmount),
      items: editingBill.items.map((i) => ({ lineItem: i.lineItem.trim(), amount: Number(i.amount) })),
    };
    if (JSON.stringify(payload) === JSON.stringify(orig)) {
      message.info("No changes to save.");
      setEditingBill(null);
      return;
    }

    setSavingEdit(true);
    try {
      await apiFetch(`/api/bills/${editingBill.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      message.success("Bill updated successfully.");
      setEditingBill(null);
      loadBills();
    } catch (err: any) {
      message.error(err.message || "Failed to update bill.");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteBill = async (id: number) => {
    try {
      await apiFetch(`/api/bills/${id}`, { method: "DELETE" });
      message.success("Bill deleted.");
      loadBills();
    } catch (err: any) {
      message.error(err.message || "Failed to delete bill.");
    }
  };

  const handleExport = async () => {
    try {
      const start = dateRange?.[0]?.format("YYYY-MM-DD") || dayjs().startOf("month").format("YYYY-MM-DD");
      const end = dateRange?.[1]?.format("YYYY-MM-DD") || dayjs().format("YYYY-MM-DD");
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

  const columns: ColumnsType<BillRow> = [
    {
      title: "Bill #",
      dataIndex: "billNumber",
      key: "billNumber",
      width: 110,
      sorter: true,
      defaultSortOrder: "descend",
      filterIcon: () => <FilterFilled style={{ color: billNumberFilter !== undefined ? "#1677ff" : undefined }} />,
      filterDropdown: ({ close }) => (
        <div style={{ padding: 12, width: 200 }} onKeyDown={(e) => e.stopPropagation()}>
          <div style={{ marginBottom: 8, fontSize: 13, fontWeight: 500 }}>Filter by Bill #:</div>
          <InputNumber
            placeholder="e.g. 1024"
            min={1}
            style={{ width: "100%", marginBottom: 8 }}
            value={billNumberFilter}
            onChange={(val) => {
              setBillNumberFilter(val === null ? undefined : val);
              setPage(1);
            }}
            onPressEnter={() => close()}
          />
          <Row justify="space-between">
            <Button size="small" onClick={() => { setBillNumberFilter(undefined); setPage(1); }}>Reset</Button>
            <Button type="primary" size="small" onClick={() => close()}>OK</Button>
          </Row>
        </div>
      ),
    },
    {
      title: "Date",
      dataIndex: "date",
      key: "date",
      width: 140,
      sorter: true,
      filterIcon: () => <FilterFilled style={{ color: dateRange !== null ? "#1677ff" : undefined }} />,
      filterDropdown: ({ close }) => (
        <div style={{ padding: 12, width: 280 }} onKeyDown={(e) => e.stopPropagation()}>
          <div style={{ marginBottom: 8, fontSize: 13, fontWeight: 500 }}>Filter by Date Range:</div>
          <RangePicker
            value={dateRange}
            onChange={(val) => { setDateRange(val); setPage(1); }}
            format="YYYY-MM-DD"
            style={{ width: "100%", marginBottom: 8 }}
            allowClear
          />
          <Row justify="space-between">
            <Button size="small" onClick={() => { setDateRange(null); setPage(1); }}>Reset</Button>
            <Button type="primary" size="small" onClick={() => close()}>OK</Button>
          </Row>
        </div>
      ),
    },
    {
      title: "Patient Name",
      dataIndex: "patientName",
      key: "patientName",
      sorter: true,
      filterIcon: () => <FilterFilled style={{ color: patientNameFilter !== "" ? "#1677ff" : undefined }} />,
      filterDropdown: ({ close }) => (
        <div style={{ padding: 12, width: 240 }} onKeyDown={(e) => e.stopPropagation()}>
          <Input
            placeholder="Search Patient Name..."
            prefix={<SearchOutlined />}
            value={patientNameFilter}
            onChange={(e) => { setPatientNameFilter(e.target.value); setPage(1); }}
            onPressEnter={() => close()}
            style={{ marginBottom: 8 }}
            allowClear
          />
          <Row justify="space-between">
            <Button size="small" onClick={() => { setPatientNameFilter(""); setPage(1); }}>Reset</Button>
            <Button type="primary" size="small" onClick={() => close()}>OK</Button>
          </Row>
        </div>
      ),
    },
    {
      title: "Mode",
      dataIndex: "paymentMode",
      key: "paymentMode",
      width: 110,
      filterIcon: () => <FilterFilled style={{ color: selectedPaymentModes.length > 0 ? "#1677ff" : undefined }} />,
      filterDropdown: () => (
        <div style={{ padding: 12 }}>
          <Checkbox.Group
            value={selectedPaymentModes}
            onChange={(vals) => { setSelectedPaymentModes(vals as string[]); setPage(1); }}
            style={{ display: "flex", flexDirection: "column", gap: 8 }}
            options={PAYMENT_MODES.map((m) => ({ label: m, value: m }))}
          />
        </div>
      ),
    },
    {
      title: "Total Amt (₹)",
      dataIndex: "totalAmount",
      key: "totalAmount",
      width: 160,
      sorter: true,
      render: (val: number) => <span style={{ whiteSpace: "nowrap" }}>₹ {val.toFixed(2)}</span>,
      filterIcon: () => (
        <FilterFilled style={{ color: minAmountFilter !== undefined || maxAmountFilter !== undefined ? "#1677ff" : undefined }} />
      ),
      filterDropdown: ({ close }) => (
        <div style={{ padding: 12, width: 220 }} onKeyDown={(e) => e.stopPropagation()}>
          <div style={{ marginBottom: 8, fontSize: 13, fontWeight: 500 }}>Amount Range (₹):</div>
          <Flex vertical gap={8} style={{ width: "100%", marginBottom: 8 }}>
            <InputNumber
              placeholder="Min Amount"
              min={0}
              style={{ width: "100%" }}
              value={minAmountFilter}
              onChange={(val) => { setMinAmountFilter(val === null ? undefined : val); setPage(1); }}
            />
            <InputNumber
              placeholder="Max Amount"
              min={0}
              style={{ width: "100%" }}
              value={maxAmountFilter}
              onChange={(val) => { setMaxAmountFilter(val === null ? undefined : val); setPage(1); }}
            />
          </Flex>
          <Row justify="space-between">
            <Button size="small" onClick={() => { setMinAmountFilter(undefined); setMaxAmountFilter(undefined); setPage(1); }}>Reset</Button>
            <Button type="primary" size="small" onClick={() => close()}>OK</Button>
          </Row>
        </div>
      ),
    },
    {
      title: "Status",
      dataIndex: "paymentStatus",
      width: 120,
      render: (s: string, r) => (
        <Tag color={s === "paid" ? "green" : s === "partial" ? "orange" : "red"}>
          {s.toUpperCase()} (₹{r.paidAmount.toFixed(0)})
        </Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      width: 150,
      render: (_, r) => (
        <Space size="small" onClick={(e) => e.stopPropagation()}>
          <Button size="small" icon={<EyeOutlined />} onClick={() => handleOpenPreview(r.id)} />
          {canEdit && <Button size="small" icon={<EditOutlined />} onClick={() => handleOpenEdit(r.id)} />}
          {canDelete && (
            <Popconfirm title="Delete this bill?" onConfirm={() => handleDeleteBill(r.id)} okText="Yes" cancelText="No">
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const pageBilled = bills.reduce((s, b) => s + Number(b.totalAmount || 0), 0);
  const pagePaid = bills.reduce((s, b) => s + Number(b.paidAmount || 0), 0);
  const pageDue = Math.max(0, pageBilled - pagePaid);

  return (
    <div style={{ maxWidth: 1200, margin: "24px auto" }}>
      {summary && (
        <Card size="small" style={{ marginBottom: 16 }}>
          <Row gutter={[16, 12]} align="middle">
            <Col xs={12} sm={6}>
              <Statistic title="Today's Revenue" value={summary.todayPaid} precision={2} prefix="₹" valueStyle={{ fontSize: 18, color: "#10b981" }} />
            </Col>
            <Col xs={12} sm={6}>
              <Statistic title="This Month" value={summary.monthPaid} precision={2} prefix="₹" valueStyle={{ fontSize: 18 }} />
            </Col>
            <Col xs={12} sm={6}>
              <Statistic title="All-Time Pending" value={summary.totalPending} precision={2} prefix="₹" valueStyle={{ fontSize: 18, color: summary.totalPending > 0 ? "#f59e0b" : undefined }} />
            </Col>
            <Col xs={12} sm={6}>
              <div style={{ fontSize: 12, color: "var(--color-muted)", marginBottom: 6, fontWeight: 600 }}>Collection by Mode</div>
              <Space wrap size={4}>
                {(summary.byPaymentMode || []).map((m: any) => (
                  <Tag key={m.mode} color="blue">
                    {m.mode}: ₹{Number(m.paidAmount).toFixed(0)}
                  </Tag>
                ))}
              </Space>
            </Col>
          </Row>
        </Card>
      )}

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
            {hasActiveFilters && (
              <Button icon={<ReloadOutlined />} onClick={handleResetAllFilters}>
                Clear All Filters
              </Button>
            )}
            <Button icon={<FileExcelOutlined />} onClick={handleExport} style={{ color: "#10b981", borderColor: "#10b981" }}>
              Export Excel
            </Button>
          </Space>
        }
      >
        <Table
          rowKey="id"
          loading={loading}
          scroll={{ x: "max-content" }}
          columns={columns}
          dataSource={bills}
          onChange={handleTableChange}
          onRow={(record) => ({
            onClick: () => handleOpenPreview(record.id),
            style: { cursor: "pointer" },
          })}
          pagination={{
            current: page,
            pageSize,
            total,
            showSizeChanger: true,
            showTotal: (t, range) => `Showing ${range[0]}–${range[1]} of ${t} records`,
          }}
        />
      </Card>

      <Modal
        title={previewBill ? `Receipt #${previewBill.billNumber}` : ""}
        open={previewBill !== null}
        onCancel={() => setPreviewBill(null)}
        width={760}
        style={{ maxWidth: "95vw" }}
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

      <Modal
        title={editingBill ? `Edit Bill #${editingBill.billNumber}` : ""}
        open={editingBill !== null}
        onCancel={() => !savingEdit && setEditingBill(null)}
        footer={null}
        width={640}
        style={{ maxWidth: "95vw" }}
      >
        <Form form={editForm} layout="vertical" onFinish={handleSaveEdit} disabled={savingEdit}>
          <Row gutter={12}>
            <Col xs={24} sm={8}>
              <FloatFormItem name="date" label="Date" alwaysFloat rules={[{ required: true }]}>
                <DatePicker style={{ width: "100%" }} format="YYYY-MM-DD" />
              </FloatFormItem>
            </Col>
            <Col xs={24} sm={8}>
              <FloatFormItem name="paymentMode" label="Payment Mode" rules={[{ required: true }]}>
                <Select options={PAYMENT_MODES.map((m) => ({ value: m, label: m }))} />
              </FloatFormItem>
            </Col>
            <Col xs={24} sm={8}>
              <FloatFormItem name="paidAmount" label="Paid Amount (₹)" rules={[{ required: true }]}>
                <InputNumber min={0} style={{ width: "100%" }} />
              </FloatFormItem>
            </Col>
          </Row>

          <Divider>{clinic?.catalogHeading || "Investigation Details"}</Divider>
          <Form.List name="items">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...rest }) => (
                  <Row key={key} gutter={8} style={{ marginBottom: 8 }} align="middle">
                    <Col flex="auto">
                      <Form.Item {...rest} name={[name, "lineItem"]} rules={[{ required: true }]} style={{ margin: 0 }}>
                        <Input placeholder="Item" />
                      </Form.Item>
                    </Col>
                    <Col style={{ width: 140 }}>
                      <Form.Item {...rest} name={[name, "amount"]} rules={[{ required: true }]} style={{ margin: 0 }}>
                        <InputNumber min={0} prefix="₹" style={{ width: "100%" }} />
                      </Form.Item>
                    </Col>
                    <Col>
                      {fields.length > 1 && <Button danger icon={<DeleteOutlined />} onClick={() => remove(name)} />}
                    </Col>
                  </Row>
                ))}
                <Button type="dashed" onClick={() => add({ lineItem: "", amount: 0 })} block icon={<PlusOutlined />} style={{ marginBottom: 16 }}>
                  Add Item
                </Button>
              </>
            )}
          </Form.List>

          <Button type="primary" htmlType="submit" block loading={savingEdit}>
            Save Bill Changes
          </Button>
        </Form>
      </Modal>
    </div>
  );
}
