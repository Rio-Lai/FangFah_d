const baseUrl = import.meta.env.VITE_API_BASE ?? "";
const useMocks = import.meta.env.VITE_USE_MOCKS !== "0";

export async function apiGet<T>(path: string): Promise<T> {
  if (useMocks) {
    throw new Error(`Mock fixture is not wired for ${path} yet`);
  }
  const response = await fetch(`${baseUrl}${path}`);
  if (!response.ok) throw new Error(`API ${path}: ${response.status}`);
  return response.json() as Promise<T>;
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  if (useMocks) {
    throw new Error(`Mock fixture is not wired for ${path} yet`);
  }
  const response = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`API ${path}: ${response.status}`);
  return response.json() as Promise<T>;
}
