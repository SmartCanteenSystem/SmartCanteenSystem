import { request } from "./api.js";

let loading;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!loading)
    loading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const timer = setTimeout(fail, 12000);
      function fail() {
        clearTimeout(timer);
        script.remove();
        loading = null;
        reject(new Error("Checkout unavailable"));
      }
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => {
        clearTimeout(timer);
        if (window.Razorpay) resolve();
        else fail();
      };
      script.onerror = fail;
      document.head.append(script);
    });
  return loading;
}

export async function payInTestMode(id, token, hideDialogs) {
  const path = "payments/" + id;
  const { key, providerOrder, amount, currency } = await request(
    path + "/checkout",
    token,
    "POST",
  );
  if (
    !/^rzp_test_[a-zA-Z0-9]+$/.test(key) ||
    currency !== "INR" ||
    !Number.isSafeInteger(amount) ||
    amount < 1
  )
    throw new Error("Invalid checkout");
  await loadCheckout();
  const result = await new Promise((resolve) => {
    const checkout = new window.Razorpay({
      key,
      amount,
      currency,
      order_id: providerOrder,
      name: "Smart Canteen · Test mode",
      theme: { color: "#ed501b" },
      handler: resolve,
      modal: { ondismiss: () => resolve(null) },
    });
    // A native modal would make the provider iframe inaccessible.
    hideDialogs();
    checkout.open();
  });
  if (!result) return;
  await request(path + "/verify", token, "POST", {
    providerOrder: result.razorpay_order_id,
    payment: result.razorpay_payment_id,
    signature: result.razorpay_signature,
  });
}
