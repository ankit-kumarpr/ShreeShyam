"use client";

import { useState } from "react";
import { PackageSearch } from "lucide-react";
import AuthGate from "@/components/common/AuthGate";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import PageHeader from "@/components/common/PageHeader";
import Pagination from "@/components/common/Pagination";
import { ListSkeleton } from "@/components/common/Skeleton";
import Tabs from "@/components/common/Tabs";
import { useApi } from "@/hooks/useApi";
import { ROUTES } from "@/routes/paths";
import { fetchOrders } from "@/services/orderService";
import OrderCard from "./OrderCard";

const tabs = [
  { id: "", label: "All" },
  { id: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { id: "DELIVERED", label: "Delivered" },
  { id: "CANCELLED", label: "Cancelled" },
];

function OrderList() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading, retry } = useApi(`${status}|${page}`, () => fetchOrders({ page, status }));

  return (
    <div className="container-x py-6 sm:py-8">
      <PageHeader title="My Orders" count={data?.total} crumbs={[{ label: "My Account", href: ROUTES.account }, { label: "My Orders" }]} />
      <Tabs tabs={tabs} value={status} onChange={(id) => { setStatus(id); setPage(1); }} label="Filter orders" className="mb-6" />
      {loading ? (
        <ListSkeleton />
      ) : error ? (
        <ErrorState title="Couldn't load your orders" message={error} onRetry={retry} />
      ) : data.items.length ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">{data.items.map((o) => <OrderCard key={o.id} order={o} />)}</div>
          <Pagination page={page} total={data.pages} onChange={setPage} />
        </>
      ) : (
        <EmptyState icon={PackageSearch} title="No orders here" text="Orders you place on the website or the app will show up here.">
          <Button href={ROUTES.shop}>Start Shopping</Button>
        </EmptyState>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return <AuthGate title="My Orders" text="Log in to see your orders."><OrderList /></AuthGate>;
}
