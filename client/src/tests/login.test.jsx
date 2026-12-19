import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { vi } from "vitest";
import { AuthContext } from "../context/AuthContext";
import Login from "../pages/Login";

test("login form renders validation fields", () => {
  render(<MemoryRouter><AuthContext.Provider value={{user:null,login:async()=>{},register:async()=>{}}}><Login /></AuthContext.Provider></MemoryRouter>);
  expect(screen.getByRole("heading", { name: /sign in/i })).toBeInTheDocument();
  expect(screen.getByLabelText("Email")).toBeInTheDocument();
  expect(screen.getByLabelText("Password")).toBeInTheDocument();
});

test("reviewer sign-in has no account creation link and enters the approval queue", async () => {
  const user = userEvent.setup();
  const login = vi.fn().mockResolvedValue({ role: "REVIEWER" });
  render(
    <MemoryRouter initialEntries={["/reviewer-login"]}>
      <AuthContext.Provider value={{ user: null, login, logout: vi.fn() }}>
        <Routes>
          <Route path="/reviewer-login" element={<Login expectedRole="REVIEWER"/>}/>
          <Route path="/approvals" element={<h1>Approval queue</h1>}/>
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  );

  expect(screen.getByRole("heading", { name: "Reviewer sign in" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /create .*account/i })).not.toBeInTheDocument();
  await user.type(screen.getByLabelText("Email"), "reviewer@example.com");
  await user.type(screen.getByLabelText("Password"), "reviewer-password");
  await user.click(screen.getByRole("button", { name: "Sign in" }));

  expect(login).toHaveBeenCalledWith({ email: "reviewer@example.com", password: "reviewer-password" }, "REVIEWER");
  expect(await screen.findByRole("heading", { name: "Approval queue" })).toBeInTheDocument();
});

test("reviewer login reports mismatched account role without navigating", async () => {
  const user = userEvent.setup();
  const login = vi.fn().mockRejectedValue(Object.assign(new Error("This account does not have Reviewer access."), { code: "ROLE_MISMATCH" }));
  render(
    <MemoryRouter initialEntries={["/reviewer-login"]}>
      <AuthContext.Provider value={{ user: null, login, logout: vi.fn() }}>
        <Routes>
          <Route path="/reviewer-login" element={<Login expectedRole="REVIEWER"/>}/>
          <Route path="/approvals" element={<h1>Approval queue</h1>}/>
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  );

  await user.type(screen.getByLabelText("Email"), "developer@example.com");
  await user.type(screen.getByLabelText("Password"), "developer-password");
  await user.click(screen.getByRole("button", { name: "Sign in" }));

  await waitFor(() => expect(login).toHaveBeenCalledWith({ email: "developer@example.com", password: "developer-password" }, "REVIEWER"));
  expect(screen.getByRole("heading", { name: "Reviewer sign in" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Approval queue" })).not.toBeInTheDocument();
});
