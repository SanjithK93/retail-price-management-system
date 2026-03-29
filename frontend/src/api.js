const BASE_URL = "http://localhost:4000";

function getToken() {
  return localStorage.getItem("auth_token") || "";
}

function authHeaders() {
  return { "Content-Type": "application/json", "x-auth-token": getToken() };
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export async function loginUser(username, password) {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Login failed");
  localStorage.setItem("auth_token", data.token);
  localStorage.setItem("auth_user", JSON.stringify(data.user));
  return data;
}

export async function logoutUser() {
  await fetch(`${BASE_URL}/auth/logout`, {
    method: "POST",
    headers: authHeaders(),
  }).catch(() => {});
  localStorage.removeItem("auth_token");
  localStorage.removeItem("auth_user");
}

export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("auth_user"));
  } catch {
    return null;
  }
}

// ── Pricing ───────────────────────────────────────────────────────────────────
export async function fetchPrices(filters = {}, page = 1, limit = 50) {
  const params = new URLSearchParams();
  if (filters.store_id) params.set("store_id", filters.store_id);
  if (filters.sku) params.set("sku", filters.sku);
  if (filters.product_name) params.set("product_name", filters.product_name);
  if (filters.date_from) params.set("date_from", filters.date_from);
  if (filters.date_to) params.set("date_to", filters.date_to);
  params.set("page", page);
  params.set("limit", limit);

  const res = await fetch(`${BASE_URL}/prices?${params}`, {
    headers: { "x-auth-token": getToken() },
  });
  if (res.status === 401) throw new Error("SESSION_EXPIRED");
  if (!res.ok) throw new Error("Failed to fetch prices");
  return res.json();
}

export async function uploadCSV(file) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${BASE_URL}/upload`, {
    method: "POST",
    headers: { "x-auth-token": getToken() },
    body: formData,
  });
  if (res.status === 401) throw new Error("SESSION_EXPIRED");
  return res.json();
}

export async function updatePrice(id, data) {
  const res = await fetch(`${BASE_URL}/prices/${id}`, {
    method: "PUT",
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  if (res.status === 401) throw new Error("SESSION_EXPIRED");
  if (!res.ok) {
    const e = await res.json();
    throw new Error(e.error || "Update failed");
  }
  return res.json();
}

export async function deletePrice(id) {
  const res = await fetch(`${BASE_URL}/prices/${id}`, {
    method: "DELETE",
    headers: { "x-auth-token": getToken() },
  });
  if (res.status === 401) throw new Error("SESSION_EXPIRED");
  if (!res.ok) throw new Error("Delete failed");
  return res.json();
}

// ── User management (admin only) ──────────────────────────────────────────────
export async function fetchUsers() {
  const res = await fetch(`${BASE_URL}/users`, {
    headers: { "x-auth-token": getToken() },
  });
  if (!res.ok) throw new Error("Failed to fetch users");
  return res.json();
}

export async function createUser(data) {
  const res = await fetch(`${BASE_URL}/users`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify(data),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "Failed to create user");
  return body;
}

export async function deleteUser(id) {
  const res = await fetch(`${BASE_URL}/users/${id}`, {
    method: "DELETE",
    headers: { "x-auth-token": getToken() },
  });
  if (!res.ok) throw new Error("Failed to delete user");
  return res.json();
}
