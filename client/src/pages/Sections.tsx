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
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Section, InsertSection } from "@shared/schema";
import { Skeleton } from "@/components/ui/skeleton";
import { PageToolbar, toolbarInputClassName } from "@/components/PageToolbar";

export default function Sections() {
  const { t, language } = useTranslation();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [formData, setFormData] = useState<Partial<InsertSection>>({
    nameAr: "",
    nameEn: "",
    descriptionAr: "",
    descriptionEn: "",
    imageUrl: "",
    iconUrl: "",
    status: "active",
  });

  const { data: sections, isLoading } = useQuery<Section[]>({
    queryKey: ["/api/sections"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertSection) => {
      await apiRequest("POST", "/api/sections", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sections"] });
      toast({
        title: t('success'),
        description: language === 'ar' ? "تم إضافة القسم بنجاح" : "Section added successfully",
      });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: t('error'),
        description: language === 'ar' ? "فشل في إضافة القسم" : "Failed to add section",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertSection> }) => {
      await apiRequest("PUT", `/api/sections/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sections"] });
      toast({
        title: t('success'),
        description: language === 'ar' ? "تم تحديث القسم بنجاح" : "Section updated successfully",
      });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({
        title: t('error'),
        description: language === 'ar' ? "فشل في تحديث القسم" : "Failed to update section",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/sections/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sections"] });
      toast({
        title: t('success'),
        description: language === 'ar' ? "تم حذف القسم بنجاح" : "Section deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: t('error'),
        description: language === 'ar' ? "فشل في حذف القسم" : "Failed to delete section",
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
      status: "active",
    });
    setEditingSection(null);
  };

  const handleAddSection = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const handleEditSection = (section: Section) => {
    setEditingSection(section);
    setFormData({
      nameAr: section.nameAr,
      nameEn: section.nameEn,
      descriptionAr: section.descriptionAr || "",
      descriptionEn: section.descriptionEn || "",
      imageUrl: section.imageUrl || "",
      iconUrl: section.iconUrl || "",
      status: section.status,
    });
    setIsDialogOpen(true);
  };

  const handleDeleteSection = (sectionId: string) => {
    if (confirm(t('are_you_sure'))) {
      deleteMutation.mutate(sectionId);
    }
  };

  const handleSaveSection = () => {
    if (editingSection) {
      updateMutation.mutate({ id: editingSection.id, data: formData });
    } else {
      createMutation.mutate(formData as InsertSection);
    }
  };

  const filteredSections = sections?.filter((section) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      section.nameAr.toLowerCase().includes(searchLower) ||
      section.nameEn.toLowerCase().includes(searchLower)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-foreground">
          {language === 'ar' ? "الأقسام" : "Sections"}
        </h1>
        <Button onClick={handleAddSection} data-testid="button-add-section" size="lg">
          <Plus className="h-4 w-4 mr-2" />
          {language === 'ar' ? "إضافة قسم" : "Add Section"}
        </Button>
      </div>

      <PageToolbar>
        <Input
          placeholder={t('search')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={toolbarInputClassName}
          data-testid="input-search-sections"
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
                  <TableHead className="w-[70px]">{language === 'ar' ? "الصورة" : "Image"}</TableHead>
                  <TableHead>{language === 'ar' ? "الاسم (عربي)" : "Name (AR)"}</TableHead>
                  <TableHead>{language === 'ar' ? "الاسم (إنجليزي)" : "Name (EN)"}</TableHead>
                  <TableHead>{language === 'ar' ? "الوصف" : "Description"}</TableHead>
                  <TableHead>{language === 'ar' ? "الحالة" : "Status"}</TableHead>
                  <TableHead className="w-[70px]">{language === 'ar' ? "الإجراءات" : "Actions"}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSections && filteredSections.length > 0 ? (
                  filteredSections.map((section) => (
                    <TableRow key={section.id} data-testid={`row-section-${section.id}`} className="hover:bg-muted/50">
                      <TableCell>
                        <div className="h-10 w-10 rounded-md overflow-hidden bg-muted flex items-center justify-center">
                          {section.imageUrl || section.iconUrl ? (
                            <img
                              src={section.imageUrl || section.iconUrl || ""}
                              alt={language === 'ar' ? section.nameAr : section.nameEn}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-muted-foreground text-lg font-medium">
                              {(language === 'ar' ? section.nameAr : section.nameEn)?.charAt(0) || "?"}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-medium" dir="rtl">
                        {section.nameAr}
                      </TableCell>
                      <TableCell>{section.nameEn}</TableCell>
                      <TableCell>
                        {language === 'ar' ? section.descriptionAr : section.descriptionEn || "-"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            section.status === "active"
                              ? "bg-green-500/10 text-green-700 dark:text-green-400"
                              : "bg-gray-500/10 text-gray-600 dark:text-gray-400"
                          }
                        >
                          {section.status === "active"
                            ? (language === 'ar' ? "نشط" : "Active")
                            : (language === 'ar' ? "غير نشط" : "Inactive")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="icon" className="h-9 w-9" data-testid={`button-actions-${section.id}`}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align={language === 'ar' ? 'start' : 'end'}>
                            <DropdownMenuItem
                              onClick={() => handleEditSection(section)}
                              data-testid={`button-edit-${section.id}`}
                              className="cursor-pointer"
                            >
                              <Edit className="h-4 w-4 mr-2" />
                              {t('edit')}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleDeleteSection(section.id)}
                              data-testid={`button-delete-${section.id}`}
                              className="cursor-pointer text-destructive focus:text-destructive"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              {t('delete')}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                      {language === 'ar' ? "لا توجد أقسام" : "No sections found"}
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
              {editingSection 
                ? (language === 'ar' ? "تعديل القسم" : "Edit Section")
                : (language === 'ar' ? "إضافة قسم جديد" : "Add New Section")}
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
              onClick={handleSaveSection}
              disabled={createMutation.isPending || updateMutation.isPending}
              data-testid="button-save-section"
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
