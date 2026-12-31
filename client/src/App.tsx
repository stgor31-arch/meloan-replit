import { Switch, Route, useLocation } from "wouter";
import { useEffect } from "react";
import { updatePublicMetadata } from "./lib/public-seo";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Welcome from "@/pages/welcome";
import MasterDashboard from "@/pages/master/dashboard";
import MasterCreateLoan from "@/pages/master/create-loan";
import MasterProfile from "@/pages/master/profile";
import MasterLoanDetails from "@/pages/master/loan-details";
import MasterLoans from "@/pages/master/loans";
import MasterDocuments from "@/pages/master/documents";
import MasterSettings from "@/pages/master/settings";
import MasterSecurity from "@/pages/master/security";
import BorrowerLogin from "@/pages/borrower/login";
import BorrowerDeviceSetup from "@/pages/borrower/device-setup";
import { BorrowerAccessBoundary } from "@/components/borrower-access-boundary";
import { useStore } from "@/lib/store";
import BorrowerInvite from "@/pages/borrower/invite";
import BorrowerOverview from "@/pages/borrower/overview";
import BorrowerPayments from "@/pages/borrower/payments";
import BorrowerDocuments from "@/pages/borrower/documents";
import LoginPage from "@/pages/login";
import SupportPage from "@/pages/support";
import TermsPage from "@/pages/legal/terms";
import PrivacyPage from "@/pages/legal/privacy";
import PersonalDataConsentPage from "@/pages/legal/personal-data-consent";
import ElectronicInteractionPage from "@/pages/legal/electronic-interaction";
import DataRetentionPage from "@/pages/legal/data-retention";
import CookiesPage from "@/pages/legal/cookies";
import SupportPolicyPage from "@/pages/legal/support-policy";
import ServiceRolePage from "@/pages/legal/service-role";
import { AnimatePresence } from "framer-motion";
import NotificationsPage from "@/pages/notifications";
import NotificationSettingsPage from "@/pages/notification-settings";
import OfflinePage from "@/pages/offline";
import { UpdateBanner } from "@/components/product/update-banner";
import PlansPage from "@/pages/master/plans";
import HowItWorksPage from "@/pages/how-it-works";
import LoanChecklistPage from "@/pages/loan-checklist";
import DemoLoanPage from "@/pages/demo-loan";

function BorrowerOverviewProtected(){ return <BorrowerAccessBoundary><BorrowerOverview/></BorrowerAccessBoundary>; }
function BorrowerPaymentsProtected(){ return <BorrowerAccessBoundary><BorrowerPayments/></BorrowerAccessBoundary>; }
function BorrowerDocumentsProtected(){ return <BorrowerAccessBoundary><BorrowerDocuments/></BorrowerAccessBoundary>; }
function NotificationsProtected(){ const role=useStore(s=>s.currentUserType); return role==="borrower"?<BorrowerAccessBoundary><NotificationsPage/></BorrowerAccessBoundary>:<NotificationsPage/>; }
function NotificationSettingsProtected(){ const role=useStore(s=>s.currentUserType); return role==="borrower"?<BorrowerAccessBoundary><NotificationSettingsPage/></BorrowerAccessBoundary>:<NotificationSettingsPage/>; }

function Router() {
  const [location] = useLocation();
  useEffect(() => { updatePublicMetadata(location); }, [location]);

  return (
    <AnimatePresence mode="wait">
      <Switch location={location} key={location}>
        <Route path="/" component={Welcome} />
        <Route path="/login" component={LoginPage} />
        <Route path="/offline" component={OfflinePage} />
        <Route path="/how-it-works" component={HowItWorksPage} />
        <Route path="/loan-checklist" component={LoanChecklistPage} />
        <Route path="/demo-loan" component={DemoLoanPage} />
        
        {/* Master (Lender) Routes */}
        <Route path="/master/dashboard" component={MasterDashboard} />
        <Route path="/master/create-loan" component={MasterCreateLoan} />
        <Route path="/master/profile" component={MasterProfile} />
        <Route path="/master/loan/:id" component={MasterLoanDetails} />
        <Route path="/master/loans" component={MasterLoans} />
        <Route path="/master/documents" component={MasterDocuments} />
        <Route path="/master/settings" component={MasterSettings} />
        <Route path="/master/security" component={MasterSecurity} />
        <Route path="/master/plans" component={PlansPage} />
        
        {/* Borrower Routes */}
        <Route path="/borrower/login" component={BorrowerLogin} />
        <Route path="/borrower/device/setup" component={BorrowerDeviceSetup} />
        <Route path="/invite/:id" component={BorrowerInvite} />
        <Route path="/borrower/dashboard" component={BorrowerOverviewProtected} />
        <Route path="/borrower/overview" component={BorrowerOverviewProtected} />
        <Route path="/borrower/payments" component={BorrowerPaymentsProtected} />
        <Route path="/borrower/documents" component={BorrowerDocumentsProtected} />
        <Route path="/support" component={SupportPage} />
        <Route path="/notifications" component={NotificationsProtected} />
        <Route path="/notification-settings" component={NotificationSettingsProtected} />
        <Route path="/legal/terms" component={TermsPage} />
        <Route path="/legal/privacy" component={PrivacyPage} />
        <Route path="/legal/personal-data-consent" component={PersonalDataConsentPage} />
        <Route path="/legal/electronic-interaction" component={ElectronicInteractionPage} />
        <Route path="/legal/data-retention" component={DataRetentionPage} />
        <Route path="/legal/cookies" component={CookiesPage} />
        <Route path="/legal/support-policy" component={SupportPolicyPage} />
        <Route path="/legal/service-role" component={ServiceRolePage} />
        
        <Route component={NotFound} />
      </Switch>
    </AnimatePresence>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="min-h-screen bg-background font-sans text-foreground">
          <Router />
          <UpdateBanner />
          <Toaster />
        </div>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
