"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import "@/store/cartStore";
import "@/store/wishlistStore";
import "@/store/sessionStore";
import "@/store/locationStore";
import { restoreSession } from "@/store/authStore";
import { hydrateStores } from "@/store/persist";
import LocationPicker from "./LocationPicker";

const Toaster = dynamic(() => import("@/components/common/Toaster"), { ssr: false });
const ConfirmDialog = dynamic(() => import("@/components/common/ConfirmDialog"), { ssr: false });

export default function AppProviders() {
  useEffect(() => {
    if (hydrateStores()) restoreSession();
  }, []);
  return (
    <>
      <LocationPicker />
      <Toaster />
      <ConfirmDialog />
    </>
  );
}
