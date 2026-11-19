import { useState } from "react";
import { CheckCircle, Edit, X, Calendar as CalendarIcon, Eye, Share2, MoreHorizontal, Clock, Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/lib/i18n";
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/lib/i18n";
import type { User as UserType } from "@shared/schema";
import { format } from "date-fns";
import { ColumnVisibilityMenu, useColumnVisibility } from "@/components/ColumnVisibilityMenu";
import { PageToolbar, toolbarInputClassName, toolbarSelectClassName } from "@/components/PageToolbar";

interface CustomerOrder {
  id: string;
  customerId: string;
  serviceId: string;
  technicianId: string | null;
  orderType: string;
  fullAddress: string;
  city: string;
  buildingNumber: string;
  latitude: string | null;
  longitude: string | null;
  paymentMethod: string;
  totalPrice: string;
  status: string;
  dueAt: string | null;
  createdAt: string;
  service: {
    nameAr: string;
    nameEn: string;
    buyPrice: string | null;
    maintenancePrice: string | null;
    imageUrl: string | null;
    iconUrl: string | null;
  } | null;
  customer: {
    name: string;
    phone: string;
    email: string | null;
  } | null;
  technician: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
  } | null;
}

type DateFilter = "all" | "today" | "week" | "month" | "custom";

interface OrderReport {
  orderId: string;
  orderType: string;
  status: string;
  completedAt: string | null;
  form: { id: string; nameAr: string; nameEn: string } | null;
  technician: { id: string; name: string; phone: string | null } | null;
  customer: { name: string; phone: string } | null;
  service: { nameAr: string; nameEn: string } | null;
  questions: { id: string; labelAr: string; labelEn: string; type: string }[];
  answers: Record<string, unknown>;
  notes?: Record<string, string>;
  images?: Record<string, string[]>;
}

interface CustomerType {
  id: string;
  name: string | null;
  phone: string;
}

export default function CustomerOrders() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<DateFilter>("all");
  const [customDateFrom, setCustomDateFrom] = useState<Date | undefined>();
  const [customDateTo, setCustomDateTo] = useState<Date | undefined>();
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<CustomerOrder | null>(null);
  const [selectedTechnicianId, setSelectedTechnicianId] = useState<string>("");
  const [assignDueAt, setAssignDueAt] = useState<string>("");
  const [deadlineDialogOpen, setDeadlineDialogOpen] = useState(false);
  const [deadlineDueAt, setDeadlineDueAt] = useState<string>("");
  const [reportOrderId, setReportOrderId] = useState<string | null>(null);
  const [sharePhones, setSharePhones] = useState<string[]>([]);
  const [newPhoneInput, setNewPhoneInput] = useState("");

  const orderColumns = [
    { id: "image", label: language === "ar" ? "الصورة" : "Image" },
    { id: "service", label: language === "ar" ? "الخدمة" : "Service" },
    { id: "customer", label: language === "ar" ? "العميل" : "Customer" },
    { id: "phone", label: language === "ar" ? "رقم الهاتف" : "Phone" },
    { id: "address", label: language === "ar" ? "العنوان" : "Address" },
    { id: "type", label: language === "ar" ? "النوع" : "Type" },
    { id: "status", label: language === "ar" ? "الحالة" : "Status" },
    { id: "technician", label: language === "ar" ? "الفني" : "Technician" },
    { id: "due", label: language === "ar" ? "موعد الإنجاز" : "Due by" },
    { id: "amount", label: language === "ar" ? "المبلغ" : "Amount" },
    { id: "date", label: language === "ar" ? "التاريخ" : "Date" },
    { id: "actions", label: language === "ar" ? "الإجراءات" : "Actions" },
  ];
  const { visible: columnVisible, toggle: toggleColumn, isVisible } = useColumnVisibility(orderColumns);

  const { data: orders, isLoading } = useQuery<CustomerOrder[]>({
    queryKey: ["/api/admin/orders"],
  });

  const { data: technicians } = useQuery<UserType[]>({
    queryKey: ["/api/users"],
    select: (users) => users?.filter(user => user.role === 'technician') || [],
  });

  const { data: customers } = useQuery<CustomerType[]>({
    queryKey: ["/api/customers"],
    enabled: shareDialogOpen,
  });

  const { data: reportData, isLoading: reportLoading, error: reportError } = useQuery<OrderReport | null>({
    queryKey: ["/api/admin/orders", reportOrderId, "report"],
    queryFn: async () => {
      const res = await fetch(`/api/admin/orders/${reportOrderId}/report`, { credentials: "include" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch report");
      return res.json();
    },
    enabled: !!reportOrderId && reportDialogOpen,
  });

  const assignMutation = useMutation({
    mutationFn: async ({
      orderId,
      technicianId,
      dueAt,
    }: {
      orderId: string;
      technicianId: string;
      dueAt?: string | null;
    }) => {
      const body: { technicianId: string; dueAt?: string | null } = { technicianId };
      if (dueAt !== undefined) {
        body.dueAt = dueAt;
      }
      return await apiRequest("PATCH", `/api/admin/orders/${orderId}/assign`, body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      toast({
        title: language === 'ar' ? "تم التعيين بنجاح" : "Success",
        description: language === 'ar' ? "تم تعيين الطلب للفني بنجاح" : "Order assigned to technician successfully",
      });
      setAssignDialogOpen(false);
      setSelectedOrder(null);
      setSelectedTechnicianId("");
      setAssignDueAt("");
    },
    onError: () => {
      toast({
        title: language === 'ar' ? "خطأ" : "Error",
        description: language === 'ar' ? "فشل في تعيين الطلب" : "Failed to assign order",
        variant: "destructive",
      });
    },
  });

  const shareReportMutation = useMutation({
    mutationFn: async ({ orderId, phoneNumbers }: { orderId: string; phoneNumbers: string[] }) => {
      const res = await apiRequest("POST", `/api/admin/orders/${orderId}/share-report`, { phoneNumbers });
      return res.json();
    },
    onSuccess: (data: { message?: string; pdfUrl?: string }) => {
      const desc = data?.pdfUrl
        ? (language === "ar"
            ? "تم إرسال رابط PDF عبر SMS. الرابط صالح لمدة 7 أيام."
            : "PDF link sent via SMS. Link valid for 7 days.")
        : data?.message ||
          (language === "ar"
            ? "تم إرسال التقرير عبر SMS"
            : "Report sent via SMS");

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
      setReportOrderId(null);
      setSharePhones([]);
      setNewPhoneInput("");
    },
    onError: () => {
      toast({
        title: language === 'ar' ? "خطأ" : "Error",
        description: language === 'ar' ? "فشل إرسال التقرير" : "Failed to send report",
        variant: "destructive",
      });
    },
  });

  const dueAtMutation = useMutation({
    mutationFn: async ({ orderId, dueAt }: { orderId: string; dueAt: string | null }) => {
      return await apiRequest("PATCH", `/api/admin/orders/${orderId}/due-at`, { dueAt });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      toast({
        title: language === 'ar' ? "تم التحديث" : "Updated",
        description: language === 'ar' ? "تم تحديث موعد الإنجاز" : "Deadline updated",
      });
      setDeadlineDialogOpen(false);
      setSelectedOrder(null);
      setDeadlineDueAt("");
    },
    onError: () => {
      toast({
        title: language === 'ar' ? "خطأ" : "Error",
        description: language === 'ar' ? "فشل تحديث موعد الإنجاز" : "Failed to update deadline",
        variant: "destructive",
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (orderId: string) => {
      return await apiRequest("PATCH", `/api/admin/orders/${orderId}/cancel`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/orders"] });
      toast({
        title: language === 'ar' ? "تم الإلغاء" : "Cancelled",
        description: language === 'ar' ? "تم إلغاء الطلب بنجاح" : "Order cancelled successfully",
      });
      setCancelDialogOpen(false);
      setSelectedOrder(null);
    },
    onError: () => {
      toast({
        title: language === 'ar' ? "خطأ" : "Error",
        description: language === 'ar' ? "فشل في إلغاء الطلب" : "Failed to cancel order",
        variant: "destructive",
      });
    },
  });

  const toDateTimeLocal = (iso: string | null | undefined) => {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };

  const fromDateTimeLocal = (value: string) => {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toISOString();
  };

  const isOverdue = (order: CustomerOrder) => {
    if (!order.dueAt) return false;
    if (order.status === "completed" || order.status === "cancelled") return false;
    return new Date(order.dueAt).getTime() < Date.now();
  };

  const formatDueAt = (iso: string | null) => {
    if (!iso) return language === "ar" ? "بدون موعد" : "No deadline";
    return new Date(iso).toLocaleString(language === "ar" ? "ar-SA" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const handleAssignClick = (order: CustomerOrder) => {
    setSelectedOrder(order);
    setSelectedTechnicianId(order.technicianId || "");
    setAssignDueAt(toDateTimeLocal(order.dueAt));
    setAssignDialogOpen(true);
  };

  const handleDeadlineClick = (order: CustomerOrder) => {
    setSelectedOrder(order);
    setDeadlineDueAt(toDateTimeLocal(order.dueAt));
    setDeadlineDialogOpen(true);
  };

  const handleCancelClick = (order: CustomerOrder) => {
    setSelectedOrder(order);
    setCancelDialogOpen(true);
  };

  const handleAssignSubmit = () => {
    if (selectedOrder && selectedTechnicianId) {
      const payload: { orderId: string; technicianId: string; dueAt?: string | null } = {
        orderId: selectedOrder.id,
        technicianId: selectedTechnicianId,
      };
      if (assignDueAt) {
        payload.dueAt = fromDateTimeLocal(assignDueAt);
      }
      assignMutation.mutate(payload);
    }
  };

  const handleDeadlineSubmit = () => {
    if (selectedOrder) {
      dueAtMutation.mutate({
        orderId: selectedOrder.id,
        dueAt: fromDateTimeLocal(deadlineDueAt),
      });
    }
  };

  const handleCancelConfirm = () => {
    if (selectedOrder) {
      cancelMutation.mutate(selectedOrder.id);
    }
  };

  const handleViewReport = (order: CustomerOrder) => {
    setReportOrderId(order.id);
    setReportDialogOpen(true);
  };

  const handleShareReport = (order: CustomerOrder) => {
    setReportOrderId(order.id);
    setSharePhones([]);
    setNewPhoneInput("");
    setShareDialogOpen(true);
  };

  const toggleCustomerPhone = (phone: string) => {
    setSharePhones((prev) =>
      prev.includes(phone) ? prev.filter((p) => p !== phone) : [...prev, phone]
    );
  };

  const addManualPhone = () => {
    const trimmed = newPhoneInput.trim();
    if (trimmed && (trimmed.length >= 9 || /^0?5\d{8}$/.test(trimmed.replace(/\D/g, "")))) {
      const digits = trimmed.replace(/\D/g, "");
      const toAdd = digits.startsWith("966") ? `+${digits}` : digits.startsWith("5") ? `+966${digits}` : `+966${digits.replace(/^0/, "")}`;
      if (!sharePhones.includes(toAdd) && !sharePhones.some((p) => p.replace(/\D/g, "") === toAdd.replace(/\D/g, ""))) {
        setSharePhones((prev) => [...prev, toAdd]);
        setNewPhoneInput("");
      }
    }
  };

  const removePhone = (phone: string) => {
    setSharePhones((prev) => prev.filter((p) => p !== phone));
  };

  const handleShareSubmit = () => {
    if (reportOrderId && sharePhones.length > 0) {
      shareReportMutation.mutate({ orderId: reportOrderId, phoneNumbers: sharePhones });
    }
  };

  const isOrderRecent = (createdAt: string) => {
    const orderTime = new Date(createdAt).getTime();
    const now = Date.now();
    const thirtyMinutes = 30 * 60 * 1000; // 30 minutes in milliseconds
    return (now - orderTime) <= thirtyMinutes;
  };

  const getRowClassName = (order: CustomerOrder) => {
    if (order.status === 'cancelled') {
      return 'bg-red-50 dark:bg-red-950/20 hover:bg-red-100 dark:hover:bg-red-950/30';
    }
    if (isOrderRecent(order.createdAt)) {
      return 'bg-green-50 dark:bg-green-950/20 hover:bg-green-100 dark:hover:bg-green-950/30';
    }
    return 'hover-elevate';
  };

  const filterByDate = (order: CustomerOrder) => {
    const orderDate = new Date(order.createdAt);
    const now = new Date();
    
    switch (dateFilter) {
      case "today":
        return orderDate.toDateString() === now.toDateString();
      
      case "week":
        const weekAgo = new Date(now);
        weekAgo.setDate(now.getDate() - 7);
        return orderDate >= weekAgo;
      
      case "month":
        const monthAgo = new Date(now);
        monthAgo.setMonth(now.getMonth() - 1);
        return orderDate >= monthAgo;
      
      case "custom":
        if (!customDateFrom && !customDateTo) return true;
        if (customDateFrom && customDateTo) {
          const from = new Date(customDateFrom);
          from.setHours(0, 0, 0, 0);
          const to = new Date(customDateTo);
          to.setHours(23, 59, 59, 999);
          return orderDate >= from && orderDate <= to;
        }
        if (customDateFrom) {
          const from = new Date(customDateFrom);
          from.setHours(0, 0, 0, 0);
          return orderDate >= from;
        }
        if (customDateTo) {
          const to = new Date(customDateTo);
          to.setHours(23, 59, 59, 999);
          return orderDate <= to;
        }
        return true;
      
      default:
        return true;
    }
  };

  const filteredOrders = orders?.filter((order) => {
    const matchesSearch = 
      order.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.customer?.phone?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.service?.nameEn?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      order.service?.nameAr?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || order.status === statusFilter;
    const matchesDate = filterByDate(order);
    return matchesSearch && matchesStatus && matchesDate;
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      pending: 'bg-yellow-500/10 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-400 border-yellow-500/20',
      confirmed: 'bg-blue-500/10 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400 border-blue-500/20',
      on_the_way: 'bg-orange-500/10 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400 border-orange-500/20',
      in_progress: 'bg-purple-500/10 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400 border-purple-500/20',
      completed: 'bg-green-500/10 text-green-700 dark:bg-green-500/20 dark:text-green-400 border-green-500/20',
      cancelled: 'bg-red-500/10 text-red-700 dark:bg-red-500/20 dark:text-red-400 border-red-500/20',
    };
    return variants[status] || variants.pending;
  };

  const getStatusLabel = (status: string) => {
    const labels: Record<string, { ar: string; en: string }> = {
      pending: { ar: 'قيد الانتظار', en: 'Pending' },
      confirmed: { ar: 'مؤكد', en: 'Confirmed' },
      on_the_way: { ar: 'متوجه إلى العميل', en: 'On the way' },
      in_progress: { ar: 'قيد التنفيذ', en: 'In Progress' },
      completed: { ar: 'مكتمل', en: 'Completed' },
      cancelled: { ar: 'ملغي', en: 'Cancelled' },
    };
    return language === 'ar' ? labels[status]?.ar : labels[status]?.en;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-foreground">
        {language === 'ar' ? "طلبات العملاء" : "Customer Orders"}
      </h1>

      <PageToolbar>
        <Input
          placeholder={language === 'ar' ? "البحث..." : "Search..."}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={toolbarInputClassName}
          data-testid="input-search-orders"
        />
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className={toolbarSelectClassName} data-testid="select-filter-status">
            <SelectValue placeholder={language === 'ar' ? "تصفية حسب الحالة" : "Filter by status"} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{language === 'ar' ? "جميع الحالات" : "All Statuses"}</SelectItem>
            <SelectItem value="pending">{language === 'ar' ? "قيد الانتظار" : "Pending"}</SelectItem>
            <SelectItem value="confirmed">{language === 'ar' ? "مؤكد" : "Confirmed"}</SelectItem>
            <SelectItem value="on_the_way">{language === 'ar' ? "متوجه إلى العميل" : "On the way"}</SelectItem>
            <SelectItem value="in_progress">{language === 'ar' ? "قيد التنفيذ" : "In Progress"}</SelectItem>
            <SelectItem value="completed">{language === 'ar' ? "مكتمل" : "Completed"}</SelectItem>
            <SelectItem value="cancelled">{language === 'ar' ? "ملغي" : "Cancelled"}</SelectItem>
          </SelectContent>
        </Select>
        
        <Select value={dateFilter} onValueChange={(value) => setDateFilter(value as DateFilter)}>
          <SelectTrigger className={toolbarSelectClassName} data-testid="select-filter-date">
            <SelectValue placeholder={language === 'ar' ? "تصفية حسب التاريخ" : "Filter by date"} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{language === 'ar' ? "كل الفترات" : "All Time"}</SelectItem>
            <SelectItem value="today">{language === 'ar' ? "اليوم" : "Today"}</SelectItem>
            <SelectItem value="week">{language === 'ar' ? "الأسبوع الماضي" : "Last Week"}</SelectItem>
            <SelectItem value="month">{language === 'ar' ? "الشهر الماضي" : "Last Month"}</SelectItem>
            <SelectItem value="custom">{language === 'ar' ? "فترة مخصصة" : "Custom Range"}</SelectItem>
          </SelectContent>
        </Select>

        <ColumnVisibilityMenu
          columns={orderColumns}
          visible={columnVisible}
          onChange={toggleColumn}
        />

        {dateFilter === "custom" && (
          <div className="flex gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="justify-start text-left font-normal" data-testid="button-date-from">
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {customDateFrom ? format(customDateFrom, "PPP") : (language === 'ar' ? "من" : "From")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={customDateFrom}
                  onSelect={setCustomDateFrom}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
            
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="justify-start text-left font-normal" data-testid="button-date-to">
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {customDateTo ? format(customDateTo, "PPP") : (language === 'ar' ? "إلى" : "To")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={customDateTo}
                  onSelect={setCustomDateTo}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
        )}
      </PageToolbar>

      {isLoading ? (
        <Card>
          <CardContent className="p-6">
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
              <p className="text-muted-foreground">{language === 'ar' ? "جاري التحميل..." : "Loading..."}</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {isVisible("image") && <TableHead className="w-[60px]"></TableHead>}
                  {isVisible("service") && <TableHead>{language === 'ar' ? "الخدمة" : "Service"}</TableHead>}
                  {isVisible("customer") && <TableHead>{language === 'ar' ? "العميل" : "Customer"}</TableHead>}
                  {isVisible("phone") && <TableHead>{language === 'ar' ? "رقم الهاتف" : "Phone"}</TableHead>}
                  {isVisible("address") && <TableHead>{language === 'ar' ? "العنوان" : "Address"}</TableHead>}
                  {isVisible("type") && <TableHead>{language === 'ar' ? "النوع" : "Type"}</TableHead>}
                  {isVisible("status") && <TableHead>{language === 'ar' ? "الحالة" : "Status"}</TableHead>}
                  {isVisible("technician") && <TableHead>{language === 'ar' ? "الفني" : "Technician"}</TableHead>}
                  {isVisible("due") && <TableHead>{language === 'ar' ? "موعد الإنجاز" : "Due by"}</TableHead>}
                  {isVisible("amount") && <TableHead>{language === 'ar' ? "المبلغ" : "Amount"}</TableHead>}
                  {isVisible("date") && <TableHead>{language === 'ar' ? "التاريخ" : "Date"}</TableHead>}
                  {isVisible("actions") && <TableHead>{language === 'ar' ? "الإجراءات" : "Actions"}</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders && filteredOrders.length > 0 ? (
                  filteredOrders.map((order) => (
                    <TableRow key={order.id} className={getRowClassName(order)} data-testid={`row-order-${order.id}`}>
                      {isVisible("image") && (
                      <TableCell>
                        <Avatar>
                          <AvatarImage src={order.service?.imageUrl || order.service?.iconUrl || ""} alt={language === 'ar' ? order.service?.nameAr : order.service?.nameEn} />
                          <AvatarFallback>
                            {(language === 'ar' ? order.service?.nameAr : order.service?.nameEn)?.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      </TableCell>
                      )}
                      {isVisible("service") && (
                      <TableCell className="font-medium">
                        {language === 'ar' ? order.service?.nameAr : order.service?.nameEn}
                      </TableCell>
                      )}
                      {isVisible("customer") && (
                      <TableCell>
                        {order.customer?.name || (
                          <span className="text-muted-foreground">
                            {language === 'ar' ? "بدون اسم" : "No name"}
                          </span>
                        )}
                      </TableCell>
                      )}
                      {isVisible("phone") && <TableCell className="text-sm">{order.customer?.phone}</TableCell>}
                      {isVisible("address") && (
                      <TableCell title={`${order.fullAddress}, ${order.city}`}>
                        {order.city}
                      </TableCell>
                      )}
                      {isVisible("type") && (
                      <TableCell>
                        <Badge className={`${order.orderType === 'buy' 
                          ? 'bg-primary/10 text-primary' 
                          : 'bg-amber-100 text-amber-800'}`}>
                          {order.orderType === 'buy' 
                            ? (language === 'ar' ? 'شراء' : 'Buy')
                            : (language === 'ar' ? 'صيانة' : 'Maintenance')
                          }
                        </Badge>
                      </TableCell>
                      )}
                      {isVisible("status") && (
                      <TableCell>
                        <Badge className={`${getStatusBadge(order.status)}`}>
                          {getStatusLabel(order.status)}
                        </Badge>
                      </TableCell>
                      )}
                      {isVisible("technician") && (
                      <TableCell>
                        {order.technician ? (
                          <span className="text-sm font-medium">{order.technician.name}</span>
                        ) : (
                          <span className="text-sm text-muted-foreground">
                            {language === 'ar' ? "غير معين" : "Unassigned"}
                          </span>
                        )}
                      </TableCell>
                      )}
                      {isVisible("due") && (
                      <TableCell>
                        {order.dueAt ? (
                          <span className="text-sm">{formatDueAt(order.dueAt)}{isOverdue(order) ? (language === 'ar' ? " (متأخر)" : " (Overdue)") : ""}</span>
                        ) : (
                          <span className="text-sm text-muted-foreground">
                            {language === 'ar' ? "بدون موعد" : "No deadline"}
                          </span>
                        )}
                      </TableCell>
                      )}
                      {isVisible("amount") && (
                      <TableCell>
                        {order.totalPrice} {language === 'ar' ? "ر.س" : "SAR"}
                      </TableCell>
                      )}
                      {isVisible("date") && (
                      <TableCell className="text-sm">
                        {formatDate(order.createdAt)}
                      </TableCell>
                      )}
                      {isVisible("actions") && (
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="outline"
                              size="icon"
                              data-testid={`button-actions-${order.id}`}
                              className="h-9 w-9"
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align={language === 'ar' ? 'start' : 'end'} className="min-w-[180px]">
                            {order.technician && (
                              <>
                                <DropdownMenuItem
                                  onClick={() => handleViewReport(order)}
                                  data-testid={`button-view-report-${order.id}`}
                                  className="cursor-pointer"
                                >
                                  <Eye className="h-4 w-4 mr-2" />
                                  {language === 'ar' ? "عرض التقرير" : "View Report"}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => handleShareReport(order)}
                                  data-testid={`button-share-report-${order.id}`}
                                  className="cursor-pointer"
                                >
                                  <Share2 className="h-4 w-4 mr-2" />
                                  {language === 'ar' ? "مشاركة عبر SMS" : "Share via SMS"}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                              </>
                            )}
                            <DropdownMenuItem
                              onClick={() => handleDeadlineClick(order)}
                              data-testid={`button-deadline-${order.id}`}
                              className="cursor-pointer"
                            >
                              <Clock className="h-4 w-4 mr-2" />
                              {language === 'ar' ? "موعد الإنجاز" : "Set deadline"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleAssignClick(order)}
                              data-testid={`button-assign-${order.id}`}
                              className="cursor-pointer"
                            >
                              {order.technician ? (
                                <>
                                  <Edit className="h-4 w-4 mr-2" />
                                  {language === 'ar' ? "إعادة تعيين فني" : "Reassign Technician"}
                                </>
                              ) : (
                                <>
                                  <CheckCircle className="h-4 w-4 mr-2" />
                                  {language === 'ar' ? "تعيين فني" : "Assign Technician"}
                                </>
                              )}
                            </DropdownMenuItem>
                            {order.status !== 'cancelled' && order.status !== 'completed' && (
                              <DropdownMenuItem
                                onClick={() => handleCancelClick(order)}
                                data-testid={`button-cancel-${order.id}`}
                                className="cursor-pointer text-destructive focus:text-destructive"
                              >
                                <X className="h-4 w-4 mr-2" />
                                {language === 'ar' ? "إلغاء الطلب" : "Cancel Order"}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                      )}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={12} className="text-center py-12 text-muted-foreground">
                      {language === 'ar' ? "لا توجد طلبات" : "No orders found"}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Assign Technician Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>
              {selectedOrder?.technician
                ? (language === 'ar' ? "إعادة تعيين فني" : "Reassign Technician")
                : (language === 'ar' ? "تعيين فني" : "Assign Technician")
              }
            </DialogTitle>
            <DialogDescription>
              {selectedOrder?.technician
                ? (language === 'ar' ? "اختر فنيًا جديدًا لإعادة تعيين هذا الطلب" : "Select a new technician to reassign this order")
                : (language === 'ar' ? "اختر فنيًا لتعيينه لهذا الطلب" : "Select a technician to assign to this order")
              }
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {selectedOrder && (
              <div className="space-y-2">
                <Label>{language === 'ar' ? "الطلب" : "Order"}</Label>
                <p className="text-sm text-muted-foreground">
                  {language === 'ar' ? selectedOrder.service?.nameAr : selectedOrder.service?.nameEn} - {selectedOrder.customer?.name}
                </p>
              </div>
            )}

            {selectedOrder?.technician && (
              <div className="space-y-2">
                <Label>{language === 'ar' ? "الفني الحالي" : "Current Technician"}</Label>
                <p className="text-sm font-medium">
                  {selectedOrder.technician.name}
                  {selectedOrder.technician.phone && ` - ${selectedOrder.technician.phone}`}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="technician">
                {selectedOrder?.technician 
                  ? (language === 'ar' ? "فني جديد" : "New Technician")
                  : (language === 'ar' ? "الفني" : "Technician")
                } *
              </Label>
              <Select
                value={selectedTechnicianId}
                onValueChange={setSelectedTechnicianId}
              >
                <SelectTrigger id="technician" data-testid="select-technician">
                  <SelectValue placeholder={language === 'ar' ? "اختر فنيًا" : "Select a technician"} />
                </SelectTrigger>
                <SelectContent>
                  {technicians && technicians.map((tech) => (
                    <SelectItem key={tech.id} value={tech.id}>
                      {tech.name} {tech.phone && `- ${tech.phone}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="assign-due-at">
                {language === 'ar' ? "موعد الإنجاز (اختياري)" : "Due by (optional)"}
              </Label>
              <Input
                id="assign-due-at"
                type="datetime-local"
                value={assignDueAt}
                onChange={(e) => setAssignDueAt(e.target.value)}
                data-testid="input-assign-due-at"
              />
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setAssignDialogOpen(false);
                setSelectedOrder(null);
                setSelectedTechnicianId("");
                setAssignDueAt("");
              }}
              data-testid="button-cancel-assign"
            >
              {language === 'ar' ? "إلغاء" : "Cancel"}
            </Button>
            <Button
              onClick={handleAssignSubmit}
              disabled={!selectedTechnicianId || assignMutation.isPending}
              data-testid="button-confirm-assign"
            >
              {assignMutation.isPending
                ? (language === 'ar' ? "جاري التعيين..." : "Assigning...")
                : (language === 'ar' ? "تعيين" : "Assign")
              }
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deadlineDialogOpen} onOpenChange={(open) => {
        setDeadlineDialogOpen(open);
        if (!open) {
          setSelectedOrder(null);
          setDeadlineDueAt("");
        }
      }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>
              {language === 'ar' ? "موعد الإنجاز" : "Due by"}
            </DialogTitle>
            <DialogDescription>
              {language === 'ar'
                ? "اختياري. اتركه فارغًا لإزالة الموعد."
                : "Optional. Leave empty to clear the deadline."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {selectedOrder && (
              <p className="text-sm text-muted-foreground">
                {language === 'ar' ? selectedOrder.service?.nameAr : selectedOrder.service?.nameEn}
                {selectedOrder.customer?.name ? ` - ${selectedOrder.customer.name}` : ""}
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="edit-due-at">
                {language === 'ar' ? "موعد الإنجاز" : "Due by"}
              </Label>
              <Input
                id="edit-due-at"
                type="datetime-local"
                value={deadlineDueAt}
                onChange={(e) => setDeadlineDueAt(e.target.value)}
                data-testid="input-edit-due-at"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeadlineDialogOpen(false);
                setSelectedOrder(null);
                setDeadlineDueAt("");
              }}
            >
              {language === 'ar' ? "إلغاء" : "Cancel"}
            </Button>
            <Button
              onClick={handleDeadlineSubmit}
              disabled={dueAtMutation.isPending}
              data-testid="button-save-due-at"
            >
              {dueAtMutation.isPending
                ? (language === 'ar' ? "جاري الحفظ..." : "Saving...")
                : (language === 'ar' ? "حفظ" : "Save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Report Dialog */}
      <Dialog open={reportDialogOpen} onOpenChange={(open) => {
        setReportDialogOpen(open);
        if (!open) setReportOrderId(null);
      }}>
        <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {language === 'ar' ? "تقرير الفني" : "Technician Report"}
            </DialogTitle>
            <DialogDescription>
              {language === 'ar' ? "التقرير الذي أرسله الفني لهذا الطلب" : "Report submitted by the technician for this order"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {reportLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
                <p className="text-muted-foreground">{language === 'ar' ? "جاري التحميل..." : "Loading..."}</p>
              </div>
            ) : reportError ? (
              <p className="text-destructive text-center py-4">
                {language === 'ar' ? "حدث خطأ أثناء تحميل التقرير" : "Error loading report"}
              </p>
            ) : reportData ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div><span className="text-muted-foreground">{language === 'ar' ? "النموذج:" : "Form:"}</span> {language === 'ar' ? reportData.form?.nameAr : reportData.form?.nameEn}</div>
                  <div><span className="text-muted-foreground">{language === 'ar' ? "الفني:" : "Technician:"}</span> {reportData.technician?.name}</div>
                  <div><span className="text-muted-foreground">{language === 'ar' ? "تاريخ الإكمال:" : "Completed:"}</span> {reportData.completedAt ? format(new Date(reportData.completedAt), "PPP p") : "-"}</div>
                </div>
                <div className="border rounded-lg p-4 space-y-3">
                  <h4 className="font-medium">{language === 'ar' ? "الإجابات" : "Answers"}</h4>
                  {reportData.questions.map((q) => {
                    const answer = reportData.answers[q.id];
                    const val = Array.isArray(answer) ? answer.join(", ") : answer;
                    const photos = reportData.images?.[q.id] ?? [];
                    const hasAnswer = val !== undefined && val !== null && val !== "";
                    if (!hasAnswer && photos.length === 0) return null;
                    const note = reportData.notes?.[q.id];
                    return (
                      <div key={q.id} className="flex flex-col gap-1">
                        <span className="text-muted-foreground text-sm">{language === 'ar' ? q.labelAr : q.labelEn}</span>
                        {hasAnswer && <span className="font-medium">{String(val)}</span>}
                        {note && (
                          <span className="text-sm text-muted-foreground">
                            {language === 'ar' ? "ملاحظة:" : "Note:"} {note}
                          </span>
                        )}
                        {photos.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {photos.map((src) => (
                              <a key={src} href={src} target="_blank" rel="noreferrer">
                                <img
                                  src={src}
                                  alt=""
                                  className="h-24 w-24 rounded-md border object-cover"
                                />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground text-center py-4">
                {language === 'ar' ? "لا يوجد تقرير لهذا الطلب بعد" : "No report found for this order yet"}
              </p>
            )}
          </div>
          {reportOrderId && (
            <DialogFooter className="gap-2 sm:justify-start">
              <Button
                variant="outline"
                onClick={() =>
                  window.open(
                    `/api/admin/orders/${reportOrderId}/report.pdf?v=5`,
                    "_blank",
                    "noopener,noreferrer",
                  )
                }
                data-testid="button-open-report-pdf"
              >
                <FileText className="h-4 w-4 mr-2" />
                {t("view_pdf")}
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  window.open(
                    `/api/admin/orders/${reportOrderId}/report.pdf?v=5&download=1`,
                    "_blank",
                    "noopener,noreferrer",
                  )
                }
                data-testid="button-download-report-pdf"
              >
                <Download className="h-4 w-4 mr-2" />
                {t("download_pdf")}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      {/* Share Report via SMS Dialog */}
      <Dialog open={shareDialogOpen} onOpenChange={(open) => {
        setShareDialogOpen(open);
        if (!open) {
          setReportOrderId(null);
          setSharePhones([]);
          setNewPhoneInput("");
        }
      }}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {language === 'ar' ? "مشاركة التقرير عبر SMS" : "Share Report via SMS"}
            </DialogTitle>
            <DialogDescription>
              {language === 'ar' ? "اختر العملاء أو أضف رقم هاتف لإرسال التقرير" : "Select customers or add a phone number to send the report"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>{language === 'ar' ? "اختر من العملاء" : "Select from customers"}</Label>
              <div className="max-h-40 overflow-y-auto border rounded-lg p-2 space-y-2">
                {customers?.filter((c) => c.phone).map((c) => (
                  <div key={c.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`customer-${c.id}`}
                      checked={sharePhones.includes(c.phone)}
                      onCheckedChange={() => toggleCustomerPhone(c.phone)}
                    />
                    <label htmlFor={`customer-${c.id}`} className="text-sm cursor-pointer flex-1">
                      {c.name || "-"} - {c.phone}
                    </label>
                  </div>
                ))}
                {(!customers || customers.length === 0) && (
                  <p className="text-sm text-muted-foreground py-2">{language === 'ar' ? "لا يوجد عملاء" : "No customers"}</p>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label>{language === 'ar' ? "أو أضف رقم هاتف" : "Or add phone number"}</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="05xxxxxxxx"
                  value={newPhoneInput}
                  onChange={(e) => setNewPhoneInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addManualPhone()}
                />
                <Button variant="outline" onClick={addManualPhone} size="sm">
                  {language === 'ar' ? "إضافة" : "Add"}
                </Button>
              </div>
            </div>
            {sharePhones.length > 0 && (
              <div className="space-y-2">
                <Label>{language === 'ar' ? "أرقام سيتم الإرسال إليها" : "Numbers to send to"}</Label>
                <div className="flex flex-wrap gap-2">
                  {sharePhones.map((p) => (
                    <Badge key={p} variant="secondary" className="flex items-center gap-1">
                      {p}
                      <button type="button" onClick={() => removePhone(p)} className="ml-1 hover:text-destructive">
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
              {language === 'ar' ? "إلغاء" : "Cancel"}
            </Button>
            <Button
              onClick={handleShareSubmit}
              disabled={sharePhones.length === 0 || shareReportMutation.isPending}
            >
              {shareReportMutation.isPending
                ? (language === 'ar' ? "جاري الإرسال..." : "Sending...")
                : (language === 'ar' ? "إرسال عبر SMS" : "Send via SMS")
              }
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Order Dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>
              {language === 'ar' ? "إلغاء الطلب" : "Cancel Order"}
            </DialogTitle>
            <DialogDescription>
              {language === 'ar' 
                ? "هل أنت متأكد أنك تريد إلغاء هذا الطلب؟ لا يمكن التراجع عن هذا الإجراء." 
                : "Are you sure you want to cancel this order? This action cannot be undone."
              }
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {selectedOrder && (
              <div className="space-y-2">
                <Label>{language === 'ar' ? "الطلب" : "Order"}</Label>
                <p className="text-sm text-muted-foreground">
                  {language === 'ar' ? selectedOrder.service?.nameAr : selectedOrder.service?.nameEn} - {selectedOrder.customer?.name}
                </p>
                <p className="text-sm font-medium">
                  {language === 'ar' ? "المبلغ:" : "Amount:"} {selectedOrder.totalPrice} {language === 'ar' ? "ر.س" : "SAR"}
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setCancelDialogOpen(false);
                setSelectedOrder(null);
              }}
              data-testid="button-cancel-cancel-dialog"
            >
              {language === 'ar' ? "رجوع" : "Go Back"}
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancelConfirm}
              disabled={cancelMutation.isPending}
              data-testid="button-confirm-cancel"
            >
              {cancelMutation.isPending
                ? (language === 'ar' ? "جاري الإلغاء..." : "Cancelling...")
                : (language === 'ar' ? "إلغاء الطلب" : "Cancel Order")
              }
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
