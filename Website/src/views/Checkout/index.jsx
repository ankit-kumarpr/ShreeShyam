"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Banknote, CirclePlus, CreditCard, LoaderCircle, Pencil, ShieldCheck, ShoppingBag } from "lucide-react";
import AuthGate from "@/components/common/AuthGate";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import PageHeader from "@/components/common/PageHeader";
import { ListSkeleton } from "@/components/common/Skeleton";
import BillSummary from "@/components/cart/BillSummary";
import CouponBox from "@/components/cart/CouponBox";
import OrderItems from "@/components/cart/OrderItems";
import CheckoutSteps from "@/components/checkout/CheckoutSteps";
import AddressModal from "@/components/forms/AddressForm";
import FormAlert from "@/components/forms/FormAlert";
import { ADDRESS_TYPES, PAYMENT_METHODS } from "@/constants/commerce";
import { payAndSync, syncAfterOrder } from "@/hooks/usePayment";
import { ROUTES } from "@/routes/paths";
import { placeOrder, previewCheckout } from "@/services/orderService";
import { loadRazorpay } from "@/services/paymentService";
import { useAddresses } from "@/store/addressStore";
import { useCartStore } from "@/store/cartStore";
import { cartSignature, reloadCart, settleCart, useSyncStore } from "@/store/customerSync";
import { useLocationStore } from "@/store/locationStore";
import { toast } from "@/store/uiStore";
import { cn, formatAmount } from "@/utils/format";
import { formatAddress, hasCoordinates, newCheckoutKey, paymentLabel, shouldResetCheckoutKey } from "@/utils/order";

const icons = { RAZORPAY: CreditCard, COD: Banknote };
const crumbs = [{ label: "Cart", href: ROUTES.cart }, { label: "Checkout" }];
const LOCATION_CODES = ["LOCATION_REQUIRED", "OUT_OF_ZONE"];

const Shell = ({ children }) => (
  <div className="container-x py-6 sm:py-8">
    <PageHeader title="Checkout" crumbs={crumbs} />
    {children}
  </div>
);

export default function CheckoutPage() {
  return (
    <AuthGate title="Checkout" text="Log in to place your order. Your cart will be waiting for you." next={ROUTES.checkout}>
      <Checkout />
    </AuthGate>
  );
}

// Fetches the server quote for the chosen address and coupon.
function useQuote(address, couponCode, frozen) {
  const signature = useCartStore(cartSignature);
  const [state, setState] = useState({ key: null, quote: null, error: null });
  const [attempt, setAttempt] = useState(0);
  const addressId = address?.id;
  const key = addressId && signature ? [addressId, address.updatedAt, couponCode, signature, attempt].join("|") : null;

  useEffect(() => {
    if (!key || frozen || state.key === key) return;
    let active = true;
    (async () => {
      try {
        if (!(await settleCart())) throw Object.assign(new Error("Couldn't sync your cart. Check your connection and try again."), { status: 0 });
        const quote = await previewCheckout({ addressId, couponCode });
        if (active) setState({ key, quote, error: null });
      } catch (error) {
        if (!active) return;
        if (error.code === "INVALID_COUPON" && couponCode) {
          useCartStore.getState().removeCoupon();
          toast(`${error.message}. The coupon was removed.`, { type: "error" });
          return;
        }
        if (error.code === "EMPTY_CART") reloadCart();
        setState({ key, quote: null, error });
      }
    })();
    return () => { active = false; };
  }, [key, frozen, state.key, addressId, couponCode]);

  const current = state.key === key;
  return {
    quote: state.quote,
    error: current ? state.error : null,
    loading: Boolean(key) && !current && !frozen,
    refresh: () => setAttempt((n) => n + 1),
    // Accept a quote fetched elsewhere, e.g. while applying a coupon.
    accept: (code, quote) => setState({ key: [addressId, address.updatedAt, code, signature, attempt].join("|"), quote, error: null }),
  };
}

function Checkout() {
  const router = useRouter();
  const ready = useSyncStore((s) => s.ready);
  const hasItems = useCartStore((s) => s.items.length > 0);
  const couponCode = useCartStore((s) => s.couponCode) || "";
  const { addresses, loading: loadingAddresses, error: addressError, retry: retryAddresses } = useAddresses();

  const [step, setStep] = useState(0);
  const [addressId, setAddressId] = useState(null);
  const [chosenMethod, setMethod] = useState("RAZORPAY");
  const [editing, setEditing] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [done, setDone] = useState(false);
  const [notice, setNotice] = useState("");
  const keyRef = useRef({ signature: "", key: "" });
  const submitting = useRef(false);

  const address = addresses.find((a) => a.id === addressId) || addresses.find((a) => a.isDefault) || addresses[0];
  const { quote, error, loading, refresh, accept } = useQuote(ready ? address : null, couponCode, placing || done);

  // Next keeps visited pages mounted, so start fresh when the shopper comes back.
  useEffect(() => () => {
    setDone(false);
    setPlacing(false);
    setStep(0);
    setNotice("");
    submitting.current = false;
  }, []);

  useEffect(() => {
    if (step === 1) loadRazorpay().catch(() => {});
  }, [step]);

  if (done) return <Shell><div className="card grid h-64 place-items-center" role="status" aria-label="Opening your order"><LoaderCircle className="size-8 animate-spin text-primary" /></div></Shell>;
  if (!ready || loadingAddresses) return <Shell><ListSkeleton /></Shell>;
  if (!hasItems && !placing) {
    return (
      <Shell>
        <EmptyState icon={ShoppingBag} title="Nothing to check out" text="Add a few items to your cart before proceeding.">
          <Button href={ROUTES.shop}>Browse Products</Button>
        </EmptyState>
      </Shell>
    );
  }
  if (addressError) return <Shell><ErrorState title="Couldn't load your addresses" message={addressError} onRetry={retryAddresses} /></Shell>;

  const methods = quote?.paymentMethods || [];
  const available = methods.filter((m) => m.available).map((m) => m.method);
  const method = available.includes(chosenMethod) ? chosenMethod : available[0];
  const quoted = Boolean(quote) && !loading && !error;
  const current = error ? 0 : step;

  const goTo = (n) => {
    setStep(n);
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const next = () => {
    // Keep browsing stock aligned with the delivery address.
    if (current === 0 && hasCoordinates(address)) {
      const { location, setLocation } = useLocationStore.getState();
      if (location?.lat !== address.latitude || location?.lng !== address.longitude) {
        const { street, area, city, state, pincode } = address;
        setLocation({ lat: address.latitude, lng: address.longitude, area, city, address: `${area}, ${city}, ${state} ${pincode}`, parts: { street, area, city, state, pincode } });
      }
    }
    goTo(current + 1);
  };

  const applyCoupon = async (code) => {
    await settleCart();
    const result = await previewCheckout({ addressId: address.id, couponCode: code });
    accept(code, result);
    useCartStore.getState().applyCoupon(code);
    toast(`${code} applied`);
  };

  const finish = (orderId) => {
    setDone(true);
    router.replace(ROUTES.orderSuccess(orderId));
  };

  const submit = async () => {
    if (submitting.current || !quoted || !method) return;
    submitting.current = true;
    setPlacing(true);
    setNotice("");

    const expectedGrandTotal = quote.pricing.grandTotal;
    const signature = [address.id, method, couponCode, expectedGrandTotal].join("|");
    if (keyRef.current.signature !== signature) keyRef.current = { signature, key: newCheckoutKey() };

    let result;
    try {
      result = await placeOrder({ addressId: address.id, paymentMethod: method, couponCode, idempotencyKey: keyRef.current.key, expectedGrandTotal });
    } catch (err) {
      if (shouldResetCheckoutKey(err)) keyRef.current = { signature: "", key: "" };
      if (err.code === "PREVIOUS_ORDER_PAID" && err.data?.orderId) {
        toast(err.message, { type: "info" });
        await syncAfterOrder(null);
        finish(err.data.orderId);
        return;
      }
      submitting.current = false;
      setPlacing(false);
      setNotice(err.message);
      if (err.code === "ADDRESS_NOT_FOUND") {
        retryAddresses();
        setStep(0);
      } else if (shouldResetCheckoutKey(err)) {
        reloadCart();
        refresh();
      }
      return;
    }

    keyRef.current = { signature: "", key: "" };
    const { order, checkout } = result;
    if (checkout) await payAndSync(order.id, checkout);
    else await syncAfterOrder(order);
    finish(order.id);
  };

  return (
    <Shell>
      <div className="mx-auto max-w-2xl"><CheckoutSteps current={current} onBack={(n) => !placing && goTo(n)} /></div>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="card p-5 sm:p-7">
          {current === 0 && (
            <section>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-lg">Delivery Address</h2>
                <button type="button" onClick={() => setEditing({})} className="flex items-center gap-1.5 text-sm font-bold text-primary hover:underline"><CirclePlus className="size-4" aria-hidden /> Add New Address</button>
              </div>
              <div className="space-y-3">
                {addresses.map((a) => (
                  <AddressOption key={a.id} address={a} selected={a.id === address?.id} onSelect={() => { setAddressId(a.id); setNotice(""); }} onEdit={() => setEditing(a)} />
                ))}
                {!addresses.length && (
                  <div className="rounded-2xl border border-dashed border-line p-8 text-center">
                    <p className="mb-4 text-sm text-muted-strong">No saved address yet. Add one to continue.</p>
                    <Button onClick={() => setEditing({})}>Add Address</Button>
                  </div>
                )}
              </div>
              {error && (
                <div className="mt-4 space-y-3">
                  <FormAlert message={error.message} />
                  <div className="flex flex-wrap gap-2">
                    {LOCATION_CODES.includes(error.code) && <Button size="sm" variant="outline" onClick={() => setEditing(address)}>Edit Address</Button>}
                    {error.status ? <Button size="sm" variant="outline" href={ROUTES.cart}>Back to Cart</Button> : <Button size="sm" variant="outline" onClick={refresh}>Try Again</Button>}
                  </div>
                </div>
              )}
            </section>
          )}

          {current === 1 && (
            <fieldset>
              <legend className="mb-4 text-lg font-extrabold tracking-tight">Payment Method</legend>
              <div className="space-y-2.5">
                {methods.map((m) => {
                  const info = PAYMENT_METHODS[m.method];
                  const Icon = icons[m.method] || CreditCard;
                  if (!info) return null;
                  return (
                    <label key={m.method} className={cn("flex items-center gap-3 rounded-2xl border p-4", !m.available ? "cursor-not-allowed border-line opacity-60" : m.method === method ? "cursor-pointer border-primary bg-mint" : "cursor-pointer border-line hover:bg-cream")}>
                      <input type="radio" name="payment" disabled={!m.available} checked={m.method === method} onChange={() => setMethod(m.method)} className="size-4" />
                      <Icon className="size-5 shrink-0 text-primary" aria-hidden />
                      <span className="flex-1"><span className="block text-sm font-bold">{info.label}</span><span className="text-xs text-muted-strong">{m.available ? info.detail : m.reason}</span></span>
                      {info.tags.map((t) => <span key={t} className="hidden rounded-md bg-white px-2 py-0.5 text-[11px] font-bold ring-1 ring-line sm:inline">{t}</span>)}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          {current === 2 && quote && (
            <section className="space-y-5">
              <h2 className="text-lg">Review Your Order</h2>
              <div className="rounded-2xl bg-cream p-4 text-sm">
                <p className="font-bold">{ADDRESS_TYPES[address.type]} · {address.fullName} · {address.phone}</p>
                <p className="text-muted-strong">{formatAddress(address)}</p>
                <p className="mt-2"><span className="font-semibold">Payment:</span> {paymentLabel(method)}</p>
              </div>
              <OrderItems items={quote.items} />
            </section>
          )}

          {!error && <FormAlert message={notice} className="mt-5" />}

          <div className="mt-7 flex gap-3">
            {current > 0 && <Button variant="outline" size="lg" disabled={placing} onClick={() => goTo(current - 1)}>Back</Button>}
            {current < 2 ? (
              <Button size="lg" className="flex-1" disabled={!quoted || (current === 1 && !method)} loading={loading} onClick={next}>Continue <ArrowRight className="size-4" aria-hidden /></Button>
            ) : (
              <Button size="lg" className="flex-1" disabled={!quoted || !method} loading={placing || loading} onClick={submit}>
                {method === "RAZORPAY" ? "Pay" : "Place Order ·"} {formatAmount(quote?.pricing.grandTotal)}
              </Button>
            )}
          </div>
        </div>

        <aside className="card space-y-5 p-5 sm:p-6 lg:sticky lg:top-28">
          <h2 className="text-lg">Order Summary</h2>
          {quote && !error ? (
            <div className={cn("space-y-5 transition-opacity", loading && "opacity-50")} aria-busy={loading}>
              {!placing && <CouponBox coupon={quote.coupon} saving={quote.pricing.couponDiscount} subtotal={quote.pricing.itemTotal} onApply={applyCoupon} onRemove={() => useCartStore.getState().removeCoupon()} />}
              <BillSummary pricing={quote.pricing} couponCode={quote.coupon?.code} className="border-t border-line pt-4" />
            </div>
          ) : loading ? (
            <div className="space-y-3" role="status" aria-label="Calculating total">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-4" />)}</div>
          ) : (
            <p className="text-sm text-muted-strong">{error ? "Your total will appear once these items can be delivered." : "Add a delivery address to see your total."}</p>
          )}
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted-strong">
            <ShieldCheck className="size-4 text-primary" aria-hidden /> Safe and secure checkout
          </p>
        </aside>
      </div>
      <AddressModal editing={editing} isFirst={!addresses.length} onClose={() => setEditing(null)} onSaved={(a) => { setAddressId(a.id); setNotice(""); }} />
    </Shell>
  );
}

function AddressOption({ address, selected, onSelect, onEdit }) {
  return (
    <div className={cn("flex items-start gap-2 rounded-2xl border", selected ? "border-primary bg-mint" : "border-line hover:bg-cream")}>
      <label className="flex flex-1 cursor-pointer gap-3 p-4">
        <input type="radio" name="address" checked={selected} onChange={onSelect} className="mt-1 size-4 shrink-0" />
        <span className="text-sm">
          <span className="flex items-center gap-2 font-bold">{ADDRESS_TYPES[address.type]} {address.isDefault && <span className="rounded-full bg-white px-2 py-0.5 text-[10px] text-primary ring-1 ring-primary/20">Default</span>}</span>
          <span className="mt-0.5 block text-muted-strong">{address.fullName} · {address.phone}</span>
          <span className="block text-muted-strong">{formatAddress(address)}</span>
        </span>
      </label>
      <button type="button" onClick={onEdit} aria-label={`Edit ${ADDRESS_TYPES[address.type]} address`} className="m-2 grid size-9 shrink-0 place-items-center rounded-lg hover:bg-white"><Pencil className="size-4" /></button>
    </div>
  );
}
