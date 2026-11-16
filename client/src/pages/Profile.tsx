import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useTranslation } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { Upload } from "lucide-react";

export default function Profile() {
  const { t, language } = useTranslation();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-foreground">{t('profile')}</h1>

      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>{language === 'ar' ? 'معلومات الملف' : 'Profile Information'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center gap-6">
              <Avatar className="h-20 w-20">
                <AvatarImage src="" />
                <AvatarFallback>AD</AvatarFallback>
              </Avatar>
              <div>
                <Button variant="outline" size="sm" data-testid="button-upload-avatar">
                  <Upload className="h-4 w-4 mr-2" />
                  {language === 'ar' ? 'رفع صورة' : 'Upload Photo'}
                </Button>
              </div>
            </div>

            <div className="grid gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">{t('name')}</Label>
                <Input id="name" defaultValue="Admin User" data-testid="input-profile-name" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">{t('email')}</Label>
                <Input id="email" type="email" defaultValue="admin@company.com" data-testid="input-profile-email" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">{t('phone')}</Label>
                <Input id="phone" type="tel" defaultValue="+1234567890" data-testid="input-profile-phone" />
              </div>
              <div className="space-y-2">
                <Label>{t('role')}</Label>
                <div>
                  <Badge className="bg-primary/10 text-primary">
                    {t('admin')}
                  </Badge>
                </div>
              </div>
            </div>

            <Button data-testid="button-save-profile">{language === 'ar' ? 'حفظ التغييرات' : 'Save Changes'}</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{language === 'ar' ? 'تغيير كلمة المرور' : 'Change Password'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">{language === 'ar' ? 'كلمة المرور الحالية' : 'Current Password'}</Label>
              <Input id="currentPassword" type="password" data-testid="input-current-password" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">{language === 'ar' ? 'كلمة المرور الجديدة' : 'New Password'}</Label>
              <Input id="newPassword" type="password" data-testid="input-new-password" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">{language === 'ar' ? 'تأكيد كلمة المرور' : 'Confirm New Password'}</Label>
              <Input id="confirmPassword" type="password" data-testid="input-confirm-password" />
            </div>
            <Button data-testid="button-change-password">{language === 'ar' ? 'تغيير كلمة المرور' : 'Change Password'}</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{language === 'ar' ? 'تفاصيل الحساب' : 'Account Details'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Account ID</span>
              <span className="text-sm font-medium">USR-001</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Member Since</span>
              <span className="text-sm font-medium">January 2025</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Last Login</span>
              <span className="text-sm font-medium">Today at 10:30 AM</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
