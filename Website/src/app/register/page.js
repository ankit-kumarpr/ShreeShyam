import AuthShell from "@/views/Auth/AuthShell";
import RegisterForm from "@/views/Auth/RegisterForm";

export const metadata = { title: "Register" };

export default function Page() {
  return (
    <AuthShell step={1} title="Create your account" subtitle="Tell us a little about yourself. You'll set a password next.">
      <RegisterForm />
    </AuthShell>
  );
}
