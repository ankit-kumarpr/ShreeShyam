"use client";

import { UserRound } from "lucide-react";
import { useHydrated } from "@/hooks/useUi";
import { ROUTES } from "@/routes/paths";
import { useAuthStore } from "@/store/authStore";
import Button from "./Button";
import EmptyState from "./EmptyState";
import PageHeader from "./PageHeader";
import { ListSkeleton } from "./Skeleton";

// Renders children only for a signed-in customer.
export default function AuthGate({ title, text = "Log in to sync your cart and wishlist and place orders.", next, children }) {
  const hydrated = useHydrated();
  const user = useAuthStore((s) => s.user);
  const pending = useAuthStore((s) => s.pendingSetup);
  const expired = useAuthStore((s) => s.expired);

  if (!hydrated) return <div className="container-x py-8"><ListSkeleton /></div>;
  if (user) return children;

  return (
    <div className="container-x py-8">
      <PageHeader title={title} crumbs={[{ label: title }]} />
      {pending && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-mint p-4">
          <div className="min-w-0">
            <p className="text-sm font-bold">Finish setting up your account</p>
            <p className="truncate text-xs text-muted-strong">{pending.email} · {pending.customerId}</p>
          </div>
          <Button href={ROUTES.setPassword} size="sm">Set Password</Button>
        </div>
      )}
      <EmptyState icon={UserRound} title="Guest Shopper" text={expired ? "Your session expired. Log in again to continue." : text}>
        <Button href={next ? ROUTES.loginThen(next) : ROUTES.login}>Log In</Button>
        <Button href={ROUTES.register} variant="outline">Register</Button>
      </EmptyState>
    </div>
  );
}
