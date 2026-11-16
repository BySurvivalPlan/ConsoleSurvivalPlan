export function reportPrefix(orderType: string): "BUY" | "MNT" | "TEC" {
  if (orderType === "buy") return "BUY";
  if (orderType === "maintenance") return "MNT";
  return "TEC";
}

export function formatReportNumber(
  orderType: string,
  id: string,
  date?: Date | string | null,
): string {
  const prefix = reportPrefix(orderType);
  const parsed = date ? new Date(date) : new Date();
  const year = Number.isNaN(parsed.getTime())
    ? new Date().getFullYear()
    : parsed.getFullYear();
  const shortId = id.replace(/-/g, "").slice(0, 8).toUpperCase();
  return `${prefix}-${year}-${shortId}`;
}
