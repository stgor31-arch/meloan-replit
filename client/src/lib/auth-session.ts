import { queryClient } from "./queryClient";
import { useStore } from "./store";

type Navigate = (path: string) => void;

export async function logout(
  navigate: Navigate = (path) => window.location.assign(path),
): Promise<void> {
  const response = await fetch("/api/logout", {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Logout failed with status ${response.status}`);
  }

  queryClient.clear();
  useStore.getState().resetSession();
  navigate("/");
}
