import { Switch, Route, useLocation, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AppSidebar } from "@/components/AppSidebar";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/lib/i18n";
import { AuthProvider, useAuth } from "@/lib/auth";
import { memo, useEffect } from "react";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Sections from "@/pages/Sections";
import Services from "@/pages/Services";
import Reports from "@/pages/Reports";
import Forms from "@/pages/Forms";
import FormBuilder from "@/pages/FormBuilder";
import Users from "@/pages/Users";
import Customers from "@/pages/Customers";
import CustomerOrders from "@/pages/CustomerOrders";
import SupportTickets from "@/pages/SupportTickets";
import SocialMediaLinks from "@/pages/SocialMediaLinks";
import Settings from "@/pages/Settings";
import Profile from "@/pages/Profile";
import NotFound from "@/pages/not-found";

const AuthenticatedRoutes = memo(() => {
  return (
    <Switch>
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/sections" component={Sections} />
      <Route path="/services" component={Services} />
      <Route path="/reports" component={Reports} />
      <Route path="/forms" component={Forms} />
      <Route path="/forms/:id/questions" component={FormBuilder} />
      <Route path="/users" component={Users} />
      <Route path="/customers" component={Customers} />
      <Route path="/customer-orders" component={CustomerOrders} />
      <Route path="/support" component={SupportTickets} />
      <Route path="/social-links" component={SocialMediaLinks} />
      <Route path="/settings" component={Settings} />
      <Route path="/profile" component={Profile} />
      <Route component={NotFound} />
    </Switch>
  );
});

AuthenticatedRoutes.displayName = 'AuthenticatedRoutes';

const LayoutHeader = memo(() => {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 px-4 border-b border-border bg-white">
      <SidebarTrigger data-testid="button-sidebar-toggle" />
      <div className="flex items-center gap-2">
        <LanguageToggle />
      </div>
    </header>
  );
});

LayoutHeader.displayName = 'LayoutHeader';

const LayoutShell = memo(({ children }: { children: React.ReactNode }) => {
  const { language } = useLanguage();
  
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <div className="flex h-screen w-full bg-white" dir={language === 'ar' ? 'rtl' : 'ltr'}>
        <AppSidebar />
        <div className="flex flex-col flex-1 overflow-hidden bg-white">
          <LayoutHeader />
          <main className="flex-1 overflow-auto p-4 bg-white">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
});

LayoutShell.displayName = 'LayoutShell';

function AuthenticatedLayout() {
  const { user, isLoading } = useAuth();
  const [location, setLocation] = useLocation();

  // Redirect to dashboard if on root and authenticated
  useEffect(() => {
    if (user && location === '/') {
      setLocation('/dashboard');
    }
  }, [user, location, setLocation]);

  // Show loading state during auth check
  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!user) {
    return <Redirect to="/login" />;
  }

  return (
    <LayoutShell>
      <AuthenticatedRoutes />
    </LayoutShell>
  );
}

function AppContent() {
  return (
    <AuthProvider>
      <Switch>
        <Route path="/login" component={Login} />
        <Route path="/" component={Login} />
        <Route>
          <AuthenticatedLayout />
        </Route>
      </Switch>
      <Toaster />
    </AuthProvider>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <AppContent />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
