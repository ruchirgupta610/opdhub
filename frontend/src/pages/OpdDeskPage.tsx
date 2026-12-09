import { useEffect, useState } from "react";
import {
  Card, Table, Button, Tag, Space, Modal, Form, Input, InputNumber, Select,
  AutoComplete, Row, Col, Statistic, message, Drawer, Divider, Typography, Alert, Popconfirm, Collapse, Grid
} from "antd";
import {
  PlusOutlined, LoginOutlined, DollarOutlined, PrinterOutlined,
  MedicineBoxOutlined, DeleteOutlined, CheckCircleOutlined
} from "@ant-design/icons";
import dayjs from "dayjs";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { printBillDirectly } from "../utils/printBill";
import FloatFormItem from "../components/FloatFormItem";
import { getNumberColumnFilter, getTextColumnFilter } from "../utils/tableFilters";

const { TextArea } = Input;
const { Text } = Typography;
const { useBreakpoint } = Grid;

export default function OpdDeskPage() {
  const { user, clinic } = useAuth();
  const screens = useBreakpoint();
  const [queue, setQueue] = useState<any[]>([]);
  const [investigations, setInvestigations] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [regOpen, setRegOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [consultVisit, setConsultVisit] = useState<any | null>(null);
  const [patientHistory, setPatientHistory] = useState<any | null>(null);
  const [payVisit, setPayVisit] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [regForm] = Form.useForm();
  const [consultForm] = Form.useForm();
  const [payForm] = Form.useForm();
  const watchedItems = Form.useWatch("items", consultForm) as { lineItem?: string; amount?: number }[] | undefined;

  const loadQueue = async () => {
    try {
      const today = dayjs().format("YYYY-MM-DD");
      const data = await apiFetch<any[]>(`/api/opd/today?date=${today}`);
      setQueue(data);
    } catch {
      // silent on poll
    }
  };

  useEffect(() => {
    loadQueue();
    apiFetch<any[]>("/api/clinic/investigations").then(setInvestigations).catch(() => {});
    const timer = setInterval(loadQueue, 4000);
    return () => clearInterval(timer);
  }, []);

  const searchPatients = async (q: string) => {
    try {
      const res = await apiFetch<any[]>(`/api/opd/patients?search=${encodeURIComponent(q)}`);
      setPatients(res);
    } catch (err: any) {
      message.error(err.message || "Failed to search patients.");
    }
  };

  const handleOpenRegister = () => {
    setSelectedPatient(null);
    regForm.resetFields();
    searchPatients("");
    setRegOpen(true);
  };

  const handleRegisterVisit = async (values: any) => {
    setSubmitting(true);
    try {
      await apiFetch("/api/opd/register-visit", {
        method: "POST",
        body: JSON.stringify({
          patientId: selectedPatient?.id ?? null,
          patientName: selectedPatient ? undefined : values.patientName,
          patientPhone: selectedPatient ? undefined : values.patientPhone,
          patientAge: selectedPatient ? undefined : values.patientAge,
          patientGender: selectedPatient ? undefined : values.patientGender,
          caseId: values.caseId || null,
          newCaseTitle: values.newCaseTitle,
          complaints: values.complaints,
        }),
      });
      message.success("Patient registered to today's OPD queue!");
      setRegOpen(false);
      loadQueue();
    } catch (err: any) {
      message.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendInside = async (visitId: number) => {
    try {
      await apiFetch(`/api/opd/visits/${visitId}/send-inside`, { method: "POST" });
      message.success("Patient marked Inside Cabin");
      loadQueue();
    } catch (err: any) {
      message.error(err.message);
    }
  };

  const openConsultDrawer = (visit: any) => {
    setConsultVisit(visit);
    setPatientHistory(null);
    apiFetch<any>(`/api/opd/patients/${visit.patient.id}/history`)
      .then(setPatientHistory)
      .catch(() => {});
    consultForm.setFieldsValue({
      complaints: visit.complaints || "",
      diagnosis: visit.diagnosis || "",
      prescriptionText: visit.prescriptionText || "",
      items: visit.bill?.items?.length
        ? visit.bill.items.map((i: any) => ({ lineItem: i.lineItem, amount: i.amount }))
        : [{ lineItem: "OPD CONSULTATION", amount: 300 }],
    });
  };

  const handleCancelVisit = async (visitId: number) => {
    try {
      await apiFetch(`/api/opd/visits/${visitId}`, { method: "DELETE" });
      message.success("Waiting token cancelled.");
      loadQueue();
    } catch (err: any) {
      message.error(err.message || "Unable to cancel visit.");
    }
  };

  const handleCompleteConsult = async (values: any) => {
    if (!consultVisit) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/opd/visits/${consultVisit.id}/complete-consult`, {
        method: "POST",
        body: JSON.stringify(values),
      });
      message.success("Sent to Reception for payment collection!");
      setConsultVisit(null);
      loadQueue();
    } catch (err: any) {
      message.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const openPayModal = (visit: any) => {
    setPayVisit(visit);
    payForm.setFieldsValue({
      paidAmount: visit.bill?.totalAmount ?? 0,
      paymentMode: "Cash",
      notes: "",
    });
  };

  const handleCollectPayment = async (values: any) => {
    if (!payVisit) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<any>(`/api/opd/visits/${payVisit.id}/collect-payment`, {
        method: "POST",
        body: JSON.stringify(values),
      });
      message.success("Payment recorded & visit completed!");
      if (clinic) {
        const fullBill = await apiFetch<any>(`/api/bills/${res.billId}`);
        printBillDirectly(fullBill, clinic);
      }
      setPayVisit(null);
      loadQueue();
    } catch (err: any) {
      message.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const waitingCount = queue.filter((q) => q.queueStatus === "waiting").length;
  const insideCabinList = queue.filter((q) => q.queueStatus === "inside_cabin");
  const insideCount = insideCabinList.length;
  const collectCount = queue.filter((q) => q.queueStatus === "collect_payment").length;
  const doneCount = queue.filter((q) => q.queueStatus === "completed").length;
  const consultTotal = (watchedItems || []).reduce((sum, i) => sum + (Number(i?.amount) || 0), 0);

  const statusTag = (s: string) => {
    const map: Record<string, { color: string; label: string }> = {
      waiting: { color: "default", label: "WAITING" },
      inside_cabin: { color: "processing", label: "INSIDE CABIN" },
      collect_payment: { color: "warning", label: "COLLECT PAYMENT" },
      completed: { color: "success", label: "COMPLETED" },
    };
    const cfg = map[s] || { color: "default", label: s };
    return <Tag color={cfg.color}>{cfg.label}</Tag>;
  };

  return (
    <div style={{ maxWidth: 1250, margin: "24px auto" }}>
      {clinic?.isExpired && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message="Your trial or subscription has expired. Visit the Subscription tab to renew and resume OPD operations."
        />
      )}
      {user?.role === "doctor" && insideCabinList.length > 0 && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={
            <span>
              <strong>Active in Cabin:</strong> Token #{insideCabinList[0].tokenNumber} — {insideCabinList[0].patient.name} ({insideCabinList[0].caseTitle})
            </span>
          }
          action={
            <Button type="primary" size="small" icon={<MedicineBoxOutlined />} onClick={() => openConsultDrawer(insideCabinList[0])}>
              Consult Now
            </Button>
          }
        />
      )}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Card style={{ borderTop: "3px solid #64748b" }}>
            <Statistic title="Waiting in Foyer" value={waitingCount} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card style={{ borderTop: "3px solid #3b82f6" }}>
            <Statistic title="Inside Cabin" value={insideCount} valueStyle={{ color: "#3b82f6" }} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card style={{ borderTop: "3px solid #f59e0b" }}>
            <Statistic title="Collect Payment" value={collectCount} valueStyle={{ color: "#f59e0b" }} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card style={{ borderTop: "3px solid #10b981" }}>
            <Statistic title="Completed Today" value={doneCount} valueStyle={{ color: "#10b981" }} />
          </Card>
        </Col>
      </Row>

      <Card
        title={`Today's OPD Queue (${user?.role === "doctor" ? "Doctor Cabin View" : "Reception Foyer View"})`}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenRegister}>
            Register Patient / Visit
          </Button>
        }
      >
        <Table
          rowKey="id"
          scroll={{ x: "max-content" }}
          dataSource={queue}
          pagination={false}
          columns={[
            {
              title: "Token",
              dataIndex: "tokenNumber",
              width: 100,
              sorter: (a, b) => a.tokenNumber - b.tokenNumber,
              ...getNumberColumnFilter("Token #", (r: any) => r.tokenNumber),
              render: (t) => <strong>#{t}</strong>,
            },
            {
              title: "Patient",
              sorter: (a, b) => a.patient.name.localeCompare(b.patient.name),
              ...getTextColumnFilter("Search patient or phone...", (r: any) =>
                `${r.patient.name} ${r.patient.phone || ""} ${r.caseNumber} ${r.caseTitle}`
              ),
              render: (_, r) => (
                <div>
                  <strong>{r.patient.name}</strong> {r.patient.age ? `(${r.patient.age}y)` : ""}
                  <div style={{ fontSize: 12, color: "#888" }}>
                    {r.patient.phone || "No phone"} • Case: {r.caseNumber} ({r.caseTitle})
                  </div>
                  {r.patient.dueAmount > 0 && (
                    <Tag color="red" style={{ marginTop: 4 }}>
                      Account Due: ₹{r.patient.dueAmount.toFixed(2)}
                    </Tag>
                  )}
                </div>
              ),
            },
            {
              title: "Status",
              dataIndex: "queueStatus",
              width: 160,
              filters: [
                { text: "Waiting", value: "waiting" },
                { text: "Inside Cabin", value: "inside_cabin" },
                { text: "Collect Payment", value: "collect_payment" },
                { text: "Completed", value: "completed" },
              ],
              onFilter: (value, record) => record.queueStatus === value,
              render: statusTag,
            },
            {
              title: "Bill",
              width: 160,
              sorter: (a, b) => (a.bill?.totalAmount ?? 0) - (b.bill?.totalAmount ?? 0),
              filters: [
                { text: "Billed", value: "billed" },
                { text: "Pending Consult", value: "pending" },
              ],
              onFilter: (value, record) => (value === "billed" ? Boolean(record.bill) : !record.bill),
              render: (_, r) =>
                r.bill ? (
                  <div>
                    <strong>₹{r.bill.totalAmount.toFixed(2)}</strong>
                    <div style={{ fontSize: 12, color: "#888" }}>
                      Paid: ₹{r.bill.paidAmount.toFixed(2)} ({r.bill.paymentStatus})
                    </div>
                  </div>
                ) : (
                  <Text type="secondary">Pending consult</Text>
                ),
            },
            {
              title: "Actions",
              width: 240,
              render: (_, r) => (
                <Space wrap>
                  {r.queueStatus === "waiting" && (
                    <>
                      <Button type="primary" size="small" icon={<LoginOutlined />} onClick={() => handleSendInside(r.id)}>
                        Send Inside
                      </Button>
                      <Popconfirm title="Cancel this waiting token?" onConfirm={() => handleCancelVisit(r.id)} okText="Yes" cancelText="No">
                        <Button size="small" danger icon={<DeleteOutlined />} />
                      </Popconfirm>
                    </>
                  )}
                  {user?.role === "doctor" && (r.queueStatus === "inside_cabin" || r.queueStatus === "waiting") && (
                    <Button type="primary" size="small" icon={<MedicineBoxOutlined />} onClick={() => openConsultDrawer(r)}>
                      Consult &amp; Bill
                    </Button>
                  )}
                  {r.queueStatus === "collect_payment" && (
                    <Button type="primary" style={{ background: "#fa8c16" }} size="small" icon={<DollarOutlined />} onClick={() => openPayModal(r)}>
                      Collect Payment
                    </Button>
                  )}
                  {r.bill && clinic && (
                    <Button
                      size="small"
                      icon={<PrinterOutlined />}
                      onClick={async () => {
                        try {
                          const full = await apiFetch<any>(`/api/bills/${r.bill.id}`);
                          printBillDirectly(full, clinic);
                        } catch (err: any) {
                          message.error(err.message || "Failed to load receipt for printing.");
                        }
                      }}
                    >
                      Print
                    </Button>
                  )}
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {/* Register Visit Modal */}
      <Modal title="Register OPD Visit" open={regOpen} onCancel={() => !submitting && setRegOpen(false)} footer={null} width={screens.md ? 600 : "95vw"}>
        <Form form={regForm} layout="vertical" onFinish={handleRegisterVisit} disabled={submitting}>
          <Form.Item label="Existing Patient (leave empty for new patient)">
            <Select
              allowClear
              showSearch
              placeholder="Search patient by name or phone..."
              filterOption={false}
              onSearch={searchPatients}
              onChange={(val) => {
                const found = patients.find((p) => p.id === val) || null;
                setSelectedPatient(found);
                regForm.setFieldsValue({ caseId: undefined });
              }}
              options={patients.map((p) => ({
                value: p.id,
                label: `${p.name} ${p.phone ? `(${p.phone})` : ""} ${p.dueAmount > 0 ? `— Due ₹${p.dueAmount}` : ""}`,
              }))}
            />
          </Form.Item>

          {!selectedPatient ? (
            <Row gutter={12}>
              <Col span={12}>
                <FloatFormItem name="patientName" label="New Patient Name" rules={[{ required: true }]}>
                  <Input placeholder="Full Name" />
                </FloatFormItem>
              </Col>
              <Col span={12}>
                <FloatFormItem name="patientPhone" label="Phone">
                  <Input placeholder="Mobile" />
                </FloatFormItem>
              </Col>
              <Col span={12}>
                <FloatFormItem name="patientAge" label="Age">
                  <InputNumber min={0} max={120} style={{ width: "100%" }} />
                </FloatFormItem>
              </Col>
              <Col span={12}>
                <FloatFormItem name="patientGender" label="Gender">
                  <Select options={[{ value: "Male", label: "Male" }, { value: "Female", label: "Female" }, { value: "Other", label: "Other" }]} />
                </FloatFormItem>
              </Col>
            </Row>
          ) : (
            <FloatFormItem name="caseId" label="Existing Open Case (optional)">
              <Select
                allowClear
                placeholder="Create a New Case"
                options={selectedPatient.openCases.map((c: any) => ({
                  value: c.id,
                  label: `${c.caseNumber} — ${c.title}`,
                }))}
              />
            </FloatFormItem>
          )}

          <FloatFormItem name="newCaseTitle" label="New Case Title (if starting a new case)">
            <Input placeholder="e.g. Fever & Cough / USG Abdomen" />
          </FloatFormItem>
          <FloatFormItem name="complaints" label="Initial Complaints" isTextarea>
            <TextArea rows={2} placeholder="Optional notes from foyer..." />
          </FloatFormItem>
          <Button type="primary" htmlType="submit" block loading={submitting}>
            Assign Token &amp; Add to Queue
          </Button>
        </Form>
      </Modal>

      {/* Doctor Consult & Bill Drawer */}
      <Drawer
        title={consultVisit ? `Cabin Consultation — Token #${consultVisit.tokenNumber}: ${consultVisit.patient.name}` : ""}
        open={consultVisit !== null}
        onClose={() => !submitting && setConsultVisit(null)}
        width={screens.md ? 680 : "100%"}
      >
        {consultVisit && (
          <Form form={consultForm} layout="vertical" onFinish={handleCompleteConsult} disabled={submitting}>
            {consultVisit.patient.dueAmount > 0 && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 12 }}
                message={`Patient has previous account due of ₹${consultVisit.patient.dueAmount.toFixed(2)}`}
              />
            )}
            {patientHistory?.cases?.length > 0 && (
              <Collapse
                size="small"
                style={{ marginBottom: 14 }}
                items={[
                  {
                    key: "hist",
                    label: `Previous Cases & Visits (${patientHistory.cases.length})`,
                    children: (
                      <div style={{ maxHeight: 180, overflowY: "auto", fontSize: 12.5 }}>
                        {patientHistory.cases.map((c: any) => (
                          <div key={c.id} style={{ marginBottom: 8 }}>
                            <strong>{c.caseNumber} — {c.title}</strong>
                            {c.visits.map((v: any) => (
                              <div key={v.id} style={{ paddingLeft: 8, color: "var(--color-muted)" }}>
                                {v.visitDate} (Token #{v.tokenNumber}): {v.diagnosis || "No diagnosis"} {v.prescriptionText ? `• Rx: ${v.prescriptionText}` : ""}
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    ),
                  },
                ]}
              />
            )}
            <FloatFormItem name="complaints" label="Complaints" isTextarea>
              <TextArea rows={2} />
            </FloatFormItem>
            <FloatFormItem name="diagnosis" label="Diagnosis" isTextarea>
              <TextArea rows={2} />
            </FloatFormItem>
            <FloatFormItem name="prescriptionText" label="Prescription / Advice" isTextarea>
              <TextArea rows={3} placeholder="Tab. Paracetamol 500mg BD x 3 days..." />
            </FloatFormItem>

            <Divider>{clinic?.catalogHeading || "Investigation Details"}</Divider>
            <Form.List name="items">
              {(fields, { add, remove }) => (
                <>
                  {fields.map(({ key, name, ...rest }) => (
                    <Row key={key} gutter={8} style={{ marginBottom: 8 }} align="middle">
                      <Col flex="auto">
                        <Form.Item {...rest} name={[name, "lineItem"]} rules={[{ required: true }]} style={{ margin: 0 }}>
                          <AutoComplete
                            placeholder="Investigation or fee"
                            options={investigations.map((i) => ({ value: i.name, label: `${i.name} (₹${i.defaultAmount})` }))}
                            onSelect={(val) => {
                              const found = investigations.find((i) => i.name === val);
                              if (found) {
                                const curr = consultForm.getFieldValue("items");
                                curr[name].amount = found.defaultAmount;
                                consultForm.setFieldsValue({ items: [...curr] });
                              }
                            }}
                          />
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
                  <Button type="dashed" onClick={() => add({ lineItem: "", amount: 0 })} block icon={<PlusOutlined />} style={{ marginBottom: 12 }}>
                    Add Item
                  </Button>
                  <div style={{ textAlign: "right", fontSize: 15, fontWeight: 700, marginBottom: 16 }}>
                    Bill Total: ₹ {consultTotal.toFixed(2)}
                  </div>
                </>
              )}
            </Form.List>

            <Button type="primary" htmlType="submit" size="large" block icon={<CheckCircleOutlined />} loading={submitting}>
              Save Prescription &amp; Send to Reception for Payment
            </Button>
          </Form>
        )}
      </Drawer>

      {/* Reception Collect Payment Modal */}
      <Modal
        title={payVisit ? `Collect Payment — Token #${payVisit.tokenNumber} (${payVisit.patient.name})` : ""}
        open={payVisit !== null}
        onCancel={() => !submitting && setPayVisit(null)}
        footer={null}
      >
        {payVisit && (
          <Form form={payForm} layout="vertical" onFinish={handleCollectPayment} disabled={submitting}>
            <Alert
              type="info"
              style={{ marginBottom: 16 }}
              message={`Bill Total: ₹${payVisit.bill?.totalAmount.toFixed(2) ?? "0.00"} (Enter 0 or partial amount to keep balance in Patient Account)`}
            />
            <FloatFormItem name="paidAmount" label="Amount Collected Now (₹)" rules={[{ required: true }]}>
              <InputNumber min={0} style={{ width: "100%" }} />
            </FloatFormItem>
            <FloatFormItem name="paymentMode" label="Payment Mode" rules={[{ required: true }]}>
              <Select
                options={["Cash", "UPI", "NEFT", "Card", "Other"].map((m) => ({ value: m, label: m }))}
              />
            </FloatFormItem>
            <FloatFormItem name="notes" label="Notes">
              <Input placeholder="Optional payment note" />
            </FloatFormItem>
            <Button type="primary" htmlType="submit" size="large" block icon={<PrinterOutlined />} loading={submitting}>
              Confirm Payment &amp; Print Receipt
            </Button>
          </Form>
        )}
      </Modal>
    </div>
  );
}
