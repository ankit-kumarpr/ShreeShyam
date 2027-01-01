"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import { ROUTES } from "@/routes/paths";

export default function Error({ error, retry }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="container-x py-12">
      <EmptyState icon={TriangleAlert} tone="error" title="Something went wrong" text="This page couldn't be displayed. Please try again.">
        <Button onClick={retry}>Try Again</Button>
        <Button href={ROUTES.home} variant="outline">Back to Home</Button>
      </EmptyState>
    </div>
  );
}
