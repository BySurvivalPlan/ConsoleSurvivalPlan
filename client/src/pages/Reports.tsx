import { useState } from "react";
import { Eye, Share2, Download, FileText, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation, useLanguage } from "@/lib/i18n";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { PageToolbar, toolbarInputClassName, toolbarSelectClassName } from "@/components/PageToolbar";

interface SubmittedReport {
  orderId: string;
  orderType: string;
  status: string;
  fullAddress: string;
  city: string;
  buildingNumber: string;
  reportNumber: string;
  completedAt: string | null;
  customer: { name: string | null; phone: string } | null;
  technician: { name: string } | null;
  service: { nameAr: string | null; nameEn: string | null } | null;
}

interface CustomerType {
  id: string;
  name: string | null;
  phone: string;
}

export default function Reports() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareOrderId, setShareOrderId] = useState<string | null>(null);
  const [sharePhones, setSharePhones] = useState<string[]>([]);
  const [newPhoneInput, setNewPhoneInput] = useState("");

  const { data: reports, isLoading, error } = useQuery<SubmittedReport[]>({
    queryKey: ["/api/admin/reports"],
  });

  const { data: customers } = useQuery<CustomerType[]>({
    queryKey: ["/api/customers"],
    enabled: shareDialogOpen,
  });

  const shareReportMutation = useMutation({
    mutationFn: async ({
      orderId,
      phoneNumbers,
    }: {
      orderId: string;
      phoneNumbers: string[];
    }) => {
      const res = await apiRequest("POST", `/api/admin/orders/${orderId}/share-report`, {
        phoneNumbers,
      });
      return res.json();
    },
    onSuccess: (data: { message?: string; pdfUrl?: string }) => {
      const desc = data?.pdfUrl
        ? language === "ar"
          ? "تم إرسال رابط PDF عبر SMS. الرابط صالح لمدة 7 أيام."
          : "PDF link sent via SMS. Link valid for 7 days."
        : data?.message ||
          (language === "ar" ? "تم إرسال التقرير عبر SMS" : "Report sent via SMS");

      toast({
        title: language === "ar" ? "تم الإرسال" : "Sent",
        description: data?.pdfUrl ? (
          <span>
            {desc}{" "}
            <a
              href={data.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-medium"
            >
              {language === "ar" ? "فتح PDF" : "Open PDF"}
            </a>
          </span>
        ) : (
          desc
        ),
      });

      setShareDialogOpen(false);
      setShareOrderId(null);
      setSharePhones([]);
      setNewPhoneInput("");
    },
    onError: () => {
      toast({
        title: language === "ar" ? "خطأ" : "Error",
        description: language === "ar" ? "فشل إرسال التقرير" : "Failed to send report",
        variant: "destructive",
      });
    },
  });

  const filteredReports = (reports || []).filter((report) => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      report.reportNumber.toLowerCase().includes(q) ||
      report.customer?.name?.toLowerCase().includes(q) ||
      report.customer?.phone?.toLowerCase().includes(q) ||
      report.technician?.name?.toLowerCase().includes(q) ||
      report.service?.nameAr?.toLowerCase().includes(q) ||
      report.service?.nameEn?.toLowerCase().includes(q);
    const matchesType = typeFilter === "all" || report.orderType === typeFilter;
    return matchesSearch && matchesType;
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
      confirmed: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
      on_the_way: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400",
      in_progress: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400",
      completed: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
      cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
    };
    return variants[status] || variants.pending;
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, { ar: string; en: string }> = {
      pending: { ar: "قيد الانتظار", en: "Pending" },
      confirmed: { ar: "مؤكد", en: "Confirmed" },
      on_the_way: { ar: "متوجه إلى العميل", en: "On the way" },
      in_progress: { ar: "قيد التنفيذ", en: "In Progress" },
      completed: { ar: "مكتمل", en: "Completed" },
      cancelled: { ar: "ملغي", en: "Cancelled" },
      pending_report: { ar: "بانتظار التقرير", en: "Pending report" },
    };
    const label = labels[status];
    return label ? (language === "ar" ? label.ar : label.en) : status;
  };

  const getTypeLabel = (orderType: string) => {
    if (orderType === "buy") return language === "ar" ? "شراء" : "Buy";
    if (orderType === "maintenance") return language === "ar" ? "صيانة" : "Maintenance";
    return language === "ar" ? "تقرير فني" : "Technician";
  };

  const formatCompletedAt = (value: string | null) => {
    if (!value) return "-";
    return new Date(value).toLocaleString(language === "ar" ? "ar-SA" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const openPdf = (orderId: string, download = false) => {
    const url = `/api/admin/orders/${orderId}/report.pdf?v=4${download ? "&download=1" : ""}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const toggleCustomerPhone = (phone: string) => {
    setSharePhones((prev) =>
      prev.includes(phone) ? prev.filter((p) => p !== phone) : [...prev, phone],
    );
  };

  const addManualPhone = () => {
    const trimmed = newPhoneInput.trim();
    if (!trimmed) return;
    const digits = trimmed.replace(/\D/g, "");
    const toAdd = digits.startsWith("966")
      ? `+${digits}`
      : digits.startsWith("5")
        ? `+966${digits}`
        : `+966${digits.replace(/^0/, "")}`;
    if (!sharePhones.includes(toAdd)) {
      setSharePhones((prev) => [...prev, toAdd]);
      setNewPhoneInput("");
    }
  };

  const handleShareSubmit = () => {
    if (shareOrderId && sharePhones.length > 0) {
      shareReportMutation.mutate({ orderId: shareOrderId, phoneNumbers: sharePhones });
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">{t("reports")}</h1>

      <PageToolbar>
        <Input
          placeholder={t("search")}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={toolbarInputClassName}
          data-testid="input-search-reports"
        />
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className={toolbarSelectClassName} data-testid="select-filter-type">
            <SelectValue placeholder={t("filter_by")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("all_types")}</SelectItem>
            <SelectItem value="buy">{t("buy")}</SelectItem>
            <SelectItem value="maintenance">{t("maintenance")}</SelectItem>
            <SelectItem value="technician_initiated">
              {language === "ar" ? "تقرير فني" : "Technician"}
            </SelectItem>
          </SelectContent>
        </Select>
      </PageToolbar>

      <Card>
        <CardHeader>
          <CardTitle>{t("reports")}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-10 text-muted-foreground">
              {language === "ar" ? "جاري التحميل..." : "Loading..."}
            </div>
          ) : error ? (
            <div className="text-center py-10 text-destructive">
              {language === "ar" ? "فشل تحميل التقارير" : "Failed to load reports"}
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground flex flex-col items-center gap-2">
              <FileText className="h-8 w-8" />
              <p>{t("no_reports_yet")}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-100">
                  <tr className="border-b border-border bg-gray-100">
                    <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">
                      {t("report_number")}
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">
                      {t("order_type")}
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
                    <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">
                      {t("actions")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredReports.map((report) => (
                    <tr
                      key={report.orderId}
                      className="border-b border-border hover-elevate"
                      data-testid={`row-report-${report.orderId}`}
                    >
                      <td className="py-3 px-4 text-sm font-medium">{report.reportNumber}</td>
                      <td className="py-3 px-4">
                        <Badge
                          className={
                            report.orderType === "buy"
                              ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
                              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
                          }
                        >
                          {getTypeLabel(report.orderType)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-sm">{report.customer?.name || "-"}</td>
                      <td className="py-3 px-4 text-sm">{report.technician?.name || "-"}</td>
                      <td className="py-3 px-4 text-sm whitespace-nowrap">
                        {formatCompletedAt(report.completedAt)}
                      </td>
                      <td className="py-3 px-4">
                        <Badge className={getStatusBadge(report.status)}>
                          {getStatusLabel(report.status)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            data-testid={`button-view-${report.orderId}`}
                            className="text-blue-600 hover:text-blue-700"
                            onClick={() => openPdf(report.orderId)}
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            {t("view_pdf")}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            data-testid={`button-download-${report.orderId}`}
                            onClick={() => openPdf(report.orderId, true)}
                          >
                            <Download className="h-4 w-4 mr-1" />
                            {t("download_pdf")}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            data-testid={`button-share-${report.orderId}`}
                            onClick={() => {
                              setShareOrderId(report.orderId);
                              setSharePhones([]);
                              setNewPhoneInput("");
                              setShareDialogOpen(true);
                            }}
                          >
                            <Share2 className="h-4 w-4 mr-1" />
                            {t("share_via_sms")}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={shareDialogOpen}
        onOpenChange={(open) => {
          setShareDialogOpen(open);
          if (!open) {
            setShareOrderId(null);
            setSharePhones([]);
            setNewPhoneInput("");
          }
        }}
      >
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {language === "ar" ? "مشاركة التقرير عبر SMS" : "Share Report via SMS"}
            </DialogTitle>
            <DialogDescription>
              {language === "ar"
                ? "اختر العملاء أو أضف رقم هاتف لإرسال التقرير"
                : "Select customers or add a phone number to send the report"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{language === "ar" ? "اختر من العملاء" : "Select from customers"}</Label>
              <div className="max-h-40 overflow-y-auto border rounded-lg p-2 space-y-2">
                {customers
                  ?.filter((c) => c.phone)
                  .map((c) => (
                    <div key={c.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`report-customer-${c.id}`}
                        checked={sharePhones.includes(c.phone)}
                        onCheckedChange={() => toggleCustomerPhone(c.phone)}
                      />
                      <label
                        htmlFor={`report-customer-${c.id}`}
                        className="text-sm cursor-pointer flex-1"
                      >
                        {c.name || "-"} - {c.phone}
                      </label>
                    </div>
                  ))}
                {(!customers || customers.length === 0) && (
                  <p className="text-sm text-muted-foreground py-2">
                    {language === "ar" ? "لا يوجد عملاء" : "No customers"}
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label>{language === "ar" ? "أو أضف رقم هاتف" : "Or add phone number"}</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="05xxxxxxxx"
                  value={newPhoneInput}
                  onChange={(e) => setNewPhoneInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addManualPhone()}
                />
                <Button variant="outline" onClick={addManualPhone} size="sm">
                  {language === "ar" ? "إضافة" : "Add"}
                </Button>
              </div>
            </div>
            {sharePhones.length > 0 && (
              <div className="space-y-2">
                <Label>{language === "ar" ? "أرقام سيتم الإرسال إليها" : "Numbers to send to"}</Label>
                <div className="flex flex-wrap gap-2">
                  {sharePhones.map((p) => (
                    <Badge key={p} variant="secondary" className="flex items-center gap-1">
                      {p}
                      <button
                        type="button"
                        onClick={() => setSharePhones((prev) => prev.filter((x) => x !== p))}
                        className="ml-1 hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShareDialogOpen(false)}>
              {language === "ar" ? "إلغاء" : "Cancel"}
            </Button>
            <Button
              onClick={handleShareSubmit}
              disabled={sharePhones.length === 0 || shareReportMutation.isPending}
            >
              {shareReportMutation.isPending
                ? language === "ar"
                  ? "جاري الإرسال..."
                  : "Sending..."
                : language === "ar"
                  ? "إرسال عبر SMS"
                  : "Send via SMS"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
