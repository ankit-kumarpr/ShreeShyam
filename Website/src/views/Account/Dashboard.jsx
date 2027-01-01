"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Camera, CirclePlus, Heart, Pencil, Trash2, LayoutDashboard, LoaderCircle, LogOut, MapPin, Package, Settings, ShoppingCart } from "lucide-react";
import AuthGate from "@/components/common/AuthGate";
import Avatar from "@/components/common/Avatar";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import PageHeader from "@/components/common/PageHeader";
import SectionHeader from "@/components/common/SectionHeader";
import { ListSkeleton } from "@/components/common/Skeleton";
import AddressModal from "@/components/forms/AddressForm";
import { Input } from "@/components/forms/Field";
import FormAlert from "@/components/forms/FormAlert";
import { useApi } from "@/hooks/useApi";
import { useForm } from "@/hooks/useForm";
import { ROUTES } from "@/routes/paths";
import { deleteAddress, setDefaultAddress, useAddresses } from "@/store/addressStore";
import { formatAddress } from "@/utils/order";
import { fetchOrders } from "@/services/orderService";
import { saveAvatar, saveProfile, signOut, useAuthStore } from "@/store/authStore";
import { selectCartCount, useCartStore } from "@/store/cartStore";
import { confirmDialog, toast } from "@/store/uiStore";
import { useWishlistStore } from "@/store/wishlistStore";
import { cn, formatDay, titleCase } from "@/utils/format";
import { ACCOUNT_CODE_FIELDS, digitsOnly, rules } from "@/utils/validation";
import OrderCard from "./OrderCard";

const tabs = [
  { id: "dashboard", label: "Dashboard", Icon: LayoutDashboard },
  { id: "orders", label: "My Orders", Icon: Package, href: ROUTES.orders },
  { id: "addresses", label: "My Addresses", Icon: MapPin },
  { id: "wishlist", label: "Wishlist", Icon: Heart, href: ROUTES.wishlist },
  { id: "settings", label: "Edit Profile", Icon: Settings },
];

export default function AccountDashboard() {
  return <AuthGate title="My Account"><Dashboard /></AuthGate>;
}

function Dashboard() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const tab = tabs.some((t) => t.id === params.get("tab") && !t.href) ? params.get("tab") : "dashboard";
  const user = useAuthStore((s) => s.user);
  const signingOut = useAuthStore((s) => s.signingOut);

  const setTab = (id) => router.replace(`${pathname}?tab=${id}`, { scroll: false });
  const logout = async () => {
    const ok = await confirmDialog({ title: "Log out?", message: "Your cart and wishlist stay saved in your account. You can log in again anytime.", confirmLabel: "Logout" });
    if (!ok) return;
    await signOut();
    toast("You have been logged out");
    router.push(ROUTES.home);
  };

  return (
    <div className="container-x py-6 sm:py-8">
      <PageHeader title="My Account" crumbs={[{ label: "My Account" }]} />
      <div className="grid items-start gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="card p-4 lg:sticky lg:top-28">
          <div className="mb-4 flex items-center gap-3 px-2">
            <Avatar user={user} />
            <div className="min-w-0">
              <p className="truncate font-bold">{user.name}</p>
              <p className="truncate text-xs text-muted-strong">{user.email}</p>
              <p className="mt-0.5 text-[11px] font-bold text-primary">ID {user.customerId}</p>
            </div>
          </div>
          <nav aria-label="Account">
            {tabs.map(({ id, label, Icon, href }) => {
              const active = tab === id;
              const cls = cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold", active ? "bg-mint text-primary" : "hover:bg-cream");
              return href ? (
                <Link key={id} href={href} className={cls}><Icon className="size-[18px]" aria-hidden />{label}</Link>
              ) : (
                <button key={id} type="button" onClick={() => setTab(id)} aria-current={active ? "page" : undefined} className={cls}><Icon className="size-[18px]" aria-hidden />{label}</button>
              );
            })}
            <button type="button" onClick={logout} disabled={signingOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60">
              <LogOut className="size-[18px]" aria-hidden /> {signingOut ? "Logging out…" : "Logout"}
            </button>
          </nav>
        </aside>
        <div className="min-w-0">
          {tab === "dashboard" && <Overview user={user} />}
          {tab === "addresses" && <Addresses />}
          {tab === "settings" && <ProfileForm user={user} />}
        </div>
      </div>
    </div>
  );
}

function Overview({ user }) {
  const orders = useApi(`orders:${user.id}`, () => fetchOrders({ limit: 2 }));
  const wish = useWishlistStore((s) => s.ids.length);
  const cart = useCartStore(selectCartCount);
  const stats = [
    { label: "Total Orders", value: orders.data?.total ?? "–", Icon: Package, href: ROUTES.orders },
    { label: "Wishlist", value: wish, Icon: Heart, href: ROUTES.wishlist },
    { label: "Cart Items", value: cart, Icon: ShoppingCart, href: ROUTES.cart },
  ];

  return (
    <div className="space-y-6">
      <div className="card bg-hero-green p-6">
        <p className="text-sm font-semibold text-primary">Welcome back,</p>
        <h2 className="text-2xl sm:text-3xl">{user.name.split(" ")[0]} 👋</h2>
        <p className="mt-1 text-sm text-ink/70">+91 {user.phone} · Member since {formatDay(user.createdAt)}</p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {stats.map(({ label, value, Icon, href }) => (
          <Link key={label} href={href} className="card p-4 text-center hover:border-primary/30">
            <Icon className="mx-auto size-5 text-primary" aria-hidden />
            <p className="mt-2 text-2xl font-extrabold">{value}</p>
            <p className="text-xs text-muted-strong">{label}</p>
          </Link>
        ))}
      </div>
      <section>
        <SectionHeader title="Recent Orders" href={ROUTES.orders} />
        {orders.loading ? <ListSkeleton rows={2} />
          : orders.error ? <ErrorState compact className="card p-5!" title="Couldn't load your orders" message={orders.error} onRetry={orders.retry} />
          : orders.data.items.length ? <div className="space-y-3">{orders.data.items.map((o) => <OrderCard key={o.id} order={o} />)}</div>
          : <EmptyState icon={Package} title="No orders yet" text="Your orders will show up here."><Button href={ROUTES.shop}>Start Shopping</Button></EmptyState>}
      </section>
    </div>
  );
}

function Addresses() {
  const { addresses, loading, error, retry } = useAddresses();
  const [editing, setEditing] = useState(null);

  const run = async (task, message) => {
    try {
      await task();
      toast(message);
    } catch (err) {
      toast(err.message, { type: "error" });
    }
  };
  const remove = async (a) => {
    if (await confirmDialog({ title: "Delete address?", message: `This ${titleCase(a.type).toLowerCase()} address will be removed.`, confirmLabel: "Delete" })) {
      run(() => deleteAddress(a.id), "Address deleted");
    }
  };

  return (
    <div>
      <SectionHeader title="My Addresses" action={addresses.length > 0 && <Button onClick={() => setEditing({})}><CirclePlus className="size-4" aria-hidden /> Add Address</Button>} />
      {loading ? <ListSkeleton rows={2} />
        : error ? <ErrorState title="Couldn't load your addresses" message={error} onRetry={retry} />
        : !addresses.length ? <EmptyState icon={MapPin} title="No addresses saved" text="Add a delivery address to speed up checkout."><Button onClick={() => setEditing({})}>Add Address</Button></EmptyState>
        : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {addresses.map((a) => (
              <li key={a.id} className={cn("card p-5", a.isDefault && "border-primary/40 ring-1 ring-primary/20")}>
                <div className="flex items-center justify-between">
                  <p className="font-bold">{titleCase(a.type)} {a.isDefault && <span className="ml-1 rounded-full bg-mint px-2 py-0.5 text-[10px] text-primary">Default</span>}</p>
                  <div className="flex">
                    <button type="button" onClick={() => setEditing(a)} aria-label={`Edit ${titleCase(a.type)} address`} className="grid size-9 place-items-center rounded-lg hover:bg-sand"><Pencil className="size-4" /></button>
                    <button type="button" onClick={() => remove(a)} aria-label={`Delete ${titleCase(a.type)} address`} className="grid size-9 place-items-center rounded-lg text-red-600 hover:bg-red-50"><Trash2 className="size-4" /></button>
                  </div>
                </div>
                <p className="mt-2 text-sm text-muted-strong">{a.fullName} · {a.phone}</p>
                <p className="text-sm text-muted-strong">{formatAddress(a)}</p>
                {!a.isDefault && <button type="button" onClick={() => run(() => setDefaultAddress(a.id), "Default address updated")} className="mt-3 text-sm font-bold text-primary hover:underline">Set as default</button>}
              </li>
            ))}
          </ul>
        )}
      <AddressModal editing={editing} isFirst={!addresses.length} onClose={() => setEditing(null)} />
    </div>
  );
}

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

function PhotoPicker({ user }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) return toast("Only JPG, PNG, or WebP images are allowed", { type: "error" });
    if (file.size > 2 * 1024 * 1024) return toast("Photo must be under 2 MB", { type: "error" });
    setBusy(true);
    try {
      await saveAvatar(file);
      toast("Profile photo updated");
    } catch (err) {
      toast(err.message, { type: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-4">
      <Avatar user={user} size={72} />
      <div>
        <input ref={input} type="file" accept={PHOTO_TYPES.join(",")} onChange={upload} className="hidden" aria-label="Profile photo" />
        <Button variant="outline" size="sm" disabled={busy} onClick={() => input.current.click()}>
          {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Camera className="size-4" aria-hidden />} Change Photo
        </Button>
        <p className="mt-1.5 text-xs text-muted-strong">JPG, PNG or WebP, up to 2 MB</p>
      </div>
    </div>
  );
}

function ProfileForm({ user }) {
  const { field, handleSubmit, submitting, formError } = useForm({ name: user.name, phone: user.phone }, { name: rules.name, phone: rules.phone });
  const submit = handleSubmit(async (v) => {
    await saveProfile(v);
    toast("Profile updated");
  }, ACCOUNT_CODE_FIELDS);

  return (
    <form noValidate className="card space-y-4 p-5 sm:p-6" onSubmit={submit}>
      <h2 className="text-lg">Profile</h2>
      <PhotoPicker user={user} />
      <FormAlert message={formError} />
      <Input label="Full Name" autoComplete="name" maxLength={80} {...field("name")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Email Address" type="email" value={user.email} readOnly disabled hint="Email can't be changed" />
        <Input label="Phone Number" type="tel" inputMode="numeric" maxLength={10} {...field("phone", digitsOnly)} />
      </div>
      <p className="text-xs text-muted-strong">Customer ID {user.customerId} · Member since {formatDay(user.createdAt)}</p>
      <Button type="submit" loading={submitting}>Save Changes</Button>
    </form>
  );
}
