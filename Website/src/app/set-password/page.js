import AuthShell from "@/views/Auth/AuthShell";
import SetPasswordForm from "@/views/Auth/SetPasswordForm";

export const metadata = { title: "Set Password", robots: { index: false } };

export default function Page() {
  return (
    <AuthShell step={2} title="Set your password" subtitle="Create a password to activate your account.">
      <SetPasswordForm />
    </AuthShell>
  );
}
