import React, { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { MobileLayout } from "@/components/layout";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { getMyProfile, saveProfileSection } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { ProfileWizard } from "./profile/profile-wizard";
import type { ProfileFormData, ProfileSection } from "./profile/types";

function getInitialData(profile: any): ProfileFormData {
  return {
    name: profile?.name ?? "",
    phone: profile?.phone ?? "+7",
    birthDate: profile?.birthDate ?? "",
    passport: profile?.passport ?? "",
    address: profile?.address ?? "",
    paymentMethod: profile?.paymentMethod ?? "sbp",
    sbpPhone: profile?.sbpPhone ?? profile?.phone ?? "+7",
    bankDetails: profile?.bankDetails ?? profile?.paymentInfo ?? "",
    paymentComment: profile?.paymentComment ?? "",
  };
}

function getSectionPayload(section: ProfileSection, data: ProfileFormData) {
  if (section === "basic") {
    return {
      name: data.name,
      phone: data.phone,
      birthDate: data.birthDate,
    };
  }
  if (section === "documents") {
    return {
      passport: data.passport,
      address: data.address,
    };
  }
  return {
    paymentMethod: data.paymentMethod,
    sbpPhone: data.sbpPhone,
    bankDetails: data.bankDetails,
    paymentComment: data.paymentComment,
  };
}

export default function MasterProfile() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      setLocation("/login");
    }
  }, [authLoading, isAuthenticated, setLocation]);

  const { data: profile, isLoading } = useQuery({
    queryKey: ["/api/my-profile"],
    queryFn: getMyProfile,
    enabled: isAuthenticated,
  });

  if (isLoading || authLoading) {
    return (
      <MobileLayout title="Профиль" showBack>
        <div className="flex h-[50vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </MobileLayout>
    );
  }

  const handleSave = async (
    section: ProfileSection,
    data: ProfileFormData,
  ) => {
    await saveProfileSection(section, getSectionPayload(section, data));
    await queryClient.invalidateQueries({ queryKey: ["/api/my-profile"] });
    toast({
      title: "Раздел профиля сохранён",
      description:
        section === "payment"
          ? "Профиль готов к созданию займа."
          : "Можно перейти к следующему шагу.",
    });
    if (section === "payment") {
      setLocation("/master/dashboard");
    }
  };

  return (
    <MobileLayout title="Профиль" showBack>
      <ProfileWizard
        key={profile?.id ?? "new-profile"}
        initialData={getInitialData(profile)}
        onSave={handleSave}
      />
    </MobileLayout>
  );
}
