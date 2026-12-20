export async function request(path, token, method = "GET", body, version) {
  const headers = { "Content-Type": "application/json" };
  if (version != null)
    headers[path.startsWith("cart/") ? "X-Cart-Version" : "X-Catalog-Version"] =
      String(version);
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch("/api/" + path, {
    headers,
    method,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    const messages = {
      400: "Check the fields and try again.",
      401: token
        ? "Session expired. Sign in again."
        : "Incorrect email or password.",
      403: "Access denied.",
      404: "This entry no longer exists.",
      412: "Another admin changed this entry. Review the latest version before editing again.",
      429: "Too many attempts. Wait a minute and try again.",
      428: "Refresh the menu before editing.",
      409:
        path === "register"
          ? "This email is already registered."
          : "Check for duplicate names or a category still in use.",
    };
    throw Object.assign(
      new Error(
        messages[response.status] || "Canteen service unavailable. Try again.",
      ),
      { status: response.status },
    );
  }
  return response.status === 204 ? null : response.json();
}
