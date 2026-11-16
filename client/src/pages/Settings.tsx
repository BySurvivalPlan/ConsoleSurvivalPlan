import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n";
import { useLanguage } from "@/lib/i18n";
import { Switch } from "@/components/ui/switch";

export default function Settings() {
  const { t } = useTranslation();
  const { language, setLanguage } = useLanguage();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-foreground">{t('settings')}</h1>

      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle>{language === 'ar' ? 'معلومات الشركة' : 'Company Information'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="companyName">{t('company_name')}</Label>
              <Input id="companyName" placeholder="Company Name" defaultValue="Employees Forms App" data-testid="input-company-name" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contactEmail">{t('email')}</Label>
              <Input id="contactEmail" type="email" placeholder="contact@company.com" data-testid="input-contact-email" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contactPhone">{t('phone')}</Label>
              <Input id="contactPhone" type="tel" placeholder="+1234567890" data-testid="input-contact-phone" />
            </div>
            <Button data-testid="button-save-company">{language === 'ar' ? 'حفظ التغييرات' : 'Save Changes'}</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{language === 'ar' ? 'المظهر' : 'Appearance'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>{t('language')}</Label>
              <div className="flex items-center gap-2">
                <span className="text-sm">{t('english')}</span>
                <Switch
                  checked={language === 'ar'}
                  onCheckedChange={(checked) => setLanguage(checked ? 'ar' : 'en')}
                  data-testid="switch-language"
                />
                <span className="text-sm font-arabic">{t('arabic')}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{language === 'ar' ? 'إعدادات API' : 'API Configuration'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="apiUrl">API Base URL</Label>
              <Input id="apiUrl" placeholder="https://api.company.com" data-testid="input-api-url" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="apiKey">API Key</Label>
              <Input id="apiKey" type="password" placeholder="••••••••••••" data-testid="input-api-key" />
            </div>
            <Button data-testid="button-save-api">{language === 'ar' ? 'حفظ إعدادات API' : 'Save API Settings'}</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
