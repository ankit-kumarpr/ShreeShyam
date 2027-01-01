import PlatformBadge from '../../components/common/PlatformBadge';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Banknote, Package, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/common/Button';
import Modal from '../../components/common/Modal';
import StatusBadge from '../../components/common/StatusBadge';
import PageHeader from '../../components/layout/PageHeader';
import { useAuth } from '../../context/AuthContext';
import { useOrderCounts } from '../../context/OrderCountsContext';
import {
  formatDateTime,
  formatINR,
  methodLabel,
  orderApi,
  orderError,
  statusLabel,
  type OrderDetail,
  type OrderStatus,
} from '../../services/orderService';

const ACTION_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Mark Pending',
  CONFIRMED: 'Confirm Order',
  PROCESSING: 'Start Processing',
  PACKED: 'Mark Packed',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Mark Delivered',
  CANCELLED: 'Cancel Order',
};

type Action = { kind: 'status'; status: OrderStatus } | { kind: 'collect' };

function Card({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="bg-white rounded-xl border border-border shadow-card">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-border">
        <h2 className="text-sm font-semibold text-maintext">{title}</h2>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

function Field({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 text-xs">
      <span className="text-subtext">{label}</span>
      <span className={`text-maintext text-right break-all ${mono ? 'font-mono' : 'font-medium'}`}>{value}</span>
    </div>
  );
}

export default function OrderDetails() {
  const { id = '' } = useParams();
  const { hasPermission } = useAuth();
  const { refresh: refreshOrderCounts } = useOrderCounts();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [action, setAction] = useState<Action | null>(null);
  const [note, setNote] = useState('');
  const [deliveryCode, setDeliveryCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const canUpdate = hasPermission('orders.update_status');
  const canCollect = hasPermission('orders.collect_payment');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await orderApi.getById(id);
      if (!res.success) throw new Error(orderError(res, 'Failed to load order'));
      setOrder(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load order');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const openAction = (next: Action) => {
    setNote('');
    setDeliveryCode('');
    setAction(next);
  };

  const submit = async () => {
    if (!action) return;
    if (action.kind === 'status' && action.status === 'CANCELLED' && !note.trim()) {
      toast.error('Enter a reason for cancelling');
      return;
    }
    if (action.kind === 'status' && action.status === 'DELIVERED' && !/^\d{4}$/.test(deliveryCode.trim())) {
      toast.error('Enter the 4 digit delivery code from the customer');
      return;
    }
    setSaving(true);
    try {
      const res =
        action.kind === 'collect'
          ? await orderApi.collectCod(id, note.trim())
          : await orderApi.updateStatus(id, action.status, note.trim(), deliveryCode.trim());
      if (!res.success) throw new Error(orderError(res, 'Could not update the order'));
      setOrder(res.data);
      setAction(null);
      toast.success(res.message || 'Order updated');
      refreshOrderCounts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update the order');
      load();
    } finally {
      setSaving(false);
    }
  };

  const sync = async () => {
    setSyncing(true);
    try {
      const res = await orderApi.syncPayment(id);
      if (!res.success) throw new Error(orderError(res, 'Could not sync payment'));
      setOrder(res.data);
      toast.success('Payment status synced with Razorpay');
      refreshOrderCounts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not sync payment');
    } finally {
      setSyncing(false);
    }
  };

  if (loading && !order) {
    return (
      <div className="flex items-center justify-center h-48">
        <div className="w-7 h-7 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="bg-white rounded-xl border border-border p-10 text-center">
        <p className="text-sm text-red-600 mb-3">{error || 'Order not found'}</p>
        <Link to="/dashboard/orders" className="text-sm text-primary-600 font-medium hover:underline">Back to orders</Link>
      </div>
    );
  }

  const { pricing, deliveryAddress: address, payment } = order;
  const isCancel = action?.kind === 'status' && action.status === 'CANCELLED';
  const isDelivered = action?.kind === 'status' && action.status === 'DELIVERED';
  const actionTitle = action?.kind === 'collect' ? 'Record Cash Payment' : action ? ACTION_LABELS[action.status] : '';

  return (
    <div>
      <Link to="/dashboard/orders" className="inline-flex items-center gap-1.5 text-xs text-subtext hover:text-maintext mb-3">
        <ArrowLeft size={13} /> Back to orders
      </Link>
      <PageHeader
        title={`Order ${order.orderNumber}`}
        subtitle={`Placed on ${formatDateTime(order.createdAt)}`}
        actions={
          <>
            <PlatformBadge platform={order.placedFrom} />
            <StatusBadge status={statusLabel(order.orderStatus)} />
            <StatusBadge status={statusLabel(order.paymentStatus)} />
          </>
        }
      />

      {canUpdate && order.allowedTransitions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 bg-white rounded-xl border border-border shadow-card p-4 mb-4">
          <span className="text-xs font-medium text-subtext mr-2">Update status</span>
          {order.allowedTransitions.map(status => (
            <Button key={status} size="sm" variant={status === 'CANCELLED' ? 'danger' : 'primary'} onClick={() => openAction({ kind: 'status', status })}>
              {ACTION_LABELS[status]}
            </Button>
          ))}
          {order.orderStatus === 'PENDING' && order.paymentMethod === 'RAZORPAY' && (
            <span className="text-xs text-subtext">This order is confirmed automatically once Razorpay verifies the payment.</span>
          )}
        </div>
      )}

      {order.cancellation && (
        <div className="bg-red-50 border border-red-100 rounded-xl p-4 mb-4 text-xs text-red-700">
          <p className="font-semibold">Cancelled by {order.cancellation.by.toLowerCase()} on {formatDateTime(order.cancellation.at)}</p>
          {order.cancellation.reason && <p className="mt-1">{order.cancellation.reason}</p>}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 space-y-4">
          <Card title={`Items (${pricing.itemCount})`}>
            <div className="overflow-x-auto -m-4">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-[#F9FCFA] text-subtext">
                    <th className="text-left px-4 py-2.5 font-medium">Product</th>
                    <th className="text-left px-3 py-2.5 font-medium">Variant</th>
                    <th className="text-right px-3 py-2.5 font-medium">Price</th>
                    <th className="text-right px-3 py-2.5 font-medium">Qty</th>
                    <th className="text-right px-3 py-2.5 font-medium">GST</th>
                    <th className="text-right px-4 py-2.5 font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map(item => (
                    <tr key={item.variantId} className="border-b border-border last:border-0">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {item.productImage ? (
                            <img src={item.productImage} alt="" className="w-10 h-10 rounded-lg object-cover border border-border" />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center"><Package size={16} className="text-subtext" /></div>
                          )}
                          <span className="font-medium text-maintext">{item.productName}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-maintext">
                        {item.variantName}
                        <p className="text-subtext font-mono">{item.sku}</p>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <span className="text-maintext">{formatINR(item.finalPrice)}</span>
                        {item.discount > 0 && <p className="text-subtext line-through">{formatINR(item.unitPrice)}</p>}
                      </td>
                      <td className="px-3 py-3 text-right text-maintext">{item.quantity}</td>
                      <td className="px-3 py-3 text-right text-maintext whitespace-nowrap">
                        {item.gstPercent}%<p className="text-subtext">{formatINR(item.taxAmount)}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-maintext whitespace-nowrap">{formatINR(item.itemTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Price Breakdown">
            <div className="max-w-sm ml-auto">
              <Field label="Subtotal (MRP)" value={formatINR(pricing.subtotal)} />
              <Field label="Product discount" value={`− ${formatINR(pricing.productDiscount)}`} />
              <Field label={order.coupon ? `Coupon (${order.coupon.code})` : 'Coupon discount'} value={`− ${formatINR(pricing.couponDiscount)}`} />
              <Field label="Delivery charge" value={formatINR(pricing.deliveryCharge)} />
              <Field label="Handling charge" value={formatINR(pricing.handlingCharge)} />
              <Field label={pricing.taxInclusive ? 'GST (included)' : 'GST'} value={formatINR(pricing.taxAmount)} />
              <div className="flex justify-between border-t border-border mt-2 pt-3 text-sm font-semibold text-maintext">
                <span>Grand Total</span>
                <span>{formatINR(pricing.grandTotal)}</span>
              </div>
            </div>
          </Card>

          <Card title="Order Timeline">
            <ol className="relative border-l border-border ml-1.5 space-y-4">
              {order.timeline.map((entry, i) => (
                <li key={i} className="ml-4">
                  <span className={`absolute -left-1.5 mt-1 w-3 h-3 rounded-full border-2 border-white ${entry.type === 'PAYMENT' ? 'bg-blue-500' : 'bg-primary-600'}`} />
                  <p className="text-xs font-semibold text-maintext">
                    {entry.type === 'PAYMENT' ? 'Payment: ' : ''}{statusLabel(entry.status)}
                  </p>
                  {entry.note && <p className="text-xs text-maintext mt-0.5">{entry.note}</p>}
                  <p className="text-[11px] text-subtext mt-0.5">
                    {formatDateTime(entry.at)} · {entry.actorName || entry.actor.charAt(0) + entry.actor.slice(1).toLowerCase()}
                  </p>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Customer">
            <Field label="Name" value={order.customer.name} />
            <Field label="Customer ID" value={order.customer.customerCode} mono />
            <Field label="Phone" value={order.customer.phone} />
            <Field label="Email" value={order.customer.email} />
          </Card>

          <Card title="Delivery Address" action={<span className="text-[11px] font-medium text-subtext">{address.type}</span>}>
            <div className="text-xs text-maintext space-y-1">
              <p className="font-semibold">{address.fullName}</p>
              <p>{address.phone}</p>
              <p className="text-subtext leading-relaxed">
                {address.houseNumber}, {address.street}, {address.area}
                {address.landmark ? `, ${address.landmark}` : ''}
                <br />
                {address.city}, {address.state} {address.pincode}
              </p>
              {order.warehouseName ? <p className="text-subtext">Warehouse: {order.warehouseName}{order.zoneName ? ` · ${order.zoneName}` : ''}</p> : null}
              {address.latitude != null && address.longitude != null && (
                <a
                  className="inline-block text-primary-600 hover:underline"
                  href={`https://www.google.com/maps?q=${address.latitude},${address.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open exact pin
                </a>
              )}
            </div>
          </Card>

          <Card
            title="Payment"
            action={
              order.paymentMethod === 'RAZORPAY' && ['PENDING', 'FAILED'].includes(order.paymentStatus) ? (
                <button onClick={sync} disabled={syncing} className="flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline disabled:opacity-50">
                  <RefreshCw size={11} className={syncing ? 'animate-spin' : ''} /> Sync
                </button>
              ) : undefined
            }
          >
            <Field label="Method" value={methodLabel(order.paymentMethod)} />
            <Field label="Status" value={<StatusBadge status={statusLabel(order.paymentStatus)} />} />
            <Field label="Amount" value={formatINR(payment?.amount ?? order.grandTotal)} />
            {order.paidAt && <Field label="Paid on" value={formatDateTime(order.paidAt)} />}
            {order.paymentMethod === 'RAZORPAY' && payment && (
              <>
                <Field label="Razorpay order" value={payment.razorpayOrderId || '—'} mono />
                <Field label="Razorpay payment" value={payment.razorpayPaymentId || '—'} mono />
                {payment.gatewayMethod && <Field label="Paid via" value={payment.gatewayMethod.toUpperCase()} />}
                {payment.gatewayStatus && <Field label="Gateway status" value={payment.gatewayStatus} />}
                {order.paymentExpiresAt && <Field label="Payment window ends" value={formatDateTime(order.paymentExpiresAt)} />}
                {payment.attempts.length > 0 && (
                  <div className="border-t border-border mt-2 pt-2">
                    <p className="text-xs font-medium text-maintext mb-1">Attempts</p>
                    {payment.attempts.map((a, i) => (
                      <div key={i} className="py-1 text-[11px] text-subtext">
                        <span className="font-medium text-maintext">{a.status}</span> · {formatDateTime(a.at)}
                        {a.reason && <p>{a.reason}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
            {payment?.collectedByName && <Field label="Recorded by" value={payment.collectedByName} />}
            {payment?.refund && (
              <div className="border-t border-border mt-2 pt-2">
                <Field label="Refund" value={`${formatINR(payment.refund.amount)} · ${payment.refund.status}`} />
                {payment.refund.razorpayRefundId && <Field label="Refund ID" value={payment.refund.razorpayRefundId} mono />}
                {payment.refund.error && <p className="text-[11px] text-red-600">{payment.refund.error}</p>}
              </div>
            )}
            {order.paymentMethod === 'COD' && order.paymentStatus === 'PENDING' && order.orderStatus !== 'CANCELLED' && canCollect && (
              <div className="mt-3">
                {order.canCollectCod ? (
                  <Button size="sm" icon={<Banknote size={13} />} onClick={() => openAction({ kind: 'collect' })} className="w-full justify-center">
                    Mark Cash as Collected
                  </Button>
                ) : (
                  <p className="text-[11px] text-subtext">Cash can be marked collected once the order is out for delivery.</p>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Modal isOpen={!!action} onClose={() => !saving && setAction(null)} title={actionTitle} size="sm">
        <p className="text-sm text-maintext mb-3">
          {action?.kind === 'collect'
            ? `Confirm that ${formatINR(order.grandTotal)} was collected in cash for this order.`
            : isCancel
              ? `This cancels the order and returns its items to stock.${order.paymentMethod === 'RAZORPAY' && order.paymentStatus === 'PAID' ? ' The online payment will be refunded.' : ''}`
              : isDelivered
                ? `Ask the customer for the 4 digit delivery code shown on order ${order.orderNumber}, then enter it here.`
                : `Move order ${order.orderNumber} to ${action?.kind === 'status' ? statusLabel(action.status) : ''}.`}
        </p>
        {isDelivered && (
          <input
            value={deliveryCode}
            onChange={e => setDeliveryCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            maxLength={4}
            placeholder="4 digit delivery code"
            className="w-full mb-3 px-3 py-2 text-sm tracking-[0.3em] border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500"
          />
        )}
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          maxLength={300}
          rows={3}
          placeholder={isCancel ? 'Reason for cancellation' : 'Note (optional)'}
          className="w-full px-3 py-2 text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-100 focus:border-primary-500"
        />
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="secondary" onClick={() => setAction(null)} disabled={saving}>Close</Button>
          <Button variant={isCancel ? 'danger' : 'primary'} onClick={submit} disabled={saving}>{saving ? 'Saving...' : 'Confirm'}</Button>
        </div>
      </Modal>
    </div>
  );
}
