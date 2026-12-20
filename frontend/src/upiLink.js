export function upiLink({ upiId, payee }, total, orderId) {
  if (!/^[a-zA-Z0-9._-]{2,128}@[a-zA-Z0-9]{2,64}$/.test(upiId ?? "") ||
      !payee?.trim() || !Number.isFinite(total) || total <= 0 ||
      !/^[a-f0-9-]{36}$/i.test(orderId)) return null;
  const reference = orderId.replaceAll("-", "");
  const fields = {
    pa: upiId, pn: payee, tr: reference, tn: "Canteen " + reference.slice(0, 8),
    am: total.toFixed(2), cu: "INR",
  };
  return "upi://pay?" + Object.entries(fields)
    .map(([key, value]) => key + "=" + encodeURIComponent(value)).join("&");
}
