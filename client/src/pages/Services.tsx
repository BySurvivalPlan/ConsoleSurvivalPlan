import { useState } from "react";
import { Plus, Edit, Trash2, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Service, InsertService, Section, Form } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { ColumnVisibilityMenu, useColumnVisibility } from "@/components/ColumnVisibilityMenu";
import { PageToolbar, toolbarInputClassName } from "@/components/PageToolbar";

export default function Services() {
  const { t, language } = useTranslation();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const serviceColumns = [
    { id: "image", label: language === "ar" ? "الصورة" : "Image" },
    { id: "nameAr", label: language === "ar" ? "الاسم (عربي)" : "Name (AR)" },
    { id: "nameEn", label: language === "ar" ? "الاسم (إنجليزي)" : "Name (EN)" },
    { id: "description", label: language === "ar" ? "الوصف" : "Description" },
    { id: "section", label: language === "ar" ? "القسم" : "Section" },
    { id: "form", label: language === "ar" ? "النموذج" : "Form" },
    { id: "buy", label: language === "ar" ? "شراء" : "Buy" },
    { id: "maint", label: language === "ar" ? "صيانة" : "Maint." },
    { id: "status", label: language === "ar" ? "الحالة" : "Status" },
    { id: "actions", label: language === "ar" ? "الإجراءات" : "Actions" },
  ];
  const { visible: columnVisible, toggle: toggleColumn, isVisible } = useColumnVisibility(serviceColumns);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [formData, setFormData] = useState<Partial<InsertService>>({
    nameAr: "",
    nameEn: "",
    descriptionAr: "",
    descriptionEn: "",
    imageUrl: "",
    iconUrl: "",
    buyPrice: "",
    buyDescriptionAr: "",
    buyDescriptionEn: "",
    maintenancePrice: "",
    maintenanceDescriptionAr: "",
    maintenanceDescriptionEn: "",
    sectionId: "",
    formId: "",
    status: "active",
  });

  const { data: services, isLoading } = useQuery<Service[]>({
    queryKey: ["/api/services"],
  });

  const { data: sections } = useQuery<Section[]>({
    queryKey: ["/api/sections"],
  });

  const { data: forms } = useQuery<Form[]>({
    queryKey: ["/api/forms"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertService) => {
      await apiRequest("POST", "/api/services", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/services"] });
      toast({
        title: t('success'),
        description: language === 'ar' ? "تم إضافة الخدمة بنجاح" : "Service added successfully",
      });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: t('error'),
        description: language === 'ar' ? "فشل في إضافة الخدمة" : "Failed to add service",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertService> }) => {
      await apiRequest("PUT", `/api/services/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/services"] });
      toast({
        title: t('success'),
        description: language === 'ar' ? "تم تحديث الخدمة بنجاح" : "Service updated successfully",
      });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: t('error'),
        description: language === 'ar' ? "فشل في تحديث الخدمة" : "Failed to update service",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/services/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/services"] });
      toast({
        title: t('success'),
        description: language === 'ar' ? "تم حذف الخدمة بنجاح" : "Service deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: t('error'),
        description: language === 'ar' ? "فشل في حذف الخدمة" : "Failed to delete service",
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
      imageUrl: "",
      iconUrl: "",
      buyPrice: "",
      buyDescriptionAr: "",
      buyDescriptionEn: "",
      maintenancePrice: "",
      maintenanceDescriptionAr: "",
      maintenanceDescriptionEn: "",
      sectionId: "",
      formId: "",
      status: "active",
    });
    setEditingService(null);
  };

  const handleAddService = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const handleEditService = (service: Service) => {
    setEditingService(service);
    setFormData({
      nameAr: service.nameAr,
      nameEn: service.nameEn,
      descriptionAr: service.descriptionAr || "",
      descriptionEn: service.descriptionEn || "",
      imageUrl: service.imageUrl || "",
      iconUrl: service.iconUrl || "",
      buyPrice: service.buyPrice || "",
      buyDescriptionAr: service.buyDescriptionAr || "",
      buyDescriptionEn: service.buyDescriptionEn || "",
      maintenancePrice: service.maintenancePrice || "",
      maintenanceDescriptionAr: service.maintenanceDescriptionAr || "",
      maintenanceDescriptionEn: service.maintenanceDescriptionEn || "",
      sectionId: service.sectionId,
      formId: service.formId,
      status: service.status,
    });
    setIsDialogOpen(true);
  };

  const handleDeleteService = (serviceId: string) => {
    if (confirm(t('are_you_sure'))) {
      deleteMutation.mutate(serviceId);
    }
  };

  const handleSaveService = () => {
    // Convert empty strings to undefined (will be null in database)
    const sanitizedData = {
      ...formData,
      buyPrice: formData.buyPrice || undefined,
      buyDescriptionAr: formData.buyDescriptionAr || undefined,
      buyDescriptionEn: formData.buyDescriptionEn || undefined,
      maintenancePrice: formData.maintenancePrice || undefined,
      maintenanceDescriptionAr: formData.maintenanceDescriptionAr || undefined,
      maintenanceDescriptionEn: formData.maintenanceDescriptionEn || undefined,
    };

    if (editingService) {
      updateMutation.mutate({ id: editingService.id, data: sanitizedData });
    } else {
      createMutation.mutate(sanitizedData as InsertService);
    }
  };

  const filteredServices = services?.filter((service) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      service.nameAr.toLowerCase().includes(searchLower) ||
      service.nameEn.toLowerCase().includes(searchLower)
    );
  });

  const getSectionName = (sectionId: string) => {
    const section = sections?.find(s => s.id === sectionId);
    if (!section) return sectionId;
    return language === 'ar' ? section.nameAr : section.nameEn;
  };

  const getFormName = (formId: string) => {
    const form = forms?.find(f => f.id === formId);
    if (!form) return formId;
    return language === 'ar' ? form.nameAr : form.nameEn;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-foreground">
          {language === 'ar' ? "الخدمات" : "Services"}
        </h1>
        <Button onClick={handleAddService} data-testid="button-add-service" size="lg">
          <Plus className="h-4 w-4 mr-2" />
          {language === 'ar' ? "إضافة خدمة" : "Add Service"}
        </Button>
      </div>

      <PageToolbar>
        <Input
          placeholder={t('search')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={toolbarInputClassName}
          data-testid="input-search-services"
        />
        <ColumnVisibilityMenu
          columns={serviceColumns}
          visible={columnVisible}
          onChange={toggleColumn}
        />
      </PageToolbar>

      {isLoading ? (
        <Card>
          <CardContent className="p-6">
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {isVisible("image") && <TableHead className="w-[70px]">{language === 'ar' ? "الصورة" : "Image"}</TableHead>}
                  {isVisible("nameAr") && <TableHead>{language === 'ar' ? "الاسم (عربي)" : "Name (AR)"}</TableHead>}
                  {isVisible("nameEn") && <TableHead>{language === 'ar' ? "الاسم (إنجليزي)" : "Name (EN)"}</TableHead>}
                  {isVisible("description") && <TableHead>{language === 'ar' ? "الوصف" : "Description"}</TableHead>}
                  {isVisible("section") && <TableHead>{language === 'ar' ? "القسم" : "Section"}</TableHead>}
                  {isVisible("form") && <TableHead>{language === 'ar' ? "النموذج" : "Form"}</TableHead>}
                  {isVisible("buy") && <TableHead>{language === 'ar' ? "شراء" : "Buy"}</TableHead>}
                  {isVisible("maint") && <TableHead>{language === 'ar' ? "صيانة" : "Maint."}</TableHead>}
                  {isVisible("status") && <TableHead>{language === 'ar' ? "الحالة" : "Status"}</TableHead>}
                  {isVisible("actions") && <TableHead className="w-[70px]">{language === 'ar' ? "الإجراءات" : "Actions"}</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredServices && filteredServices.length > 0 ? (
                  filteredServices.map((service) => (
                    <TableRow key={service.id} data-testid={`row-service-${service.id}`} className="hover:bg-muted/50">
                      {isVisible("image") && (
                      <TableCell>
                        <div className="h-10 w-10 rounded-md overflow-hidden bg-muted flex items-center justify-center">
                          {service.imageUrl || service.iconUrl ? (
                            <img
                              src={service.imageUrl || service.iconUrl || ""}
                              alt={language === 'ar' ? service.nameAr : service.nameEn}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-muted-foreground text-lg font-medium">
                              {(language === 'ar' ? service.nameAr : service.nameEn)?.charAt(0) || "?"}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      )}
                      {isVisible("nameAr") && (
                      <TableCell className="font-medium" dir="rtl">
                        {service.nameAr}
                      </TableCell>
                      )}
                      {isVisible("nameEn") && <TableCell>{service.nameEn}</TableCell>}
                      {isVisible("description") && (
                      <TableCell>
                        {language === 'ar' ? service.descriptionAr : service.descriptionEn || "-"}
                      </TableCell>
                      )}
                      {isVisible("section") && (
                      <TableCell className="text-sm">
                        {getSectionName(service.sectionId)}
                      </TableCell>
                      )}
                      {isVisible("form") && (
                      <TableCell className="text-sm">
                        {getFormName(service.formId)}
                      </TableCell>
                      )}
                      {isVisible("buy") && (
                      <TableCell>
                        {service.buyPrice ? (
                          <span className="font-medium">{service.buyPrice} {language === 'ar' ? "ر.س" : "SAR"}</span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      )}
                      {isVisible("maint") && (
                      <TableCell>
                        {service.maintenancePrice ? (
                          <span className="font-medium">{service.maintenancePrice} {language === 'ar' ? "ر.س" : "SAR"}</span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      )}
                      {isVisible("status") && (
                      <TableCell>
                        <Badge
                          className={
                            service.status === "active"
                              ? "bg-green-500/10 text-green-700"
                              : "bg-gray-500/10 text-gray-600"
                          }
                        >
                          {service.status === "active"
                            ? (language === 'ar' ? "نشط" : "Active")
                            : (language === 'ar' ? "غير نشط" : "Inactive")}
                        </Badge>
                      </TableCell>
                      )}
                      {isVisible("actions") && (
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="icon" className="h-9 w-9" data-testid={`button-actions-${service.id}`}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align={language === 'ar' ? 'start' : 'end'}>
                            <DropdownMenuItem
                              onClick={() => handleEditService(service)}
                              data-testid={`button-edit-${service.id}`}
                              className="cursor-pointer"
                            >
                              <Edit className="h-4 w-4 mr-2" />
                              {t('edit')}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleDeleteService(service.id)}
                              data-testid={`button-delete-${service.id}`}
                              className="cursor-pointer text-destructive focus:text-destructive"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              {t('delete')}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                      )}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={10} className="text-center py-12 text-muted-foreground">
                      {language === 'ar' ? "لا توجد خدمات" : "No services found"}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingService 
                ? (language === 'ar' ? "تعديل الخدمة" : "Edit Service")
                : (language === 'ar' ? "إضافة خدمة جديدة" : "Add New Service")}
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
                  {language === 'ar' ? "الاسم (بالإنجليزية)" : "Name (English)"}
                </Label>
                <Input
                  id="nameEn"
                  value={formData.nameEn || ""}
                  onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                  placeholder="Enter English name"
                  data-testid="input-name-en"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="nameAr">
                  {language === 'ar' ? "الاسم (بالعربية)" : "Name (Arabic)"}
                </Label>
                <Input
                  id="nameAr"
                  value={formData.nameAr || ""}
                  onChange={(e) => setFormData({ ...formData, nameAr: e.target.value })}
                  placeholder="أدخل الاسم بالعربية"
                  dir="rtl"
                  data-testid="input-name-ar"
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
                  placeholder="Enter English description"
                  rows={3}
                  data-testid="input-description-en"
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
                  placeholder="أدخل الوصف بالعربية"
                  rows={3}
                  dir="rtl"
                  data-testid="input-description-ar"
                />
              </div>
            </div>

            <div className="space-y-4 p-4 border rounded-md">
              <h3 className="font-semibold text-sm">
                {language === 'ar' ? "خيار الشراء" : "Buy Option"}
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="buyPrice">
                    {language === 'ar' ? "سعر الشراء (اختياري)" : "Buy Price (Optional)"}
                  </Label>
                  <Input
                    id="buyPrice"
                    type="number"
                    step="0.01"
                    value={formData.buyPrice || ""}
                    onChange={(e) => setFormData({ ...formData, buyPrice: e.target.value })}
                    placeholder="0.00"
                    data-testid="input-buy-price"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="buyDescriptionEn">
                    {language === 'ar' ? "وصف الشراء (بالإنجليزية)" : "Buy Description (English)"}
                  </Label>
                  <Textarea
                    id="buyDescriptionEn"
                    value={formData.buyDescriptionEn || ""}
                    onChange={(e) => setFormData({ ...formData, buyDescriptionEn: e.target.value })}
                    placeholder="What's included in buy option"
                    rows={2}
                    data-testid="input-buy-description-en"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="buyDescriptionAr">
                    {language === 'ar' ? "وصف الشراء (بالعربية)" : "Buy Description (Arabic)"}
                  </Label>
                  <Textarea
                    id="buyDescriptionAr"
                    value={formData.buyDescriptionAr || ""}
                    onChange={(e) => setFormData({ ...formData, buyDescriptionAr: e.target.value })}
                    placeholder="ما المشمول في خيار الشراء"
                    rows={2}
                    dir="rtl"
                    data-testid="input-buy-description-ar"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-4 p-4 border rounded-md">
              <h3 className="font-semibold text-sm">
                {language === 'ar' ? "خيار الصيانة" : "Maintenance Option"}
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="maintenancePrice">
                    {language === 'ar' ? "سعر الصيانة (اختياري)" : "Maintenance Price (Optional)"}
                  </Label>
                  <Input
                    id="maintenancePrice"
                    type="number"
                    step="0.01"
                    value={formData.maintenancePrice || ""}
                    onChange={(e) => setFormData({ ...formData, maintenancePrice: e.target.value })}
                    placeholder="0.00"
                    data-testid="input-maintenance-price"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="maintenanceDescriptionEn">
                    {language === 'ar' ? "وصف الصيانة (بالإنجليزية)" : "Maintenance Description (English)"}
                  </Label>
                  <Textarea
                    id="maintenanceDescriptionEn"
                    value={formData.maintenanceDescriptionEn || ""}
                    onChange={(e) => setFormData({ ...formData, maintenanceDescriptionEn: e.target.value })}
                    placeholder="What's included in maintenance"
                    rows={2}
                    data-testid="input-maintenance-description-en"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="maintenanceDescriptionAr">
                    {language === 'ar' ? "وصف الصيانة (بالعربية)" : "Maintenance Description (Arabic)"}
                  </Label>
                  <Textarea
                    id="maintenanceDescriptionAr"
                    value={formData.maintenanceDescriptionAr || ""}
                    onChange={(e) => setFormData({ ...formData, maintenanceDescriptionAr: e.target.value })}
                    placeholder="ما المشمول في الصيانة"
                    rows={2}
                    dir="rtl"
                    data-testid="input-maintenance-description-ar"
                  />
                </div>
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              {language === 'ar' 
                ? "يجب إدخال سعر واحد على الأقل (شراء أو صيانة)" 
                : "At least one price must be entered (buy or maintenance)"}
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="sectionId">
                  {language === 'ar' ? "القسم" : "Section"}
                </Label>
                <Select
                  value={formData.sectionId || ""}
                  onValueChange={(value) => setFormData({ ...formData, sectionId: value })}
                >
                  <SelectTrigger id="sectionId" data-testid="select-section">
                    <SelectValue placeholder={language === 'ar' ? "اختر قسم" : "Select section"} />
                  </SelectTrigger>
                  <SelectContent>
                    {sections?.map((section) => (
                      <SelectItem key={section.id} value={section.id}>
                        {language === 'ar' ? section.nameAr : section.nameEn}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="formId">
                {language === 'ar' ? "النموذج" : "Form"}
              </Label>
              <Select
                value={formData.formId || ""}
                onValueChange={(value) => setFormData({ ...formData, formId: value })}
              >
                <SelectTrigger id="formId" data-testid="select-form">
                  <SelectValue placeholder={language === 'ar' ? "اختر نموذج" : "Select form"} />
                </SelectTrigger>
                <SelectContent>
                  {forms?.map((form) => (
                    <SelectItem key={form.id} value={form.id}>
                      {language === 'ar' ? form.nameAr : form.nameEn}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="imageUrl">
                {language === 'ar' ? "رابط الصورة" : "Image URL"}
              </Label>
              <Input
                id="imageUrl"
                value={formData.imageUrl || ""}
                onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                placeholder="https://example.com/image.jpg"
                data-testid="input-image-url"
              />
              <p className="text-xs text-muted-foreground">
                {language === 'ar' 
                  ? "الصق رابط الصورة" 
                  : "Paste image URL"}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="iconUrl">
                {language === 'ar' ? "رابط الأيقونة (من Flat Icon)" : "Icon URL (from Flat Icon)"}
              </Label>
              <Input
                id="iconUrl"
                value={formData.iconUrl || ""}
                onChange={(e) => setFormData({ ...formData, iconUrl: e.target.value })}
                placeholder="https://cdn-icons-png.flaticon.com/..."
                data-testid="input-icon-url"
              />
              <p className="text-xs text-muted-foreground">
                {language === 'ar' 
                  ? "الصق رابط الأيقونة من موقع Flat Icon" 
                  : "Paste icon URL from Flat Icon website"}
              </p>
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
              onClick={handleSaveService}
              disabled={createMutation.isPending || updateMutation.isPending}
              data-testid="button-save-service"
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
