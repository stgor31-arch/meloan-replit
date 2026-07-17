import { MobileLayout } from "@/components/layout";
import { useStore, translations } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { PhoneInput } from "@/components/ui/input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForm, Controller } from "react-hook-form";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { Search, Loader2 } from "lucide-react";
import { useState } from "react";
import { lookupInvitationCode } from "@/lib/api";

export default function BorrowerLogin() {
  const { setBorrowerPhone, setCurrentBorrowerLoanId, setCurrentUser } = useStore();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const t = translations;
  const [isSearching, setIsSearching] = useState(false);

  const form = useForm({
    defaultValues: {
      phone: "+7",
      code: "",
    }
  });

  const onSubmit = async (data: { phone: string; code: string }) => {
    setIsSearching(true);
    try {
      const result = await lookupInvitationCode(data.phone, data.code);
      setBorrowerPhone(data.phone);
      setCurrentBorrowerLoanId(result.loan.id);
      setCurrentUser("borrower");
      setLocation("/borrower/overview");
    } catch {
      toast({
        variant: "destructive",
        title: t.no_loan_found,
        description: "Заём не найден. Пожалуйста, убедитесь, что ввели тот же номер, который указал Кредитор."
      });
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <MobileLayout title={t.borrower}>
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-display font-bold">{t.enter_phone}</h2>
          <p className="text-muted-foreground text-sm">
            Введите телефон и резервный код из приглашения кредитора.
          </p>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="w-full space-y-6">
          <div className="space-y-2">
            <Label htmlFor="phone">{t.email_phone}</Label>
            <Controller
              name="phone"
              control={form.control}
              rules={{ required: true }}
              render={({ field }) => (
                <PhoneInput 
                  id="phone" 
                  data-testid="input-borrower-phone"
                  value={field.value}
                  onChange={field.onChange}
                  className="rounded-xl h-14 text-2xl text-center" 
                  autoFocus
                />
              )}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="code">Код приглашения</Label>
            <Input
              id="code"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              className="h-14 rounded-xl text-center text-2xl tracking-[0.4em]"
              {...form.register("code", {
                required: true,
                pattern: /^\d{6}$/,
              })}
            />
          </div>

          <Button data-testid="button-find-loan" type="submit" className="w-full h-14 rounded-2xl text-lg gap-2" disabled={isSearching}>
            {isSearching ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
            {t.find_loan}
          </Button>
        </form>
      </div>
    </MobileLayout>
  );
}
