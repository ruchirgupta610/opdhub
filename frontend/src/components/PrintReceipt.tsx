import dayjs from "dayjs";
import type { ClinicSummary } from "../context/AuthContext";
import { numberToWordsIndian } from "../utils/numberToWords";

export interface PrintableBill {
  id: number;
  billNumber: number;
  date: string;
  patientName: string;
  patientPhone?: string;
  paymentMode: string;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: string;
  diagnosis?: string | null;
  prescriptionText?: string | null;
  items: { id: number; lineItem: string; amount: number }[];
}

export default function PrintReceipt({
  bill,
  clinic,
  isForPrint = false,
}: {
  bill: PrintableBill;
  clinic: ClinicSummary;
  isForPrint?: boolean;
}) {
  const formattedDate = dayjs(bill.date).format("DD-MMM-YYYY");
  const amountInWords = numberToWordsIndian(bill.paidAmount);
  const balanceDue = Math.max(0, bill.totalAmount - bill.paidAmount);
  const headerBg = isForPrint ? "#ffffff" : "#001529";
  const headerFg = isForPrint ? "#000000" : "#ffffff";
  const border = "1px solid #d9d9d9";

  return (
    <div style={{ width: "100%", fontFamily: "Arial, sans-serif", color: "#000", background: "#fff" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 8 }}>
        <tbody>
          <tr>
            <td style={{ width: "60%", verticalAlign: "top" }}>
              {clinic.logoDataUrl ? (
                <img
                  src={clinic.logoDataUrl}
                  alt={clinic.name}
                  style={{ maxWidth: 220, maxHeight: 68, objectFit: "contain", display: "block", marginBottom: 4 }}
                />
              ) : (
                <div style={{ fontSize: 20, fontWeight: 700 }}>{clinic.name}</div>
              )}
              {clinic.branchName && <div style={{ fontSize: 12 }}>{clinic.branchName}</div>}
              {clinic.addressLines && (
                <div style={{ fontSize: 11, whiteSpace: "pre-line", marginTop: 2 }}>{clinic.addressLines}</div>
              )}
            </td>
            <td style={{ width: "40%", textAlign: "right", verticalAlign: "top", fontSize: 11.5 }}>
              {clinic.doctorDisplayName && (
                <>
                  <strong>{clinic.doctorDisplayName}</strong>
                  <br />
                </>
              )}
              {clinic.contactNumbers && (
                <>
                  {clinic.contactNumbers}
                  <br />
                </>
              )}
              {clinic.doctorQualifications && (
                <>
                  {clinic.doctorQualifications}
                  <br />
                </>
              )}
              {clinic.doctorDesignation}
            </td>
          </tr>
        </tbody>
      </table>

      <div style={{ textAlign: "center", fontWeight: 700, fontSize: 15, margin: "6px 0" }}>
        OPD PAYMENT RECEIPT
      </div>

      <table style={{ width: "100%", fontSize: 12, marginBottom: 8 }}>
        <tbody>
          <tr>
            <td>
              <strong>Patient:</strong> {bill.patientName} {bill.patientPhone ? `(${bill.patientPhone})` : ""}
            </td>
            <td style={{ textAlign: "right" }}>
              <strong>Receipt #:</strong> {bill.billNumber} | <strong>Date:</strong> {formattedDate}
            </td>
          </tr>
        </tbody>
      </table>

      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12, border, marginBottom: 8 }}>
        <thead>
          <tr style={{ backgroundColor: headerBg, color: headerFg }}>
            <th style={{ width: "8%", padding: "6px 8px", border, textAlign: "center" }}>NO</th>
            <th style={{ padding: "6px 8px", border, textAlign: "left" }}>
              {(clinic.catalogHeading || "Investigation Details").toUpperCase()}
            </th>
            <th style={{ width: "22%", padding: "6px 8px", border, textAlign: "right" }}>AMOUNT</th>
          </tr>
        </thead>
        <tbody>
          {bill.items.length === 0 ? (
            <tr>
              <td style={{ padding: "5px 8px", border, textAlign: "center" }}>1</td>
              <td style={{ padding: "5px 8px", border }}>Free Consultation / No Charges</td>
              <td style={{ padding: "5px 8px", border, textAlign: "right" }}>₹0.00</td>
            </tr>
          ) : (
            bill.items.map((item, idx) => (
              <tr key={item.id}>
                <td style={{ padding: "5px 8px", border, textAlign: "center" }}>{idx + 1}</td>
                <td style={{ padding: "5px 8px", border }}>{item.lineItem}</td>
                <td style={{ padding: "5px 8px", border, textAlign: "right" }}>₹{item.amount.toFixed(2)}</td>
              </tr>
            ))
          )}
          <tr>
            <td colSpan={2} style={{ padding: "6px 8px", border, textAlign: "right", fontWeight: 700 }}>
              Total
            </td>
            <td style={{ padding: "6px 8px", border, textAlign: "right", fontWeight: 700 }}>
              ₹{bill.totalAmount.toFixed(2)}
            </td>
          </tr>
          <tr>
            <td colSpan={2} style={{ padding: "5px 8px", border, textAlign: "right" }}>
              Paid ({bill.paymentMode})
            </td>
            <td style={{ padding: "5px 8px", border, textAlign: "right" }}>
              ₹{bill.paidAmount.toFixed(2)}
            </td>
          </tr>
          {bill.paidAmount < bill.totalAmount && (
            <tr>
              <td colSpan={2} style={{ padding: "5px 8px", border, textAlign: "right", fontWeight: 700 }}>
                Balance Due
              </td>
              <td style={{ padding: "5px 8px", border, textAlign: "right", fontWeight: 700 }}>
                ₹{balanceDue.toFixed(2)}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, marginBottom: 12 }}>
        <span>
          <strong>Status:</strong> {bill.paymentStatus.toUpperCase()}
        </span>
        <span style={{ fontStyle: "italic" }}>AMOUNT RECEIVED: RUPEES {amountInWords} ONLY</span>
      </div>

      {bill.prescriptionText && (
        <div style={{ border: "1px dashed #999", padding: 8, fontSize: 11.5, marginBottom: 12 }}>
          <strong>Prescription / Notes:</strong>
          <div style={{ whiteSpace: "pre-wrap", marginTop: 4 }}>{bill.prescriptionText}</div>
        </div>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 20 }}>
        <div>
          {bill.paymentStatus?.toLowerCase() === "paid" && (
            <div
              style={{
                display: "inline-block",
                border: "2.5px solid #15803d",
                color: "#15803d",
                padding: "3px 14px",
                fontSize: 15,
                fontWeight: 800,
                letterSpacing: "0.14em",
                borderRadius: 4,
                transform: "rotate(-6deg)",
                textTransform: "uppercase",
              }}
            >
              PAID
            </div>
          )}
        </div>
        <div style={{ textAlign: "right", fontSize: 11, fontWeight: 700 }}>
          FOR {clinic.name.toUpperCase()}
        </div>
      </div>
    </div>
  );
}
