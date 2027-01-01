"use client";

import { useRouter } from "next/navigation";
import Button from "@/components/common/Button";
import { Input } from "@/components/forms/Field";
import FormAlert from "@/components/forms/FormAlert";
import { useForm } from "@/hooks/useForm";
import { ROUTES } from "@/routes/paths";
import { signUp } from "@/store/authStore";
import { toast } from "@/store/uiStore";
import { ACCOUNT_CODE_FIELDS, digitsOnly, rules } from "@/utils/validation";
import { AuthFooter, useRedirectIfSignedIn } from "./shared";

const schema = { name: rules.name, phone: rules.phone, email: rules.email };

export default function RegisterForm() {
  const router = useRouter();
  useRedirectIfSignedIn();
  const { field, handleSubmit, submitting, formError, reset } = useForm({ name: "", phone: "", email: "" }, schema);

  const submit = handleSubmit(async (values) => {
    const { customerId } = await signUp(values);
    toast(`Registered successfully. Your Customer ID is ${customerId}.`);
    reset();
    router.replace(ROUTES.setPassword);
  }, ACCOUNT_CODE_FIELDS);

  return (
    <>
      <form noValidate className="space-y-4" onSubmit={submit}>
        <FormAlert message={formError} />
        <Input label="Full Name" autoComplete="name" maxLength={80} placeholder="Enter your full name" {...field("name")} />
        <Input label="Phone Number" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} placeholder="10-digit mobile number" {...field("phone", digitsOnly)} />
        <Input label="Email Address" type="email" autoComplete="email" placeholder="you@email.com" {...field("email")} />
        <Button type="submit" size="lg" block loading={submitting}>Create Account</Button>
      </form>
      <AuthFooter text="Already have an account?" href={ROUTES.login} label="Log in" />
    </>
  );
}
