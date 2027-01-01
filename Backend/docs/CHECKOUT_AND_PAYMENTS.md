# Checkout, Orders and Payments

## Razorpay setup

1. Sign in to the Razorpay Dashboard and switch to **Test Mode**.
2. Open **Account & Settings → API Keys** and generate a key pair.
3. Put the values in `Backend/.env`:
   - `RAZORPAY_KEY_ID=rzp_test_...`
   - `RAZORPAY_KEY_SECRET=...`
   The secret is only read by the backend. The mobile app receives the public key ID from the checkout response.
4. Open **Account & Settings → Webhooks** and add a webhook:
   - URL: `https://<your-public-backend-domain>/api/v1/payments/razorpay/webhook`
   - Secret: a long random string. Save the same value as `RAZORPAY_WEBHOOK_SECRET`.
   - Active events: `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, `refund.failed`.
5. In **Account & Settings → Payment Capture**, automatic capture is recommended. The backend also captures authorized payments itself.
6. Restart the backend after changing `.env`.

Razorpay cannot reach `localhost`. For local webhook testing, expose the backend with a tunnel such as ngrok and use that HTTPS URL. Without a webhook, payments are still confirmed by signature verification and by the backend checking Razorpay directly.

## Mobile checkout

The app opens Razorpay Standard Checkout (`checkout.js`) inside `react-native-webview`, which is bundled with Expo Go. No development build or extra Expo plugin is required. On Expo web, the same checkout script is loaded in the page.

The app never decides that a payment succeeded. It sends the Razorpay response to `POST /api/v1/orders/:orderId/payment/verify` and then shows the status returned by the backend.

## Payment flow

- Checkout creates a `PENDING` order, deducts stock and creates a Razorpay order for the server-calculated amount in INR.
- Verification checks the HMAC-SHA256 signature, fetches the payment from Razorpay and matches order ID, amount and currency. Only a captured payment confirms the order.
- Failed or cancelled attempts leave the order `PENDING` so the customer can retry the same Razorpay order (up to 5 retries) within `PAYMENT_RESERVATION_MINUTES`.
- A background job runs every minute. It checks Razorpay for expired orders, confirms any that were paid and cancels the rest, restoring stock.
- A payment that arrives after an order was cancelled is refunded automatically.
- Webhook events are stored by `x-razorpay-event-id` and processed once.

## Cash on Delivery

COD orders are created as `CONFIRMED` with payment `PENDING`. An admin with `orders.collect_payment` can mark the payment `PAID` once the order is `OUT_FOR_DELIVERY` or `DELIVERED`.

## Inventory

Stock is deducted with a conditional atomic update inside a MongoDB transaction when the order is created. Cancelling or expiring an order restores stock in the same transaction that sets `inventoryState` to `RELEASED`, so it happens once. Delivery does not change stock.

MongoDB must run as a replica set (MongoDB Atlas does) for transactions.

## Order lifecycle

`PENDING → CONFIRMED → PROCESSING → PACKED → OUT_FOR_DELIVERY → DELIVERED`

Any non-final status can move to `CANCELLED`. Customers can cancel while the order is `PENDING`, `CONFIRMED` or `PROCESSING`.

## Admin permissions

- `orders.view`
- `orders.update_status`
- `orders.collect_payment`

Super admins have all of them. Other staff need them granted through a designation or override.

## Pricing

`grandTotal = subtotal (MRP) − discountAmount (product + coupon) + deliveryCharge + handlingCharge + taxAmount`

GST is calculated per product from `gstPercent` after the coupon discount. Set `GST_INCLUSIVE=true` if selling prices already include GST; tax is then reported but not added again.
