import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("../services/api", () => ({ api }));

import { AuthProvider, useAuth } from "../context/AuthContext";

function AuthProbe() {
  const { login, user } = useAuth();
  const [errorCode, setErrorCode] = useState("");
  const attemptReviewerLogin = async () => {
    try {
      await login({ email: "developer@example.com", password: "password" }, "REVIEWER");
    } catch (error) {
      setErrorCode(error.code);
    }
  };
  return (
    <>
      <button onClick={attemptReviewerLogin}>Sign in as reviewer</button>
      <span>{user?.role || "signed out"}</span>
      {errorCode && <span>{errorCode}</span>}
    </>
  );
}

describe("role-specific authentication", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockRejectedValue(new Error("Unauthenticated"));
  });

  it("clears a mismatched session and does not authenticate the wrong role", async () => {
    api.post
      .mockResolvedValueOnce({ data: { data: { user: { id: "developer-id", role: "DEVELOPER" } } } })
      .mockResolvedValueOnce({ data: { success: true } });
    render(<AuthProvider><AuthProbe/></AuthProvider>);

    fireEvent.click(screen.getByRole("button", { name: "Sign in as reviewer" }));

    await waitFor(() => expect(screen.getByText("ROLE_MISMATCH")).toBeInTheDocument());
    expect(api.post).toHaveBeenNthCalledWith(1, "/auth/login", { email: "developer@example.com", password: "password" });
    expect(api.post).toHaveBeenNthCalledWith(2, "/auth/logout");
    expect(screen.getByText("signed out")).toBeInTheDocument();
  });
});
