import { 
  LayoutDashboard, 
  FileText, 
  FormInput, 
  Users, 
  UserCircle,
  Settings,
  User,
  LogOut,
  Grid3x3,
  Wrench,
  ShoppingCart,
  Link2,
  LifeBuoy
} from "lucide-react";
import { memo, useMemo } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n";
import { useLocation, Link } from "wouter";
import { usePermissions } from "@/hooks/use-permissions";

const logoImage = "/sp-logo.png";

const activeMenuClass =
  "bg-white text-primary font-medium shadow-sm hover:bg-white hover:text-primary";

const SidebarHeaderContent = memo(() => {
  const { t } = useTranslation();
  return (
    <SidebarHeader className="h-14 shrink-0 justify-center gap-0 px-3 py-0 border-b bg-white">
      <div className="flex items-center gap-3">
        <img src={logoImage} alt="Survival Plan" className="h-8 w-auto object-contain" />
        <div className="leading-tight">
          <h2 className="text-sm font-semibold">{t('admin_panel')}</h2>
          <p className="text-xs text-muted-foreground">{t('employees_forms')}</p>
        </div>
      </div>
    </SidebarHeader>
  );
});

SidebarHeaderContent.displayName = 'SidebarHeaderContent';

export function AppSidebar() {
  const { t, language } = useTranslation();
  const [location, setLocation] = useLocation();
  const { features, user } = usePermissions();

  const allMenuItems = useMemo(() => [
    {
      title: t('dashboard'), 
      icon: LayoutDashboard, 
      url: "/dashboard", 
      testId: "link-dashboard",
      show: features.dashboard
    },
    {
      title: t('sections'), 
      icon: Grid3x3, 
      url: "/sections", 
      testId: "link-sections",
      show: features.sections
    },
    { 
      title: t('services'), 
      icon: Wrench, 
      url: "/services", 
      testId: "link-services",
      show: features.services
    },
    { 
      title: t('reports'), 
      icon: FileText, 
      url: "/reports", 
      testId: "link-reports",
      show: features.reports
    },
    { 
      title: t('forms'), 
      icon: FormInput, 
      url: "/forms", 
      testId: "link-forms",
      show: features.forms
    },
    { 
      title: t('users'), 
      icon: Users, 
      url: "/users", 
      testId: "link-users",
      show: features.users
    },
    { 
      title: t('customers'), 
      icon: UserCircle, 
      url: "/customers", 
      testId: "link-customers",
      show: features.customers
    },
    { 
      title: t('customer_orders'), 
      icon: ShoppingCart, 
      url: "/customer-orders", 
      testId: "link-customer-orders",
      show: features.customerOrders
    },
    { 
      title: t('support'), 
      icon: LifeBuoy, 
      url: "/support", 
      testId: "link-support",
      show: features.supportTickets
    },
    { 
      title: language === 'ar' ? 'روابط التواصل' : 'Social Links', 
      icon: Link2, 
      url: "/social-links", 
      testId: "link-social-links",
      show: true
    },
  ], [t, features, language]);

  const mainMenu = useMemo(() => 
    allMenuItems.filter(item => item.show), 
    [allMenuItems]
  );

  const bottomMenu = useMemo(() => [
    { title: t('settings'), icon: Settings, url: "/settings", testId: "link-settings" },
    { title: t('profile'), icon: User, url: "/profile", testId: "link-profile" },
  ], [t]);

  const handleLogout = () => {
    console.log('Logout triggered');
    setLocation('/login');
  };

  return (
    <Sidebar side={language === 'ar' ? 'right' : 'left'} variant="sidebar">
      <SidebarHeaderContent />
      
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t('dashboard')}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1.5">
              {mainMenu.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={location === item.url}
                      className={location === item.url ? activeMenuClass : ""}
                    >
                      <Link href={item.url} data-testid={item.testId}>
                        <item.icon className="h-5 w-5" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1.5">
              {bottomMenu.map((item) => (
                <SidebarMenuItem key={item.url}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url}
                    className={location === item.url ? activeMenuClass : ""}
                  >
                    <Link href={item.url} data-testid={item.testId}>
                      <item.icon className="h-5 w-5" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-3 border-t">
        <div className="flex items-center gap-3 mb-3">
          <Avatar className="h-9 w-9">
            <AvatarImage src={user?.imageUrl || ""} />
            <AvatarFallback className="bg-primary/10 text-primary font-semibold text-xs">
              {user?.name ? user.name.split(' ').map(n => n[0]).join('').toUpperCase() : 'U'}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">
              {user?.name || 'User'}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {user?.email || user?.username || ''}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-full justify-start"
          onClick={handleLogout}
          data-testid="button-logout"
        >
          <LogOut className="h-4 w-4 ltr:mr-2 rtl:ml-2" />
          {t('logout')}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
