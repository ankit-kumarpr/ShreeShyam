import AuthShell from "@/views/Auth/AuthShell";
import LoginForm from "@/views/Auth/LoginForm";

export const metadata = { title: "Login" };

export default function Page() {
  return (
    <AuthShell title="Welcome back" subtitle="Log in to keep your cart and wishlist on every device.">
      <LoginForm />
    </AuthShell>
  );
}
