import { formatRef } from "@/lib/bookings/status";
import { ownerOrError } from "@/lib/business/api-auth";
import { addMoney } from "@/lib/costs";
import { failure } from "@/lib/http";
import { loadIncomeRows, loadProfit, loadReport, readPeriod } from "@/lib/reports";

type Cell = string | number | null;

// One cell. Text that starts like a formula gets a ' so Excel doesn't run it.
function cell(v: Cell): string {
  if (typeof v === "number") return String(v);
  let text = v ?? "";
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function csv(name: string, rows: Cell[][]): Response {
  // \uFEFF tells Excel the file is UTF-8 (for names with ñ)
  return new Response("\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}

const KIND: Record<string, string> = { down_payment: "Down payment", balance: "Balance" };
const METHOD: Record<string, string> = { gcash: "GCash", maya: "Maya", bank: "Bank", cash: "Cash", other: "Other" };
// "2026-12-29" in Philippine time
const day = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));

// GET /api/business/reports?file=income&year=2026&month=12
// GET /api/business/reports?file=profit&year=2026&month=12
// GET /api/business/reports?file=unpaid
export async function GET(request: Request) {
  const auth = await ownerOrError();
  if (!auth.ok) return auth.response;
  const q = new URL(request.url).searchParams;
  const period = readPeriod(q.get("year"), q.get("month"));
  // for the file name: "2026" or "2026-12"
  const when = `${period.year}${period.month ? `-${String(period.month).padStart(2, "0")}` : ""}`;

  if (q.get("file") === "income") {
    const rows = await loadIncomeRows(auth.user.establishmentId, period);
    if (!rows) return failure(500, "server_error", "The file could not be made. Please try again.");
    return csv(`income-${when}`, [
      ["Date confirmed", "Booking", "Job", "Customer", "Payment", "Paid with", "Reference", "Amount"],
      ...rows.map((r) => [day(r.paidAt), formatRef(r.refNo), r.name, r.customer, KIND[r.kind] ?? r.kind, METHOD[r.method] ?? r.method, r.reference, r.amount]),
    ]);
  }
  if (q.get("file") === "profit") {
    const rows = await loadProfit(period);
    if (!rows) return failure(500, "server_error", "The file could not be made. Please try again.");
    return csv(`profit-${when}`, [
      ["Work finished", "Booking", "Job", "Customer", "Fully paid", "Bill", "Supplies or materials", "Worker pay", "Transport", "Others", "Total costs", "Profit"],
      ...rows.map((r) => [
        r.finishedOn,
        formatRef(r.refNo),
        r.name,
        r.customer,
        r.paid ? "Yes" : "No",
        r.bill,
        ...(r.parts && r.costs !== null ? [r.parts.supplies, r.parts.workerPay, r.parts.transport, r.parts.others, r.costs, addMoney([r.bill, -r.costs])] : ["", "", "", "", "No costs entered", ""]),
      ]),
    ]);
  }
  if (q.get("file") === "unpaid") {
    const report = await loadReport(period);
    if (!report) return failure(500, "server_error", "The file could not be made. Please try again.");
    return csv("unpaid-balances", [
      ["Booking", "Job", "Customer", "Work finished", "Days waiting", "Balance"],
      ...report.unpaid.map((u) => [formatRef(u.refNo), u.name, u.customer, u.finishedOn, u.days, u.balance]),
    ]);
  }
  return failure(400, "bad_file", "Unknown file.");
}