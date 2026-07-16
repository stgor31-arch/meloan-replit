export interface ProfileFormData {
  name: string;
  phone: string;
  birthDate: string;
  passport: string;
  address: string;
  paymentMethod: string;
  sbpPhone: string;
  bankDetails: string;
  paymentComment: string;
}

export type ProfileSection = "basic" | "documents" | "payment";
