import ReactDOM from "react-dom/client";
import type { ClinicSummary } from "../context/AuthContext";
import PrintReceipt, { type PrintableBill } from "../components/PrintReceipt";

export function printBillDirectly(bill: PrintableBill, clinic: ClinicSummary): void {
  const existing = document.getElementById("opdhub-print-frame");
  if (existing) existing.remove();

  const iframe = document.createElement("iframe");
  iframe.id = "opdhub-print-frame";
  iframe.style.position = "fixed";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "none";
  iframe.style.visibility = "hidden";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) return;

  doc.documentElement.innerHTML = `
    <head>
      <meta charset="utf-8" />
      <title>Bill_${bill.billNumber}</title>
      <style>
        @page { size: A5 portrait; margin: 0; }
        body { margin: 0; padding: 8mm 6mm; font-family: Arial, sans-serif; color: #000; background: #fff; }
      </style>
    </head>
    <body><div id="print-mount"></div></body>
  `;

  const mount = doc.getElementById("print-mount");
  if (!mount) return;
  const root = ReactDOM.createRoot(mount);
  root.render(<PrintReceipt bill={bill} clinic={clinic} isForPrint />);

  const triggerPrint = () => {
    const prevTitle = document.title;
    document.title = `Bill_${bill.billNumber}`;
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      document.title = prevTitle;
      root.unmount();
      iframe.remove();
    }, 1500);
  };

  setTimeout(() => {
    const imgs = Array.from(doc.querySelectorAll("img"));
    if (imgs.length === 0) {
      triggerPrint();
      return;
    }
    let printed = false;
    const safePrint = () => {
      if (printed) return;
      printed = true;
      triggerPrint();
    };
    Promise.all(
      imgs.map(
        (img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((res) => {
                img.onload = () => res();
                img.onerror = () => res();
              })
      )
    ).then(safePrint);
    setTimeout(safePrint, 1500);
  }, 150);
}
