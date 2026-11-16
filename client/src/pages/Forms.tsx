import { useState } from "react";
import { Plus, Edit, Trash2, FileText, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/lib/i18n";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageToolbar, toolbarInputClassName } from "@/components/PageToolbar";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Form, InsertForm, Order, Question } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocation } from "wouter";

export default function Forms() {
  const { t, language } = useTranslation();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingForm, setEditingForm] = useState<Form | null>(null);
  const [formData, setFormData] = useState<Partial<InsertForm>>({
    nameAr: "",
    nameEn: "",
    descriptionAr: "",
    descriptionEn: "",
    linkedOrderId: null,
    status: "active",
  });

  const { data: forms, isLoading } = useQuery<Form[]>({
    queryKey: ["/api/forms"],
  });

  const { data: orders } = useQuery<Order[]>({
    queryKey: ["/api/orders"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertForm) => {
      await apiRequest("POST", "/api/forms", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
      toast({
        title: t('success'),
        description: language === 'ar' ? "تم إضافة النموذج بنجاح" : "Form added successfully",
      });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: t('error'),
        description: language === 'ar' ? "فشل في إضافة النموذج" : "Failed to add form",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertForm> }) => {
      await apiRequest("PUT", `/api/forms/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
      toast({
        title: t('success'),
        description: language === 'ar' ? "تم تحديث النموذج بنجاح" : "Form updated successfully",
      });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: t('error'),
        description: language === 'ar' ? "فشل في تحديث النموذج" : "Failed to update form",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/forms/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
      toast({
        title: t('success'),
        description: language === 'ar' ? "تم حذف النموذج بنجاح" : "Form deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: t('error'),
        description: language === 'ar' ? "فشل في حذف النموذج" : "Failed to delete form",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      nameAr: "",
      nameEn: "",
      descriptionAr: "",
      descriptionEn: "",
      linkedOrderId: null,
      status: "active",
    });
    setEditingForm(null);
  };

  const handleAddForm = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const handleEditForm = (form: Form) => {
    setEditingForm(form);
    setFormData({
      nameAr: form.nameAr,
      nameEn: form.nameEn,
      descriptionAr: form.descriptionAr || "",
      descriptionEn: form.descriptionEn || "",
      linkedOrderId: form.linkedOrderId || null,
      status: form.status,
    });
    setIsDialogOpen(true);
  };

  const handleDeleteForm = (formId: string) => {
    if (confirm(t('are_you_sure'))) {
      deleteMutation.mutate(formId);
    }
  };

  const handleSaveForm = () => {
    if (editingForm) {
      updateMutation.mutate({ id: editingForm.id, data: formData });
    } else {
      createMutation.mutate(formData as InsertForm);
    }
  };

  const handleManageQuestions = (formId: string) => {
    setLocation(`/forms/${formId}/questions`);
  };

  const filteredForms = forms?.filter((form) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      form.nameAr.toLowerCase().includes(searchLower) ||
      form.nameEn.toLowerCase().includes(searchLower)
    );
  });

  const getOrderName = (orderId: string | null) => {
    if (!orderId) return language === 'ar' ? "غير محدد" : "Not specified";
    const order = orders?.find(o => o.id === orderId);
    if (!order) return orderId;
    return language === 'ar' ? order.titleAr : order.titleEn;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-foreground">{t('forms')}</h1>
        <Button onClick={handleAddForm} data-testid="button-add-form" size="lg">
          <Plus className="h-4 w-4 mr-2" />
          {t('add_form')}
        </Button>
      </div>

      <PageToolbar>
        <Input
          placeholder={t('search')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={toolbarInputClassName}
          data-testid="input-search-forms"
        />
      </PageToolbar>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : (
        <div className="border rounded-md">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[100px]">
                  {language === 'ar' ? "المعرف" : "ID"}
                </TableHead>
                <TableHead>
                  {language === 'ar' ? "عنوان النموذج" : "Form Title"}
                </TableHead>
                <TableHead>
                  {language === 'ar' ? "الطلب المرتبط" : "Linked Order"}
                </TableHead>
                <TableHead>
                  {language === 'ar' ? "تاريخ الإنشاء" : "Created At"}
                </TableHead>
                <TableHead className="w-[56px]">
                  {language === "ar" ? "الإجراءات" : "Actions"}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredForms && filteredForms.length > 0 ? (
                filteredForms.map((form) => (
                  <TableRow key={form.id} data-testid={`row-form-${form.id}`}>
                    <TableCell className="font-mono text-xs truncate max-w-[100px]">
                      {form.id.substring(0, 8)}...
                    </TableCell>
                    <TableCell className="font-medium">
                      {language === 'ar' ? form.nameAr : form.nameEn}
                    </TableCell>
                    <TableCell>
                      {getOrderName(form.linkedOrderId)}
                    </TableCell>
                    <TableCell>
                      {form.createdAt ? new Date(form.createdAt).toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US') : '-'}
                    </TableCell>
                    <TableCell className="w-[56px]">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-9 w-9"
                            data-testid={`button-actions-${form.id}`}
                            aria-label={language === "ar" ? "الإجراءات" : "Actions"}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align={language === "ar" ? "start" : "end"} className="min-w-[160px]">
                          <DropdownMenuItem
                            onClick={() => handleManageQuestions(form.id)}
                            data-testid={`button-manage-questions-${form.id}`}
                            className="cursor-pointer"
                          >
                            <FileText className="h-4 w-4 mr-2" />
                            {language === "ar" ? "إدارة الأسئلة" : "Manage Questions"}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleEditForm(form)}
                            data-testid={`button-edit-${form.id}`}
                            className="cursor-pointer"
                          >
                            <Edit className="h-4 w-4 mr-2" />
                            {t("edit")}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDeleteForm(form.id)}
                            data-testid={`button-delete-${form.id}`}
                            className="cursor-pointer text-destructive focus:text-destructive"
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            {t("delete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    {language === 'ar' ? "لا توجد نماذج" : "No forms found"}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingForm 
                ? (language === 'ar' ? "تعديل النموذج" : "Edit Form")
                : (language === 'ar' ? "إضافة نموذج جديد" : "Add New Form")}
            </DialogTitle>
            <DialogDescription>
              {language === 'ar' 
                ? "أدخل المعلومات بالعربية والإنجليزية" 
                : "Enter information in both Arabic and English"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="nameEn">
                  {language === 'ar' ? "عنوان النموذج (بالإنجليزية)" : "Form Title (English)"}
                </Label>
                <Input
                  id="nameEn"
                  value={formData.nameEn || ""}
                  onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                  placeholder="Form title in English"
                  data-testid="input-form-name-en"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="nameAr">
                  {language === 'ar' ? "عنوان النموذج (بالعربية)" : "Form Title (Arabic)"}
                </Label>
                <Input
                  id="nameAr"
                  value={formData.nameAr || ""}
                  onChange={(e) => setFormData({ ...formData, nameAr: e.target.value })}
                  placeholder="عنوان النموذج بالعربية"
                  dir="rtl"
                  data-testid="input-form-name-ar"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="descriptionEn">
                  {language === 'ar' ? "الوصف (بالإنجليزية)" : "Description (English)"}
                </Label>
                <Textarea
                  id="descriptionEn"
                  value={formData.descriptionEn || ""}
                  onChange={(e) => setFormData({ ...formData, descriptionEn: e.target.value })}
                  placeholder="Form description in English"
                  rows={3}
                  data-testid="input-form-description-en"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="descriptionAr">
                  {language === 'ar' ? "الوصف (بالعربية)" : "Description (Arabic)"}
                </Label>
                <Textarea
                  id="descriptionAr"
                  value={formData.descriptionAr || ""}
                  onChange={(e) => setFormData({ ...formData, descriptionAr: e.target.value })}
                  placeholder="وصف النموذج بالعربية"
                  rows={3}
                  dir="rtl"
                  data-testid="input-form-description-ar"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="linkedOrderId">
                {language === 'ar' ? "الطلب المرتبط (الخدمة/القسم)" : "Linked Order (Service/Department)"}
              </Label>
              <Select
                value={formData.linkedOrderId || "none"}
                onValueChange={(value) => setFormData({ ...formData, linkedOrderId: value === "none" ? null : value })}
              >
                <SelectTrigger id="linkedOrderId" data-testid="select-linked-order">
                  <SelectValue placeholder={language === 'ar' ? "اختر طلب" : "Select order"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">
                    {language === 'ar' ? "بدون ربط" : "No link"}
                  </SelectItem>
                  {orders?.map((order) => (
                    <SelectItem key={order.id} value={order.id}>
                      {language === 'ar' ? order.titleAr : order.titleEn}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsDialogOpen(false)}
              data-testid="button-cancel"
            >
              {t('cancel')}
            </Button>
            <Button 
              onClick={handleSaveForm}
              disabled={createMutation.isPending || updateMutation.isPending}
              data-testid="button-save-form"
            >
              {(createMutation.isPending || updateMutation.isPending) 
                ? (language === 'ar' ? "جاري الحفظ..." : "Saving...") 
                : t('save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
