import { Package, CheckCircle, FileText, Star } from "lucide-react";
import { StatCard } from "@/components/StatCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/lib/i18n";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

type DashboardStats = {
  activeOrders: number;
  completedOrders: number;
  reportsThisWeek: number;
  avgRating: number | null;
  sectionActivity: { nameAr: string; nameEn: string; orders: number }[];
  statusBreakdown: { status: string; count: number }[];
  recentReports: {
    id: string;
    reportNumber: string;
    clientName: string;
    technicianName: string;
    date: string | null;
    status: string;
    orderId: string;
  }[];
};

const COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

function statusLabel(status: string, language: string) {
  const map: Record<string, { ar: string; en: string }> = {
    pending: { ar: "قيد الانتظار", en: "Pending" },
    confirmed: { ar: "مؤكد", en: "Confirmed" },
    on_the_way: { ar: "في الطريق", en: "On the way" },
    in_progress: { ar: "قيد التنفيذ", en: "In progress" },
    completed: { ar: "مكتمل", en: "Completed" },
    cancelled: { ar: "ملغي", en: "Cancelled" },
  };
  const entry = map[status];
  if (!entry) return status;
  return language === "ar" ? entry.ar : entry.en;
}

export default function Dashboard() {
  const { t, language } = useTranslation();

  const { data: stats, isLoading, error } = useQuery<DashboardStats>({
    queryKey: ["/api/admin/dashboard"],
  });

  const sectionData =
    stats?.sectionActivity.map((s) => ({
      name: language === "ar" ? s.nameAr : s.nameEn,
      orders: s.orders,
    })) ?? [];

  const statusData =
    stats?.statusBreakdown.map((s) => ({
      name: statusLabel(s.status, language),
      value: s.count,
    })) ?? [];

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-foreground">{t("dashboard")}</h1>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-[132px] w-full rounded-md" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-[360px] w-full rounded-md" />
          <Skeleton className="h-[360px] w-full rounded-md" />
        </div>
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-foreground">{t("dashboard")}</h1>
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            {language === "ar"
              ? "فشل تحميل إحصائيات لوحة التحكم"
              : "Failed to load dashboard statistics"}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">{t("dashboard")}</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={t("active_orders")}
          value={stats.activeOrders}
          icon={Package}
          testId="stat-active-orders"
        />
        <StatCard
          title={t("completed_orders")}
          value={stats.completedOrders}
          icon={CheckCircle}
          testId="stat-completed-orders"
        />
        <StatCard
          title={t("reports_this_week")}
          value={stats.reportsThisWeek}
          icon={FileText}
          testId="stat-reports-week"
        />
        <StatCard
          title={t("avg_rating")}
          value={stats.avgRating != null ? stats.avgRating.toFixed(1) : "-"}
          icon={Star}
          testId="stat-avg-rating"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("department_activity")}</CardTitle>
          </CardHeader>
          <CardContent>
            {sectionData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-16">
                {language === "ar" ? "لا توجد بيانات" : "No data yet"}
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={sectionData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="name" className="text-xs" />
                  <YAxis className="text-xs" allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "6px",
                    }}
                  />
                  <Bar
                    dataKey="orders"
                    fill="hsl(var(--primary))"
                    radius={[4, 4, 0, 0]}
                    name={language === "ar" ? "الطلبات" : "Orders"}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("order_status")}</CardTitle>
          </CardHeader>
          <CardContent>
            {statusData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-16">
                {language === "ar" ? "لا توجد بيانات" : "No data yet"}
              </p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) =>
                      `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                    }
                    outerRadius={100}
                    dataKey="value"
                  >
                    {statusData.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "6px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("recent_reports")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-100">
                <tr className="border-b border-border bg-gray-100">
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">
                    ID
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">
                    {t("client_name")}
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">
                    {t("technician")}
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">
                    {t("date")}
                  </th>
                  <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">
                    {t("status")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {stats.recentReports.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-sm text-muted-foreground"
                    >
                      {language === "ar"
                        ? "لا توجد تقارير بعد"
                        : "No reports yet"}
                    </td>
                  </tr>
                ) : (
                  stats.recentReports.map((report) => (
                    <tr
                      key={report.id}
                      className="border-b border-border hover-elevate"
                      data-testid={`row-report-${report.id}`}
                    >
                      <td className="py-3 px-4 text-sm font-mono">
                        {report.reportNumber}
                      </td>
                      <td className="py-3 px-4 text-sm">{report.clientName}</td>
                      <td className="py-3 px-4 text-sm">
                        {report.technicianName}
                      </td>
                      <td className="py-3 px-4 text-sm whitespace-nowrap">
                        {report.date
                          ? new Date(report.date).toLocaleDateString(
                              language === "ar" ? "ar-SA" : "en-US",
                            )
                          : "-"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            report.status === "completed"
                              ? "bg-green-100 text-green-800"
                              : "bg-yellow-100 text-yellow-800"
                          }`}
                        >
                          {statusLabel(report.status, language)}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
