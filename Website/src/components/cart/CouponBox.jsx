"use client";

import { useState } from "react";
import { Tag, X } from "lucide-react";
import Button from "@/components/common/Button";
import { inputClass } from "@/components/forms/Field";
import { useApi } from "@/hooks/useApi";
import { fetchMyCoupons } from "@/services/couponService";
import { formatAmount } from "@/utils/format";

// `onApply` resolves once the backend accepts the code and throws otherwise.
export default function CouponBox({ coupon, saving, subtotal, onApply, onRemove }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const list = useApi("my-coupons", fetchMyCoupons);
  const coupons = list.data || [];

  if (coupon) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-primary/40 bg-mint px-3.5 py-2.5">
        <Tag className="size-4 shrink-0 text-primary" aria-hidden />
        <p className="min-w-0 flex-1 text-sm">
          <span className="font-extrabold text-primary">{coupon.code}</span>
          <span className="block text-xs text-muted-strong">You save {formatAmount(saving)}</span>
        </p>
        <button type="button" onClick={onRemove} aria-label="Remove coupon" className="grid size-8 place-items-center rounded-full hover:bg-white">
          <X className="size-4" />
        </button>
      </div>
    );
  }

  const apply = async (value) => {
    const next = value.trim().toUpperCase();
    if (!next || busy) return;
    setBusy(next);
    setError("");
    try {
      await onApply(next);
      setCode("");
      setOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <div>
      <form onSubmit={(e) => { e.preventDefault(); apply(code); }} className="flex gap-2">
        <input value={code} maxLength={40} onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(""); }} placeholder="Coupon code" aria-label="Coupon code" autoCapitalize="characters" className={`${inputClass(error)} h-11 min-w-0 flex-1 uppercase`} />
        <Button type="submit" variant="outline" disabled={!code.trim() || Boolean(busy)} loading={Boolean(busy) && busy === code.trim()}>Apply</Button>
      </form>
      {error && <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
      {coupons.length > 0 && (
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="mt-2 text-xs font-bold text-primary hover:underline">
          {open ? "Hide coupons" : `View ${coupons.length} available ${coupons.length === 1 ? "coupon" : "coupons"}`}
        </button>
      )}
      {open && (
        <ul className="mt-2 max-h-60 space-y-2 overflow-y-auto">
          {coupons.map((c) => {
            const short = (c.minOrderAmount || 0) - subtotal;
            return (
              <li key={c.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold">{c.code}</p>
                  <p className="text-xs text-muted-strong">{short > 0 ? `Add ${formatAmount(short)} more to unlock` : c.title}</p>
                </div>
                <Button size="sm" variant="soft" disabled={short > 0 || Boolean(busy)} loading={busy === c.code} onClick={() => apply(c.code)} aria-label={`Apply ${c.code}`}>Apply</Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
