"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Check, Circle } from "lucide-react";
import Button from "@/components/common/Button";
import { Input } from "@/components/forms/Field";
import FormAlert from "@/components/forms/FormAlert";
import { useForm } from "@/hooks/useForm";
import { useHydrated } from "@/hooks/useUi";
import { ROUTES } from "@/routes/paths";
import { finishPasswordSetup, useAuthStore } from "@/store/authStore";
import { toast } from "@/store/uiStore";
import { cn } from "@/utils/format";
import { PASSWORD_RULES, rules } from "@/utils/validation";

const schema = { password: rules.password, confirmPassword: rules.confirmPassword };

export default function SetPasswordForm() {
  const router = useRouter();
  const hydrated = useHydrated();
  const account = useAuthStore((s) => s.pendingSetup);
  const { values, field, handleSubmit, submitting, formError, reset } = useForm({ password: "", confirmPassword: "" }, schema);

  useEffect(() => {
    if (!hydrated || account) return;
    const { isLoggedIn, activatedEmail } = useAuthStore.getState();
    router.replace(isLoggedIn ? ROUTES.home : activatedEmail ? ROUTES.login : ROUTES.register);
  }, [hydrated, account, router]);

  if (!hydrated || !account) return <div className="skeleton h-64" role="status" aria-label="Loading" />;

  const submit = handleSubmit(async (v) => {
    try {
      await finishPasswordSetup(v);
      reset();
      toast("Password set successfully. Please log in.");
    } catch (error) {
      if (error.code !== "SETUP_TOKEN_INVALID") throw error;
      toast(error.message, { type: "error" });
    }
  });

  return (
    <form noValidate className="space-y-4" onSubmit={submit}>
      <div className="flex items-center justify-between gap-3 rounded-xl bg-mint px-4 py-3">
        <div className="min-w-0">
          <p className="truncate font-bold">{account.name}</p>
          <p className="truncate text-xs text-muted-strong">{account.email}</p>
        </div>
        <span className="shrink-0 text-xs font-extrabold text-primary">{account.customerId}</span>
      </div>
      <FormAlert message={formError} />
      <input type="email" name="username" autoComplete="username" value={account.email} readOnly hidden />
      <Input label="Password" type="password" autoComplete="new-password" placeholder="Create a password" {...field("password")} />
      <ul className="space-y-1.5">
        {PASSWORD_RULES.map(({ label, test }) => {
          const met = test(values.password);
          const Icon = met ? Check : Circle;
          return (
            <li key={label} className={cn("flex items-center gap-2 text-xs font-medium", met ? "text-primary" : "text-muted-strong")}>
              <Icon className="size-3.5" aria-hidden /> {label}
              <span className="sr-only">{met ? "(met)" : "(not met)"}</span>
            </li>
          );
        })}
      </ul>
      <Input label="Confirm Password" type="password" autoComplete="new-password" placeholder="Re-enter your password" {...field("confirmPassword")} />
      <Button type="submit" size="lg" block loading={submitting}>Set Password</Button>
    </form>
  );
}
