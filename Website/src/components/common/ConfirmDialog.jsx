"use client";

import { useCallback } from "react";
import { TriangleAlert } from "lucide-react";
import { useUiStore } from "@/store/uiStore";
import Modal from "./Modal";
import Button from "./Button";

export default function ConfirmDialog() {
  const dialog = useUiStore((s) => s.dialog);
  const cancel = useCallback(() => dialog?.resolve(false), [dialog]);
  if (!dialog) return null;
  const { title, message, confirmLabel = "Confirm", tone = "danger", resolve } = dialog;

  return (
    <Modal
      open
      onClose={cancel}
      title={title}
      footer={
        <>
          <Button variant="outline" className="flex-1" onClick={cancel}>Cancel</Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} className="flex-1" onClick={() => resolve(true)}>{confirmLabel}</Button>
        </>
      }
    >
      <div className="flex gap-4">
        <div className={`grid size-11 shrink-0 place-items-center rounded-full ${tone === "danger" ? "bg-red-50 text-red-600" : "bg-mint text-primary"}`}>
          <TriangleAlert className="size-5" aria-hidden />
        </div>
        <p className="self-center text-sm leading-relaxed text-muted-strong">{message}</p>
      </div>
    </Modal>
  );
}
