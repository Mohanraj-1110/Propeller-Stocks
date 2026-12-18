import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency, formatDateTime, formatNumber } from "./formatters";

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTransactionsToCSV(transactions, filename = "propeller-stock-report.csv") {
  const headers = [
    "Transaction ID",
    "Date & Time",
    "Product Name",
    "SKU",
    "Type",
    "Direction",
    "Quantity",
    "Unit",
    "Previous Stock",
    "Updated Stock",
    "Unit Price",
    "Total Amount",
    "Seller / Supplier",
    "Product Combination",
    "Reason / Notes",
    "Performed By",
  ];

  const rows = transactions.map((tx) => [
    tx.txCode || tx.id,
    formatDateTime(tx.transactionDate || tx.createdAt),
    tx.productName || "",
    tx.productSku || "",
    tx.type || "",
    tx.type === "ADJUSTMENT"
      ? tx.adjustmentDirection || "increase"
      : tx.type === "IN"
      ? "increase"
      : "decrease",
    Number(tx.quantity || 0),
    tx.unit || "",
    Number(tx.previousStock ?? 0),
    Number(tx.updatedStock ?? 0),
    tx.unitPrice ? Number(tx.unitPrice) : "",
    tx.totalAmount ? Number(tx.totalAmount) : "",
    tx.sellerName ? `${tx.sellerName}${tx.sellerCompany ? ` (${tx.sellerCompany})` : ""}` : "",
    tx.relatedCombinationName
      ? `${tx.relatedCombinationName}${tx.unitsAssembled ? ` (x${tx.unitsAssembled})` : ""}`
      : "",
    tx.reason || "",
    tx.performedByName || tx.performedByEmail || "",
  ]);

  const csvContent =
    "\uFEFF" +
    [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportReportToPDF({
  title,
  subtitle,
  summaryCards = [],
  transactions = [],
  companyName = "Propeller Stock & Product Management",
  filename = "propeller-stock-report.pdf",
}) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 68, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(companyName, 36, 28);

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(203, 213, 225);
  doc.text(`${title}  |  ${subtitle}`, 36, 48);

  doc.setFontSize(9);
  doc.text(`Generated: ${formatDateTime(new Date())}`, doc.internal.pageSize.getWidth() - 210, 48);

  let yOffset = 88;

  // Summary metrics row
  if (summaryCards.length > 0) {
    const pageWidth = doc.internal.pageSize.getWidth() - 72;
    const cardWidth = (pageWidth - (summaryCards.length - 1) * 10) / summaryCards.length;

    summaryCards.forEach((card, idx) => {
      const x = 36 + idx * (cardWidth + 10);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(x, yOffset, cardWidth, 48, 4, 4, "FD");

      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.setFont("helvetica", "normal");
      doc.text(String(card.label), x + 10, yOffset + 18);

      doc.setFontSize(13);
      doc.setTextColor(15, 23, 42);
      doc.setFont("helvetica", "bold");
      doc.text(String(card.value), x + 10, yOffset + 37);
    });

    yOffset += 66;
  }

  // Transactions Table
  const tableRows = transactions.map((tx) => [
    tx.txCode || tx.id.slice(0, 8),
    formatDateTime(tx.transactionDate || tx.createdAt),
    `${tx.productName || ""}\n(${tx.productSku || "—"})`,
    tx.type === "ADJUSTMENT"
      ? `ADJ (${tx.adjustmentDirection === "decrease" ? "-" : "+"})`
      : tx.type,
    `${formatNumber(tx.quantity)} ${tx.unit || ""}`,
    `${formatNumber(tx.previousStock)} -> ${formatNumber(tx.updatedStock)}`,
    tx.totalAmount ? formatCurrency(tx.totalAmount) : "—",
    tx.sellerName || (tx.relatedCombinationName ? `${tx.relatedCombinationName}${tx.unitsAssembled ? ` (x${tx.unitsAssembled})` : ""}` : "—"),
    tx.reason || "—",
  ]);

  autoTable(doc, {
    startY: yOffset,
    margin: { left: 36, right: 36 },
    head: [
      [
        "Tx ID",
        "Date & Time",
        "Product (SKU)",
        "Type",
        "Qty",
        "Stock Change",
        "Amount",
        "Seller / Combination",
        "Reason / Notes",
      ],
    ],
    body: tableRows.length > 0 ? tableRows : [["—", "No transactions match the selected filters.", "", "", "", "", "", "", ""]],
    styles: {
      fontSize: 8,
      cellPadding: 5,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  doc.save(filename);
}
