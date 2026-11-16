import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useLanguage } from "@/lib/i18n";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, Edit, Trash2, Link2, ArrowUpDown, MoreHorizontal } from "lucide-react";
import type { SocialMediaLink } from "@shared/schema";

export default function SocialMediaLinks() {
  const { language } = useLanguage();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<SocialMediaLink | null>(null);
  const [deletingLinkId, setDeletingLinkId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    nameAr: "",
    nameEn: "",
    iconUrl: "",
    url: "",
    orderIndex: 0,
    status: "active",
  });

  const { data: links, isLoading } = useQuery<SocialMediaLink[]>({
    queryKey: ["/api/social-links"],
  });

  const createLinkMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return await apiRequest("POST", "/api/social-links", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/social-links"] });
      toast({
        title: language === 'ar' ? "تم الإنشاء بنجاح" : "Success",
        description: language === 'ar' ? "تم إضافة الرابط بنجاح" : "Social link added successfully",
      });
      resetForm();
      setIsDialogOpen(false);
    },
    onError: () => {
      toast({
        title: language === 'ar' ? "خطأ" : "Error",
        description: language === 'ar' ? "فشل في إضافة الرابط" : "Failed to add social link",
        variant: "destructive",
      });
    },
  });

  const updateLinkMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<typeof formData> }) => {
      return await apiRequest("PATCH", `/api/social-links/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/social-links"] });
      toast({
        title: language === 'ar' ? "تم التحديث بنجاح" : "Success",
        description: language === 'ar' ? "تم تحديث الرابط بنجاح" : "Social link updated successfully",
      });
      resetForm();
      setIsDialogOpen(false);
    },
    onError: () => {
      toast({
        title: language === 'ar' ? "خطأ" : "Error",
        description: language === 'ar' ? "فشل في تحديث الرابط" : "Failed to update social link",
        variant: "destructive",
      });
    },
  });

  const deleteLinkMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/social-links/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/social-links"] });
      toast({
        title: language === 'ar' ? "تم الحذف بنجاح" : "Success",
        description: language === 'ar' ? "تم حذف الرابط بنجاح" : "Social link deleted successfully",
      });
      setIsDeleteDialogOpen(false);
      setDeletingLinkId(null);
    },
    onError: () => {
      toast({
        title: language === 'ar' ? "خطأ" : "Error",
        description: language === 'ar' ? "فشل في حذف الرابط" : "Failed to delete social link",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFormData({
      nameAr: "",
      nameEn: "",
      iconUrl: "",
      url: "",
      orderIndex: 0,
      status: "active",
    });
    setEditingLink(null);
  };

  const handleEdit = (link: SocialMediaLink) => {
    setEditingLink(link);
    setFormData({
      nameAr: link.nameAr,
      nameEn: link.nameEn,
      iconUrl: link.iconUrl,
      url: link.url,
      orderIndex: link.orderIndex,
      status: link.status,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    setDeletingLinkId(id);
    setIsDeleteDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (editingLink) {
      updateLinkMutation.mutate({ id: editingLink.id, data: formData });
    } else {
      createLinkMutation.mutate(formData);
    }
  };

  const sortedLinks = links ? [...links].sort((a, b) => a.orderIndex - b.orderIndex) : [];

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-foreground">
          {language === 'ar' ? 'روابط التواصل الاجتماعي' : 'Social Media Links'}
        </h1>
        <Button
          onClick={() => {
            resetForm();
            setIsDialogOpen(true);
          }}
          size="lg"
          data-testid="button-add-social-link"
        >
          <Plus className="ltr:mr-2 rtl:ml-2 h-4 w-4" />
          {language === 'ar' ? 'إضافة رابط' : 'Add Link'}
        </Button>
      </div>

      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">
          {language === 'ar' ? 'جاري التحميل...' : 'Loading...'}
        </div>
      ) : (
        <div className="bg-white rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-foreground">
                  <div className="flex items-center gap-2">
                    <ArrowUpDown className="h-4 w-4" />
                    {language === 'ar' ? 'الترتيب' : 'Order'}
                  </div>
                </TableHead>
                <TableHead className="text-foreground">{language === 'ar' ? 'الأيقونة' : 'Icon'}</TableHead>
                <TableHead className="text-foreground">{language === 'ar' ? 'الاسم بالعربية' : 'Name (Arabic)'}</TableHead>
                <TableHead className="text-foreground">{language === 'ar' ? 'الاسم بالإنجليزية' : 'Name (English)'}</TableHead>
                <TableHead className="text-foreground">{language === 'ar' ? 'الرابط' : 'URL'}</TableHead>
                <TableHead className="text-foreground">{language === 'ar' ? 'الحالة' : 'Status'}</TableHead>
                <TableHead className="text-foreground text-center">{language === 'ar' ? 'الإجراءات' : 'Actions'}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedLinks.map((link) => (
                <TableRow key={link.id} data-testid={`row-social-link-${link.id}`}>
                  <TableCell>
                    <Badge variant="outline" className="font-mono">
                      {link.orderIndex}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="h-10 w-10 rounded-md overflow-hidden bg-muted flex items-center justify-center">
                      <img 
                        src={link.iconUrl} 
                        alt={link.nameEn}
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                          e.currentTarget.nextElementSibling?.classList.remove('hidden');
                        }}
                      />
                      <Link2 className="h-5 w-5 text-muted-foreground hidden" />
                    </div>
                  </TableCell>
                  <TableCell className="font-medium">{link.nameAr}</TableCell>
                  <TableCell className="font-medium">{link.nameEn}</TableCell>
                  <TableCell>
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline text-sm truncate max-w-xs block"
                    >
                      {link.url}
                    </a>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={link.status === "active" ? "default" : "secondary"}
                      className={link.status === "active" ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100" : ""}
                    >
                      {link.status === "active"
                        ? (language === 'ar' ? "نشط" : "Active")
                        : (language === 'ar' ? "غير نشط" : "Inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-9 w-9"
                          data-testid={`button-actions-social-link-${link.id}`}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align={language === 'ar' ? 'start' : 'end'}>
                        <DropdownMenuItem
                          onClick={() => handleEdit(link)}
                          className="cursor-pointer"
                          data-testid={`button-edit-social-link-${link.id}`}
                        >
                          <Edit className="h-4 w-4 mr-2" />
                          {language === 'ar' ? 'تعديل' : 'Edit'}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => handleDelete(link.id)}
                          className="cursor-pointer text-destructive focus:text-destructive"
                          data-testid={`button-delete-social-link-${link.id}`}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          {language === 'ar' ? 'حذف' : 'Delete'}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
              {sortedLinks.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    {language === 'ar' ? 'لا توجد روابط' : 'No social links found'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {editingLink
                ? (language === 'ar' ? 'تعديل الرابط' : 'Edit Social Link')
                : (language === 'ar' ? 'إضافة رابط جديد' : 'Add New Social Link')}
            </DialogTitle>
            <DialogDescription>
              {language === 'ar'
                ? 'أدخل معلومات رابط وسائل التواصل الاجتماعي'
                : 'Enter the social media link information'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="nameAr">{language === 'ar' ? 'الاسم بالعربية' : 'Name (Arabic)'}</Label>
                <Input
                  id="nameAr"
                  value={formData.nameAr}
                  onChange={(e) => setFormData({ ...formData, nameAr: e.target.value })}
                  placeholder={language === 'ar' ? 'فيسبوك' : 'Facebook'}
                  required
                  data-testid="input-name-ar"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="nameEn">{language === 'ar' ? 'الاسم بالإنجليزية' : 'Name (English)'}</Label>
                <Input
                  id="nameEn"
                  value={formData.nameEn}
                  onChange={(e) => setFormData({ ...formData, nameEn: e.target.value })}
                  placeholder="Facebook"
                  required
                  data-testid="input-name-en"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="iconUrl">{language === 'ar' ? 'رابط الأيقونة' : 'Icon URL'}</Label>
              <Input
                id="iconUrl"
                type="url"
                value={formData.iconUrl}
                onChange={(e) => setFormData({ ...formData, iconUrl: e.target.value })}
                placeholder="https://example.com/icons/facebook.png"
                required
                data-testid="input-icon-url"
              />
              <p className="text-xs text-muted-foreground">
                {language === 'ar' ? 'رابط صورة الأيقونة (يجب أن يكون رابط مباشر للصورة)' : 'Direct URL to the icon image (must be a direct image link)'}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="url">{language === 'ar' ? 'الرابط' : 'URL'}</Label>
              <Input
                id="url"
                type="url"
                value={formData.url}
                onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                placeholder="https://facebook.com/yourpage"
                required
                data-testid="input-url"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="orderIndex">{language === 'ar' ? 'ترتيب العرض' : 'Display Order'}</Label>
                <Input
                  id="orderIndex"
                  type="number"
                  value={formData.orderIndex}
                  onChange={(e) => setFormData({ ...formData, orderIndex: parseInt(e.target.value) || 0 })}
                  placeholder="0"
                  min="0"
                  required
                  data-testid="input-order-index"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">{language === 'ar' ? 'الحالة' : 'Status'}</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger data-testid="select-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">{language === 'ar' ? 'نشط' : 'Active'}</SelectItem>
                    <SelectItem value="inactive">{language === 'ar' ? 'غير نشط' : 'Inactive'}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsDialogOpen(false);
                  resetForm();
                }}
                data-testid="button-cancel"
              >
                {language === 'ar' ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button
                type="submit"
                disabled={createLinkMutation.isPending || updateLinkMutation.isPending}
                data-testid="button-submit"
              >
                {createLinkMutation.isPending || updateLinkMutation.isPending
                  ? (language === 'ar' ? 'جاري الحفظ...' : 'Saving...')
                  : editingLink
                  ? (language === 'ar' ? 'تحديث' : 'Update')
                  : (language === 'ar' ? 'إضافة' : 'Add')}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {language === 'ar' ? 'تأكيد الحذف' : 'Confirm Deletion'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {language === 'ar'
                ? 'هل أنت متأكد من حذف هذا الرابط؟ لا يمكن التراجع عن هذا الإجراء.'
                : 'Are you sure you want to delete this social link? This action cannot be undone.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">
              {language === 'ar' ? 'إلغاء' : 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingLinkId && deleteLinkMutation.mutate(deletingLinkId)}
              className="bg-red-600 hover:bg-red-700 text-white"
              data-testid="button-confirm-delete"
            >
              {language === 'ar' ? 'حذف' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
