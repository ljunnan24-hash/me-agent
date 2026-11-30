export async function chatWithOwner(message) {
  const response = await fetch("/functions/v1/app", {
    method: "POST", headers: {"Content-Type": "application/json"},
    credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(75000),
    body: JSON.stringify(message)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message || "Leo 暂时没接上话，再试一次？");
  return data;
}
