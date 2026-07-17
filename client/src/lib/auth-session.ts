import { queryClient } from "./queryClient";
import { useStore } from "./store";

type Navigate = (path: string) => void;

export async function logout(
  navigate: Navigate = (path) => window.location.assign(path),
): Promise<void> {
  const response = await fetch("/api/logout", {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Logout failed with status ${response.status}`);
  }

  queryClient.clear();
  useStore.getState().resetSession();
  const body = response.status === 204
    ? null
    : await response.json().catch(() => null) as { redirectUrl?: string } | null;
  navigate(body?.redirectUrl || "/");
}
