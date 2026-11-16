import { useState } from "react";
import { Plus, Edit, Trash2, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/use-permissions";
import type { User } from "@shared/schema";
import { useLanguage } from "@/lib/i18n";
import { PageToolbar, toolbarInputClassName, toolbarSelectClassName } from "@/components/PageToolbar";

type UserWithoutPassword = Omit<User, 'password'>;

export default function Users() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { toast } = useToast();
  const { can } = usePermissions();
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserWithoutPassword | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    name: "",
    email: "",
    phone: "",
    role: "technician",
    status: "active",
  });

  const { data: users, isLoading } = useQuery<UserWithoutPassword[]>({
    queryKey: ["/api/users"],
  });

  const createUserMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return await apiRequest("POST", "/api/users", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: language === 'ar' ? "تم الإنشاء بنجاح" : "Success",
        description: language === 'ar' ? "تم إضافة المستخدم بنجاح" : "User added successfully",
      });
      resetForm();
      setIsDialogOpen(false);
    },
    onError: (error: any) => {
      console.error("Create user error:", error);
      const errorMessage = error?.message || (language === 'ar' ? "فشل في إضافة المستخدم" : "Failed to add user");
      toast({
        title: language === 'ar' ? "خطأ" : "Error",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const updateUserMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<typeof formData> }) => {
      return await apiRequest("PUT", `/api/users/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: language === 'ar' ? "تم التحديث بنجاح" : "Success",
        description: language === 'ar' ? "تم تحديث المستخدم بنجاح" : "User updated successfully",
      });
      resetForm();
      setIsDialogOpen(false);
    },
    onError: () => {
      toast({
        title: language === 'ar' ? "خطأ" : "Error",
        description: language === 'ar' ? "فشل في تحديث المستخدم" : "Failed to update user",
        variant: "destructive",
      });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: language === 'ar' ? "تم الحذف بنجاح" : "Success",
        description: language === 'ar' ? "تم حذف المستخدم بنجاح" : "User deleted successfully",
      });
      setDeletingUserId(null);
    },
    onError: () => {
      toast({
        title: language === 'ar' ? "خطأ" : "Error",
        description: language === 'ar' ? "فشل في حذف المستخدم" : "Failed to delete user",
        variant: "destructive",
      });
      setDeletingUserId(null);
    },
  });

  const resetForm = () => {
    setFormData({
      username: "",
      password: "",
      name: "",
      email: "",
      phone: "",
      role: "technician",
      status: "active",
    });
    setEditingUser(null);
  };

  const handleAddUser = () => {
    resetForm();
    setIsDialogOpen(true);
  };

  const handleEditUser = (user: UserWithoutPassword) => {
    setEditingUser(user);
    setFormData({
      username: user.username,
      password: "",
      name: user.name,
      email: user.email || "",
      phone: user.phone || "",
      role: user.role,
      status: user.status,
    });
    setIsDialogOpen(true);
  };

  const handleDeleteUser = (userId: string) => {
    setDeletingUserId(userId);
  };

  const confirmDelete = () => {
    if (deletingUserId) {
      deleteUserMutation.mutate(deletingUserId);
    }
  };

  const handleSubmit = () => {
    if (editingUser) {
      // If password is empty, don't include it in the update
      const updateData = formData.password 
        ? formData 
        : { ...formData, password: undefined };
      updateUserMutation.mutate({ id: editingUser.id, data: updateData });
    } else {
      createUserMutation.mutate(formData);
    }
  };

  const filteredUsers = users?.filter((user) => {
    const matchesSearch = user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         user.username.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === "all" || user.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const getRoleBadge = (role: string) => {
    const variants = {
      admin: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400',
      manager: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
      technician: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
    };
    return variants[role as keyof typeof variants] || variants.technician;
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      active: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
      blocked: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
    };
    return variants[status as keyof typeof variants] || variants.active;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-foreground">{t('users')}</h1>
        {can('createUsers') && (
          <Button onClick={handleAddUser} data-testid="button-add-user" size="lg">
            <Plus className="h-4 w-4 mr-2" />
            {t('add_user')}
          </Button>
        )}
      </div>

      <PageToolbar>
        <Input
          placeholder={t('search')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className={toolbarInputClassName}
          data-testid="input-search-users"
        />
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className={toolbarSelectClassName} data-testid="select-filter-role">
            <SelectValue placeholder={language === 'ar' ? "تصفية حسب الدور" : "Filter by role"} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{language === 'ar' ? "جميع الأدوار" : "All Roles"}</SelectItem>
            <SelectItem value="admin">{t('admin')}</SelectItem>
            <SelectItem value="manager">{t('manager')}</SelectItem>
            <SelectItem value="technician">{t('technician')}</SelectItem>
          </SelectContent>
        </Select>
      </PageToolbar>

      <Card>
        <CardHeader>
          <CardTitle>{t('users')}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
              <p className="text-muted-foreground">{language === 'ar' ? "جاري التحميل..." : "Loading..."}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-100">
                  <tr className="border-b border-border bg-gray-100">
                    <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">{t('name')}</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">{language === 'ar' ? "اسم المستخدم" : "Username"}</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">{t('email')}</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">{t('phone')}</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">{t('role')}</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">{t('status')}</th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-muted-foreground bg-gray-100">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers && filteredUsers.length > 0 ? (
                    filteredUsers.map((user) => (
                      <tr key={user.id} className="border-b border-border hover-elevate" data-testid={`row-user-${user.id}`}>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <Avatar>
                              <AvatarImage src={user.imageUrl || ""} />
                              <AvatarFallback>{user.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                            </Avatar>
                            <span className="text-sm font-medium">{user.name}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-sm">{user.username}</td>
                        <td className="py-3 px-4 text-sm">{user.email || '-'}</td>
                        <td className="py-3 px-4 text-sm">{user.phone || '-'}</td>
                        <td className="py-3 px-4">
                          <Badge className={getRoleBadge(user.role)}>
                            {t(user.role)}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          <Badge className={getStatusBadge(user.status)}>
                            {user.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4">
                          {(can('editUsers') || can('deleteUsers')) ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="icon"
                                  className="h-9 w-9"
                                  data-testid={`button-actions-${user.id}`}
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align={language === 'ar' ? 'start' : 'end'}>
                                {can('editUsers') && (
                                  <DropdownMenuItem
                                    onClick={() => handleEditUser(user)}
                                    data-testid={`button-edit-${user.id}`}
                                    className="cursor-pointer"
                                  >
                                    <Edit className="h-4 w-4 mr-2" />
                                    {t('edit')}
                                  </DropdownMenuItem>
                                )}
                                {can('deleteUsers') && (
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteUser(user.id)}
                                    data-testid={`button-delete-${user.id}`}
                                    className="cursor-pointer text-destructive focus:text-destructive"
                                  >
                                    <Trash2 className="h-4 w-4 mr-2" />
                                    {t('delete')}
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : (
                            <span className="text-xs text-muted-foreground px-2">
                              {language === 'ar' ? "عرض فقط" : "View only"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-muted-foreground">
                        {language === 'ar' ? "لا توجد مستخدمين" : "No users found"}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit User Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {editingUser 
                ? (language === 'ar' ? "تعديل المستخدم" : "Edit User")
                : (language === 'ar' ? "إضافة مستخدم جديد" : "Add New User")
              }
            </DialogTitle>
            <DialogDescription>
              {language === 'ar' 
                ? "أدخل معلومات المستخدم وحدد الدور والصلاحيات" 
                : "Enter user information and set role and permissions"
              }
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="username">
                  {language === 'ar' ? "اسم المستخدم" : "Username"} *
                </Label>
                <Input
                  id="username"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder={language === 'ar' ? "اسم المستخدم" : "Username"}
                  data-testid="input-username"
                  disabled={!!editingUser}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="name">
                  {language === 'ar' ? "الاسم الكامل" : "Full Name"} *
                </Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder={language === 'ar' ? "الاسم الكامل" : "Full Name"}
                  data-testid="input-name"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">
                {language === 'ar' ? "كلمة المرور" : "Password"} {editingUser ? "(اتركها فارغة إذا لم تكن تريد التغيير)" : "*"}
              </Label>
              <Input
                id="password"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder={language === 'ar' ? "كلمة المرور" : "Password"}
                data-testid="input-password"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">
                  {language === 'ar' ? "البريد الإلكتروني" : "Email"}
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder={language === 'ar' ? "البريد الإلكتروني" : "Email"}
                  data-testid="input-email"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">
                  {language === 'ar' ? "رقم الهاتف" : "Phone"}
                </Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder={language === 'ar' ? "رقم الهاتف" : "Phone"}
                  data-testid="input-phone"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="role">
                  {language === 'ar' ? "الدور" : "Role"} *
                </Label>
                <Select
                  value={formData.role}
                  onValueChange={(value) => setFormData({ ...formData, role: value })}
                >
                  <SelectTrigger id="role" data-testid="select-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">{t('admin')}</SelectItem>
                    <SelectItem value="manager">{t('manager')}</SelectItem>
                    <SelectItem value="technician">{t('technician')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="status">
                  {language === 'ar' ? "الحالة" : "Status"} *
                </Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({ ...formData, status: value })}
                >
                  <SelectTrigger id="status" data-testid="select-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">{language === 'ar' ? "نشط" : "Active"}</SelectItem>
                    <SelectItem value="blocked">{language === 'ar' ? "محظور" : "Blocked"}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                resetForm();
                setIsDialogOpen(false);
              }}
              data-testid="button-cancel"
            >
              {language === 'ar' ? "إلغاء" : "Cancel"}
            </Button>
            <Button 
              onClick={handleSubmit}
              disabled={createUserMutation.isPending || updateUserMutation.isPending}
              data-testid="button-save-user"
            >
              {createUserMutation.isPending || updateUserMutation.isPending
                ? (language === 'ar' ? "جاري الحفظ..." : "Saving...")
                : (language === 'ar' ? "حفظ" : "Save")
              }
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deletingUserId} onOpenChange={() => setDeletingUserId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {language === 'ar' ? "تأكيد الحذف" : "Confirm Deletion"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {language === 'ar'
                ? "هل أنت متأكد من حذف هذا المستخدم؟ لا يمكن التراجع عن هذا الإجراء."
                : "Are you sure you want to delete this user? This action cannot be undone."
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">
              {language === 'ar' ? "إلغاء" : "Cancel"}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {language === 'ar' ? "حذف" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
