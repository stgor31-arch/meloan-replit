import { useStore } from "@/lib/store";
import { logout } from "@/lib/auth-session";
import { getBorrowerDeviceStatus, lockBorrowerDevice } from "@/lib/borrower-device-api";
import { queryClient } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { LogOut } from "lucide-react";
import { Button } from "./ui/button";
import { SafeBackButton } from "@/components/navigation/safe-back-button";
import { MasterNav } from "@/components/navigation/master-nav";
import { BorrowerNav } from "@/components/navigation/borrower-nav";
import { BrandCanvas } from "@/components/brand/brand-canvas";

interface MobileLayoutProps {
  children: React.ReactNode;
  title?: string;
  showBack?: boolean;
}

export function MobileLayout({ children, title, showBack }: MobileLayoutProps) {
  const { currentUserType } = useStore();
  const [location, setLocation] = useLocation();
  const handleLogout = async () => {
    if(currentUserType==="borrower"){
      try{const status=await getBorrowerDeviceStatus();if(status.enabled){await lockBorrowerDevice();queryClient.clear();useStore.getState().resetSession();setLocation("/borrower/login");return;}}catch{queryClient.clear();useStore.getState().resetSession();setLocation("/borrower/login");return;}
    }
    void logout(setLocation);
  };

  return (
    <div className="meloan-shell min-h-screen flex flex-col mx-auto relative">
      <BrandCanvas />
      {/* Header */}
      <header className="meloan-glass-header sticky top-0 z-50 px-4 py-4 h-auto flex flex-col items-start gap-4">
        <div className="w-full flex items-center justify-between">
          <div className="flex items-center gap-2">
            {(showBack || (location !== "/" && location !== "/welcome")) && (
              <SafeBackButton path={location} />
            )}
            {location === "/" ? (
              <div className="flex items-center gap-3">
                  <img
                      src="/logo-shield.png"
                      alt="Meloan"
                      className="h-12 w-12 rounded-[15px] object-contain"
                  />
                  <div className="flex flex-col">
                      <span className="text-3xl font-display font-bold tracking-tight" style={{ color: "#3B9FD9" }}>Meloan</span>
                      <span className="text-xs font-medium tracking-wide -mt-1" style={{ color: "#6BB8E0" }}>simple agreements</span>
                  </div>
              </div>
            ) : (
              <h1 className="font-display font-semibold text-xl text-foreground">{title}</h1>
            )}
          </div>

          {currentUserType && (
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              className="rounded-full text-muted-foreground hover:text-primary"
            >
              <LogOut className="w-5 h-5" />
            </Button>
          )}
        </div>

        {location === "/" && (
          <p className="text-sm font-medium text-gray-600 leading-relaxed max-w-[300px] px-1">
            Контролируйте частные займы, платежи и расписки в одном приложении
          </p>
        )}
      </header>

      {/* Content */}
      <main className="meloan-content flex-1 p-4 pb-32">
        {children}
      </main>

      {currentUserType === "master" && (
        <MasterNav location={location} />
      )}
      {currentUserType === "borrower" && location !== "/borrower/login" && location !== "/borrower/device/setup" && !location.startsWith("/invite/") && (
        <BorrowerNav location={location} />
      )}
    </div>
  );
}
