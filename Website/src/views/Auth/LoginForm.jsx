"use client";

import { useEffect } from "react";
import Button from "@/components/common/Button";
import { Input } from "@/components/forms/Field";
import FormAlert from "@/components/forms/FormAlert";
import { useForm } from "@/hooks/useForm";
import { ROUTES } from "@/routes/paths";
import { signIn, useAuthStore } from "@/store/authStore";
import { toast } from "@/store/uiStore";
import { rules } from "@/utils/validation";
import { AuthFooter, useRedirectIfSignedIn } from "./shared";

const schema = { email: rules.email, password: rules.loginPassword };

export default function LoginForm() {
  useRedirectIfSignedIn();
  const activatedEmail = useAuthStore((s) => s.activatedEmail);
  const expired = useAuthStore((s) => s.expired);
  const { field, setValue, handleSubmit, submitting, formError } = useForm({ email: activatedEmail, password: "" }, schema);

  useEffect(() => {
    if (activatedEmail) setValue("email", activatedEmail);
  }, [activatedEmail, setValue]);

  const submit = handleSubmit(async (values) => {
    const { user, synced } = await signIn(values);
    setValue("password", "");
    if (synced) toast(`Welcome, ${user.name.split(" ")[0]}!`);
    else toast("Logged in, but some saved items could not be synced. Retry from Cart or Wishlist.", { type: "error" });
  });

  return (
    <>
      <form noValidate className="space-y-4" onSubmit={submit}>
        {!formError && activatedEmail && <FormAlert tone="success" message="Your account is active. Log in with your new password." />}
        {!formError && !activatedEmail && expired && <FormAlert message="Your session has expired. Please log in again." />}
        <FormAlert message={formError} />
        <Input label="Email Address" type="email" autoComplete="email" placeholder="you@email.com" {...field("email")} />
        <Input label="Password" type="password" autoComplete="current-password" placeholder="Enter your password" {...field("password")} />
        <Button type="submit" size="lg" block loading={submitting}>Log In</Button>
      </form>
      <AuthFooter text="New here?" href={ROUTES.register} label="Create account" />
    </>
  );
}
