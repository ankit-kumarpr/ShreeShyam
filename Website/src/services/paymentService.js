import { fetchPaymentStatus, reportPaymentOutcome, verifyPayment } from "./orderService";

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";
let loading = null;

export function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  loading ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve(window.Razorpay);
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("Could not load Razorpay. Check your internet connection."));
    };
    document.body.appendChild(script);
  });
  return loading;
}

async function openRazorpay(checkout) {
  let Razorpay;
  try {
    Razorpay = await loadRazorpay();
  } catch (error) {
    return { type: "failed", reason: error.message };
  }
  return new Promise((resolve) => {
    let failure = "";
    try {
      const rzp = new Razorpay({
        key: checkout.keyId,
        order_id: checkout.razorpayOrderId,
        amount: checkout.amount,
        currency: checkout.currency,
        name: checkout.name,
        description: checkout.description,
        prefill: checkout.prefill,
        theme: { color: "#14532d" },
        handler: (payload) => resolve({ type: "success", payload }),
        // Razorpay lets the shopper retry inside the window, so a failure only counts once it closes.
        modal: { ondismiss: () => resolve(failure ? { type: "failed", reason: failure } : { type: "cancelled" }) },
      });
      rzp.on("payment.failed", (res) => { failure = res?.error?.description || "Payment failed"; });
      rzp.open();
    } catch {
      resolve({ type: "failed", reason: "Could not open the payment window" });
    }
  });
}

// Runs the gateway and settles with the backend. The returned order is always the backend's view.
export async function payForOrder(orderId, checkout) {
  const result = await openRazorpay(checkout);
  let order;
  try {
    order = result.type === "success"
      ? await verifyPayment(orderId, result.payload)
      : await reportPaymentOutcome(orderId, result.type === "failed" ? "FAILED" : "CANCELLED", result.reason);
  } catch (error) {
    order = await fetchPaymentStatus(orderId).catch(() => { throw error; });
  }
  return { order, result };
}
