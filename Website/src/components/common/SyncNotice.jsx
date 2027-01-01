"use client";

import { useState } from "react";
import { retryCustomerSync, useSyncStore } from "@/store/customerSync";
import Button from "./Button";

export default function SyncNotice() {
  const error = useSyncStore((s) => s.error);
  const [busy, setBusy] = useState(false);
  if (!error) return null;
  const retry = async () => {
    setBusy(true);
    await retryCustomerSync();
    setBusy(false);
  };
  return (
    <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <p>Couldn&apos;t sync with your account.</p>
      <Button size="sm" variant="outline" loading={busy} onClick={retry}>Retry</Button>
    </div>
  );
}
