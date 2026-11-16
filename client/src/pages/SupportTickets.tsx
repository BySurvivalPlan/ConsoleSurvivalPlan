import { useState } from "react";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage, useTranslation } from "@/lib/i18n";
import { PageToolbar, toolbarInputClassName, toolbarSelectClassName } from "@/components/PageToolbar";

interface SupportTicketRow {
  id: string;
  technicianId: string;
  orderId: string | null;
  type: string;
  message: string;
  imageUrl: string | null;
  status: string;
  adminReply: string | null;
  createdAt: string | null;
  resolvedAt: string | null;
  technician: {
    id: string;
    name: string;
    phone: string | null;
  } | null;
  order: {
    id: string;
    status: string;
    city: string;
    service: {
      nameAr: string;
      nameEn: string;
    } | null;
  } | null;
}

export default function SupportTickets() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketRow | null>(null);
  const [reply, setReply] = useState("");
  const [replyStatus, setReplyStatus] = useState("in_progress");

  const { data: tickets, isLoading } = useQuery<SupportTicketRow[]>({
    queryKey: ["/api/admin/support-tickets"],
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      status,
      adminReply,
    }: {
      id: string;
      status: string;
      adminReply: string;
    }) => {
      return await apiRequest("PATCH", `/api/admin/support-tickets/${id}`, {
        status,
        adminReply,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/support-tickets"] });
      toast({
        title: language === "ar" ? "تم التحديث" : "Updated",
        description:
          language === "ar"
            ? "تم الرد على طلب الدعم"
            : "Support ticket updated",
      });
      setSelectedTicket(null);
      setReply("");
    },
    onError: () => {
      toast({
        title: language === "ar" ? "خطأ" : "Error",
        description:
          language === "ar"
            ? "فشل تحديث طلب الدعم"
            : "Failed to update support ticket",
        variant: "destructive",
      });
    },
  });

  const getTypeLabel = (type: string) =>
    type === "help"
      ? language === "ar"
        ? "مساعدة"
        : "Help"
      : language === "ar"
        ? "شكوى"
        : "Complaint";

  const getStatusLabel = (status: string) => {
    const labels: Record<string, { ar: string; en: string }> = {
      open: { ar: "مفتوح", en: "Open" },
      in_progress: { ar: "قيد المعالجة", en: "In progress" },
      resolved: { ar: "تم الحل", en: "Resolved" },
    };
    return language === "ar" ? labels[status]?.ar : labels[status]?.en;
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      open: "bg-yellow-500/10 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-400 border-yellow-500/20",
      in_progress:
        "bg-blue-500/10 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400 border-blue-500/20",
      resolved:
        "bg-green-500/10 text-green-700 dark:bg-green-500/20 dark:text-green-400 border-green-500/20",
    };
    return variants[status] || variants.open;
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleDateString(
      language === "ar" ? "ar-SA" : "en-US",
      {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      },
    );
  };

  const openTicket = (ticket: SupportTicketRow) => {
    setSelectedTicket(ticket);
    setReply(ticket.adminReply || "");
    setReplyStatus(ticket.status === "open" ? "in_progress" : ticket.status);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket) return;
    updateMutation.mutate({
      id: selectedTicket.id,
      status: replyStatus,
      adminReply: reply.trim(),
    });
  };

  const filteredTickets =
    tickets?.filter((ticket) => {
      const search = searchTerm.toLowerCase();
      const matchesSearch =
        !search ||
        ticket.technician?.name?.toLowerCase().includes(search) ||
        ticket.technician?.phone?.includes(searchTerm) ||
        ticket.message.toLowerCase().includes(search);
      const matchesStatus =
        statusFilter === "all" || ticket.status === statusFilter;
      const matchesType = typeFilter === "all" || ticket.type === typeFilter;
      return matchesSearch && matchesStatus && matchesType;
    }) || [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">{t("support")}</h1>

      <PageToolbar>
        <Input
          placeholder={language === "ar" ? "البحث..." : "Search..."}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={toolbarInputClassName}
          data-testid="input-search-support"
        />
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className={toolbarSelectClassName} data-testid="select-filter-type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              {language === "ar" ? "كل الأنواع" : "All types"}
            </SelectItem>
            <SelectItem value="help">
              {language === "ar" ? "مساعدة" : "Help"}
            </SelectItem>
            <SelectItem value="complaint">
              {language === "ar" ? "شكوى" : "Complaint"}
            </SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className={toolbarSelectClassName} data-testid="select-filter-status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              {language === "ar" ? "كل الحالات" : "All statuses"}
            </SelectItem>
            <SelectItem value="open">
              {language === "ar" ? "مفتوح" : "Open"}
            </SelectItem>
            <SelectItem value="in_progress">
              {language === "ar" ? "قيد المعالجة" : "In progress"}
            </SelectItem>
            <SelectItem value="resolved">
              {language === "ar" ? "تم الحل" : "Resolved"}
            </SelectItem>
          </SelectContent>
        </Select>
      </PageToolbar>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{language === "ar" ? "النوع" : "Type"}</TableHead>
                  <TableHead>{language === "ar" ? "الفني" : "Technician"}</TableHead>
                  <TableHead>{language === "ar" ? "الطلب" : "Order"}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                  <TableHead>{language === "ar" ? "التاريخ" : "Date"}</TableHead>
                  <TableHead>{language === "ar" ? "إجراءات" : "Actions"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTickets.length > 0 ? (
                  filteredTickets.map((ticket) => (
                    <TableRow key={ticket.id}>
                      <TableCell>
                        <Badge variant="outline">{getTypeLabel(ticket.type)}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{ticket.technician?.name || "-"}</div>
                        <div className="text-xs text-muted-foreground">
                          {ticket.technician?.phone || ""}
                        </div>
                      </TableCell>
                      <TableCell>
                        {ticket.order
                          ? language === "ar"
                            ? ticket.order.service?.nameAr || ticket.order.id
                            : ticket.order.service?.nameEn || ticket.order.id
                          : "-"}
                      </TableCell>
                      <TableCell>
                        <Badge className={`${getStatusBadge(ticket.status)} whitespace-nowrap`}>
                          {getStatusLabel(ticket.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDate(ticket.createdAt)}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openTicket(ticket)}
                          data-testid={`button-view-ticket-${ticket.id}`}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                      {language === "ar" ? "لا توجد طلبات دعم" : "No support tickets"}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      <Dialog open={!!selectedTicket} onOpenChange={(open) => !open && setSelectedTicket(null)}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>
              {language === "ar" ? "تفاصيل طلب الدعم" : "Support ticket"}
            </DialogTitle>
            <DialogDescription>
              {selectedTicket ? getTypeLabel(selectedTicket.type) : ""}
              {selectedTicket?.technician?.name
                ? ` — ${selectedTicket.technician.name}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {selectedTicket && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <Label>{language === "ar" ? "الرسالة" : "Message"}</Label>
                <p className="text-sm whitespace-pre-wrap rounded-md border p-3">
                  {selectedTicket.message}
                </p>
              </div>

              {selectedTicket.imageUrl && (
                <div className="space-y-1">
                  <Label>{language === "ar" ? "صورة" : "Photo"}</Label>
                  <a
                    href={selectedTicket.imageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-primary underline"
                  >
                    {language === "ar" ? "فتح الصورة" : "Open image"}
                  </a>
                </div>
              )}

              {selectedTicket.order && (
                <div className="space-y-1">
                  <Label>{language === "ar" ? "الطلب المرتبط" : "Related order"}</Label>
                  <p className="text-sm text-muted-foreground">
                    {language === "ar"
                      ? selectedTicket.order.service?.nameAr
                      : selectedTicket.order.service?.nameEn}{" "}
                    — {selectedTicket.order.city}
                  </p>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="reply-status">
                  {language === "ar" ? "الحالة" : "Status"}
                </Label>
                <Select value={replyStatus} onValueChange={setReplyStatus}>
                  <SelectTrigger id="reply-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">
                      {language === "ar" ? "مفتوح" : "Open"}
                    </SelectItem>
                    <SelectItem value="in_progress">
                      {language === "ar" ? "قيد المعالجة" : "In progress"}
                    </SelectItem>
                    <SelectItem value="resolved">
                      {language === "ar" ? "تم الحل" : "Resolved"}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="admin-reply">
                  {language === "ar" ? "الرد" : "Reply"}
                </Label>
                <Textarea
                  id="admin-reply"
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  rows={4}
                  placeholder={
                    language === "ar" ? "اكتب الرد للفني..." : "Write a reply..."
                  }
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedTicket(null)}
                >
                  {language === "ar" ? "إغلاق" : "Close"}
                </Button>
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending
                    ? language === "ar"
                      ? "جاري الحفظ..."
                      : "Saving..."
                    : language === "ar"
                      ? "حفظ الرد"
                      : "Save reply"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
