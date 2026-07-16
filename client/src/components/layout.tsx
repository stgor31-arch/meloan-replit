import { useStore } from "@/lib/store";
import { logout } from "@/lib/auth-session";
import { useLocation } from "wouter";
import { LogOut } from "lucide-react";
import { Button } from "./ui/button";
import { SafeBackButton } from "@/components/navigation/safe-back-button";
import { MasterNav } from "@/components/navigation/master-nav";
import { BorrowerNav } from "@/components/navigation/borrower-nav";

interface MobileLayoutProps {
  children: React.ReactNode;
  title?: string;
  showBack?: boolean;
}

export function MobileLayout({ children, title, showBack }: MobileLayoutProps) {
  const { currentUserType } = useStore();
  const [location, setLocation] = useLocation();
  const handleLogout = () => {
    void logout(setLocation);
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col max-w-md mx-auto relative shadow-2xl border-x border-gray-100">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white border-b border-border px-4 py-4 h-auto flex flex-col items-start gap-4">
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
                      className="h-12 w-auto object-contain"
                  />
                  <div className="flex flex-col">
                      <span className="text-3xl font-display font-bold tracking-tight" style={{ color: "#3B9FD9" }}>Meloan</span>
                      <span className="text-xs font-medium tracking-wide -mt-1" style={{ color: "#6BB8E0" }}>simple agreements</span>
                  </div>
              </div>
            ) : (
              <h1 className="font-display font-bold text-lg text-gray-900">{title}</h1>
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
      <main className="flex-1 overflow-y-auto p-4 pb-32">
        {children}
      </main>

      {currentUserType === "master" && (
        <MasterNav location={location} />
      )}
      {currentUserType === "borrower" && location !== "/borrower/login" && (
        <BorrowerNav location={location} />
      )}
    </div>
  );
}
