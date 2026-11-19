import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useLanguage } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, Edit, Trash2, Phone, Mail, MapPin, MoreHorizontal } from "lucide-react";
import type { Customer } from "@shared/schema";
import { PageToolbar, toolbarInputClassName } from "@/components/PageToolbar";

export default function Customers() {
  const { language } = useLanguage();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [deletingCustomerId, setDeletingCustomerId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    phone: "",
    name: "",
    email: "",
    address: "",
    status: "active",
  });

  const { data: customers, isLoading } = useQuery<Customer[]>({
    queryKey: ["/api/customers"],
  });

  const createCustomerMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return await apiRequest("POST", "/api/customers", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      toast({
        title: language === 'ar' ? "تم الإنشاء بنجاح" : "Success",
        description: language === 'ar' ? "تم إضافة العميل بنجاح" : "Customer added successfully",
      });
      resetForm();
      setIsDialogOpen(false);
    },
    onError: (error: any) => {
      console.error("Create customer error:", error);
      const errorMessage = error?.message || (language === 'ar' ? "فشل في إضافة العميل" : "Failed to add customer");
      toast({
        title: language === 'ar' ? "خطأ" : "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const updateCustomerMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<typeof formData> }) => {
      return await apiRequest("PUT", `/api/customers/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      toast({
        title: language === 'ar' ? "تم التحديث بنجاح" : "Success",
        description: language === 'ar' ? "تم تحديث العميل بنجاح" : "Customer updated successfully",
      });
      resetForm();
      setIsDialogOpen(false);
    },
    onError: () => {
      toast({
        title: language === 'ar' ? "خطأ" : "Error",
        description: language === 'ar' ? "فشل في تحديث العميل" : "Failed to update customer",
        variant: "destructive",
      });
    },
  });

  const deleteCustomerMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/customers/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      toast({
        title: language === 'ar' ? "تم الحذف بنجاح" : "Success",
        description: language === 'ar' ? "تم حذف العميل بنجاح" : "Customer deleted successfully",
      });
      setIsDeleteDialogOpen(false);
      setDeletingCustomerId(null);
    },
    onError: () => {
      toast({
        title: language === 'ar' ? "خطأ" : "Error",
        description: language === 'ar' ? "فشل في حذف العميل" : "Failed to delete customer",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      phone: "",
      name: "",
      email: "",
      address: "",
      status: "active",
    });
    setEditingCustomer(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingCustomer) {
      updateCustomerMutation.mutate({ id: editingCustomer.id, data: formData });
    } else {
      createCustomerMutation.mutate(formData);
    }
  };

  const handleEdit = (customer: Customer) => {
    setEditingCustomer(customer);
    setFormData({
      phone: customer.phone,
      name: customer.name || "",
      email: customer.email || "",
      address: customer.address || "",
      status: customer.status,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    setDeletingCustomerId(id);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (deletingCustomerId) {
      deleteCustomerMutation.mutate(deletingCustomerId);
    }
  };

  const filteredCustomers = customers?.filter(customer =>
    customer.phone.toLowerCase().includes(searchQuery.toLowerCase()) ||
    customer.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    customer.email?.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold" data-testid="text-page-title">
          {language === 'ar' ? "العملاء" : "Customers"}
        </h1>
        <Button
          onClick={() => {
            resetForm();
            setIsDialogOpen(true);
          }}
          data-testid="button-add-customer"
          size="lg"
        >
          <Plus className="h-4 w-4 mr-2" />
          {language === 'ar' ? "إضافة عميل" : "Add Customer"}
        </Button>
      </div>

      <PageToolbar>
        <Input
          placeholder={language === 'ar' ? "البحث عن عميل..." : "Search customers..."}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className={toolbarInputClassName}
          data-testid="input-search"
        />
      </PageToolbar>

      {isLoading ? (
        <div className="text-center py-8">{language === 'ar' ? "جاري التحميل..." : "Loading..."}</div>
      ) : (
        <div className="border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{language === 'ar' ? "العميل" : "Customer"}</TableHead>
                <TableHead>{language === 'ar' ? "رقم الهاتف" : "Phone"}</TableHead>
                <TableHead>{language === 'ar' ? "البريد الإلكتروني" : "Email"}</TableHead>
                <TableHead>{language === 'ar' ? "العنوان" : "Address"}</TableHead>
                <TableHead>{language === 'ar' ? "الحالة" : "Status"}</TableHead>
                <TableHead>{language === 'ar' ? "الإجراءات" : "Actions"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCustomers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    {language === 'ar' ? "لا يوجد عملاء" : "No customers found"}
                  </TableCell>
                </TableRow>
              ) : (
                filteredCustomers.map((customer) => (
                  <TableRow key={customer.id} data-testid={`row-customer-${customer.id}`}>
                    <TableCell>
                      <div className="flex items-center space-x-3">
                        <Avatar>
                          <AvatarFallback>
                            {customer.name?.charAt(0).toUpperCase() || customer.phone.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium" data-testid={`text-name-${customer.id}`}>
                            {customer.name || (language === 'ar' ? "غير محدد" : "N/A")}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {new Date(customer.createdAt!).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center space-x-2">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        <span data-testid={`text-phone-${customer.id}`}>{customer.phone}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {customer.email ? (
                        <div className="flex items-center space-x-2">
                          <Mail className="h-4 w-4 text-muted-foreground" />
                          <span data-testid={`text-email-${customer.id}`}>{customer.email}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {customer.address ? (
                        <div className="flex items-center space-x-2">
                          <MapPin className="h-4 w-4 text-muted-foreground" />
                          <span data-testid={`text-address-${customer.id}`}>{customer.address}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={customer.status === "active" 
                          ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" 
                          : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"}
                        data-testid={`badge-status-${customer.id}`}
                      >
                        {customer.status === "active"
                          ? language === 'ar' ? "نشط" : "Active"
                          : language === 'ar' ? "محظور" : "Blocked"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-9 w-9"
                            data-testid={`button-actions-${customer.id}`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align={language === "ar" ? "start" : "end"}>
                          <DropdownMenuItem
                            onClick={() => handleEdit(customer)}
                            data-testid={`button-edit-${customer.id}`}
                            className="cursor-pointer"
                          >
                            <Edit className="h-4 w-4 mr-2" />
                            {language === "ar" ? "تعديل" : "Edit"}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDelete(customer.id)}
                            data-testid={`button-delete-${customer.id}`}
                            className="cursor-pointer text-destructive focus:text-destructive"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            {language === "ar" ? "حذف" : "Delete"}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Add/Edit Customer Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent data-testid="dialog-customer-form">
          <DialogHeader>
            <DialogTitle>
              {editingCustomer
                ? language === 'ar' ? "تعديل العميل" : "Edit Customer"
                : language === 'ar' ? "إضافة عميل جديد" : "Add New Customer"}
            </DialogTitle>
            <DialogDescription>
              {language === 'ar' 
                ? "أدخل معلومات العميل" 
                : "Enter customer information"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">
                {language === 'ar' ? "رقم الهاتف *" : "Phone Number *"}
              </label>
              <Input
                placeholder="+966XXXXXXXXX"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                required
                data-testid="input-phone"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">
                {language === 'ar' ? "الاسم" : "Name"}
              </label>
              <Input
                placeholder={language === 'ar' ? "الاسم الكامل" : "Full Name"}
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                data-testid="input-name"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">
                {language === 'ar' ? "البريد الإلكتروني" : "Email"}
              </label>
              <Input
                type="email"
                placeholder="customer@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                data-testid="input-email"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">
                {language === 'ar' ? "العنوان" : "Address"}
              </label>
              <Input
                placeholder={language === 'ar' ? "العنوان الكامل" : "Full Address"}
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                data-testid="input-address"
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">
                {language === 'ar' ? "الحالة *" : "Status *"}
              </label>
              <Select
                value={formData.status}
                onValueChange={(value) => setFormData({ ...formData, status: value })}
              >
                <SelectTrigger data-testid="select-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">
                    {language === 'ar' ? "نشط" : "Active"}
                  </SelectItem>
                  <SelectItem value="blocked">
                    {language === 'ar' ? "محظور" : "Blocked"}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end space-x-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  resetForm();
                  setIsDialogOpen(false);
                }}
                data-testid="button-cancel"
              >
                {language === 'ar' ? "إلغاء" : "Cancel"}
              </Button>
              <Button type="submit" data-testid="button-save-customer">
                {createCustomerMutation.isPending || updateCustomerMutation.isPending
                  ? language === 'ar' ? "جاري الحفظ..." : "Saving..."
                  : language === 'ar' ? "حفظ" : "Save"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {language === 'ar' ? "تأكيد الحذف" : "Confirm Delete"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {language === 'ar'
                ? "هل أنت متأكد من حذف هذا العميل؟ لا يمكن التراجع عن هذا الإجراء."
                : "Are you sure you want to delete this customer? This action cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">
              {language === 'ar' ? "إلغاء" : "Cancel"}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              data-testid="button-confirm-delete"
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteCustomerMutation.isPending
                ? language === 'ar' ? "جاري الحذف..." : "Deleting..."
                : language === 'ar' ? "حذف" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
