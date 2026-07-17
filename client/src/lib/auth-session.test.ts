// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryClient } from "./queryClient";
import { useStore } from "./store";
import { logout } from "./auth-session";

describe("logout", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    queryClient.clear();
    useStore.getState().resetSession();
  });

  it("ends the server session and clears all local user state", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 204 }));
    const navigate = vi.fn();

    useStore.getState().setCurrentUser("master");
    useStore.getState().setLenderProfileId("profile-1");
    queryClient.setQueryData(["/api/auth/user"], { id: "user-1" });

    await logout(navigate);

    expect(fetchMock).toHaveBeenCalledWith("/api/logout", {
      method: "POST",
      credentials: "include",
    });
    expect(useStore.getState()).toMatchObject({
      currentUserType: null,
      lenderProfileId: null,
      currentBorrowerLoanId: null,
      borrowerPhone: null,
    });
    expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
    expect(navigate).toHaveBeenCalledWith("/");
  });
});
