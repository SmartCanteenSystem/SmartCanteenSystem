export const rupees = (n) =>
  "INR " +
  Number(n).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
export const stamp = (value) =>
  new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }) + " IST";
export function totals(receipt) {
  return [
    ...(receipt.summary?.coupon === "CAMPUS10" ? [["CAMPUS10", -10]] : []),
    ...(receipt.summary?.reviewPenalty>0 ? [["Review penalty",receipt.summary.reviewPenalty]] : []),
    ["Paid", receipt.paid],
    ["Refunded", receipt.refunded],
    ["Net paid", receipt.net],
  ];
}
export function receiptLines(receipt) {
  return receipt.lines.map((line) => ({
    ...line,
    total: (Math.round(line.unitPrice * 100) * line.quantity) / 100,
  }));
}

// Render using local system fonts so a dish name in Devanagari is preserved.
export async function downloadReceipt(receipt) {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const { summary } = receipt;
  pdf.setTitle("Smart Canteen receipt " + summary.id);
  const canvas = document.createElement("canvas");
  canvas.width = 1190;
  canvas.height = 1684;
  const ctx = canvas.getContext("2d");
  let y = 0;
  function row(left, right = "", size = 12, bold = false) {
    ctx.font = (bold ? "bold " : "") + size + "px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(left, 38, y);
    ctx.textAlign = "right";
    ctx.fillText(right, 557, y);
    y += size + 10;
  }
  function page() {
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 595, 842);
    ctx.fillStyle = "#202027";
    y = 60;
    row("Smart Canteen", "Receipt", 19, true);
    row("MET Nashik", stamp(receipt.paidAt));
    row(summary.id, "Page " + (pdf.getPageCount() + 1), 11);
    row(summary.method + " · " + summary.paymentStatus, summary.status, 11);
    y += 18;
    row("Item", "Amount", 11, true);
  }
  async function close() {
    const png = await pdf.embedPng(canvas.toDataURL("image/png"));
    pdf
      .addPage([595, 842])
      .drawImage(png, { x: 0, y: 0, width: 595, height: 842 });
  }
  page();
  for (const line of receiptLines(receipt)) {
    ctx.font = "bold 12px sans-serif";
    const lines = [""];
    for (const char of line.name) {
      if (ctx.measureText(lines.at(-1) + char).width > 387) lines.push("");
      lines[lines.length - 1] += char;
    }
    if (y + lines.length * 22 + 32 > 790) {
      await close();
      page();
    }
    lines.forEach((text, i) =>
      row(text, i ? "" : rupees(line.total), 12, true),
    );
    row(line.quantity + " × " + rupees(line.unitPrice), "", 11);
    y += 8;
  }
  if (y + 140 > 790) {
    await close();
    page();
  }
  y += 12;
  for (const [label, amount] of totals(receipt))
    row(label, rupees(amount), 14, true);
  if (summary.refundStatus) row("Refund status", summary.refundStatus);
  await close();
  const href = URL.createObjectURL(
    new Blob([await pdf.save()], { type: "application/pdf" }),
  );
  const link = document.createElement("a");
  link.href = href;
  link.download = "Smart-Canteen-" + summary.id + ".pdf";
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 60000);
}
