"use client";

import { ArrowRight } from "lucide-react";
import Button from "@/components/common/Button";
import { ROUTES } from "@/routes/paths";
import { useAuthStore } from "@/store/authStore";

export default function CheckoutGate({ blocker, sync }) {
  const signedIn = useAuthStore((s) => s.isLoggedIn);
  if (sync.checking) return <Button size="lg" block loading>Checking availability</Button>;
  if (sync.error) {
    return (
      <div className="space-y-3">
        <p role="alert" className="text-sm text-red-600">Couldn&apos;t check availability. Please try again.</p>
        <Button size="lg" block onClick={sync.retry}>Try Again</Button>
      </div>
    );
  }
  if (blocker) {
    return (
      <div className="space-y-3">
        <p role="status" className="text-sm text-red-600">{blocker}</p>
        <Button size="lg" block disabled>Proceed to Checkout</Button>
      </div>
    );
  }
  return (
    <Button href={signedIn ? ROUTES.checkout : ROUTES.loginThen(ROUTES.checkout)} size="lg" block>
      {signedIn ? "Proceed to Checkout" : "Log In to Checkout"} <ArrowRight className="size-4" aria-hidden />
    </Button>
  );
}
