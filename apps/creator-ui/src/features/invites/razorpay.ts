// Razorpay checkout in the browser. The amount and order come from the studio server; this only
// opens the payment sheet and hands back Razorpay's proof, which the server verifies.
import type { InvitesClient } from "./api.js";
import type { CheckoutView, PaymentResultView } from "./types.js";
import { PaymentStatus } from "./types.js";

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

interface RazorpaySuccess {
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: "INR";
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  handler: (response: RazorpaySuccess) => void;
  modal: { ondismiss: () => void };
}

interface RazorpayInstance {
  on(event: "payment.failed", listener: () => void): void;
  open(): void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

function loadScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement("script"), { src: SCRIPT, async: true });
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Couldn't open the payment page. Check your internet and try again."));
    document.body.appendChild(script);
  });
}

/** Opens checkout for a server-made order. Resolves with the server's result once paid; resolves
 * null if the sheet was closed (the server is still asked, in case the money went through). */
/** PaymentService.FREE_TEST_KEY: the server is in free testing, so there is nothing to pay. */
export const FREE_TEST_KEY = "free_test";

export async function payWith(client: InvitesClient, checkout: CheckoutView): Promise<PaymentResultView | null> {
  if (checkout.keyId === FREE_TEST_KEY) return client.confirmPayment(checkout.paymentId, FREE_TEST_KEY, FREE_TEST_KEY);
  await loadScript();
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("Couldn't open the payment page. Try again.");
  return new Promise((resolve, reject) => {
    const sheet = new Razorpay({
      key: checkout.keyId,
      order_id: checkout.orderId,
      amount: checkout.amountPaise,
      currency: "INR",
      name: "Dalaillama Invitations",
      description: checkout.description,
      prefill: { name: checkout.name || "", email: checkout.email || "", contact: checkout.phone || "" },
      theme: { color: "#7a1f4a" },
      handler: (r) => { client.confirmPayment(checkout.paymentId, r.razorpay_payment_id, r.razorpay_signature).then(resolve, reject); },
      modal: {
        ondismiss: () => {
          client.payment(checkout.paymentId)
            .then((res) => resolve(res.payment.status === PaymentStatus.PAID ? res : null), () => resolve(null));
        },
      },
    });
    sheet.on("payment.failed", () => { /* Razorpay shows the reason and lets them retry in the same sheet */ });
    sheet.open();
  });
}
