/**
 * Resolves the backend URL for API + Socket.IO.
 * In the browser, uses the same hostname the user opened the app with
 * (so http://192.168.x.x:3000 → http://192.168.x.x:3001).
 */
export function getBackendUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "");
  if (explicit) return explicit;

  const port = process.env.NEXT_PUBLIC_API_PORT || "3001";

  if (typeof window !== "undefined") {
    return `http://${window.location.hostname}:${port}`;
  }

  return `http://localhost:${port}`;
}
