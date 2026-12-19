import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ApprovalCenter from "../pages/ApprovalCenter";
import { AuthContext } from "../context/AuthContext";
import { api } from "../services/api";
import { toast } from "sonner";

vi.mock("../services/api", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn()
  }
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn()
  }
}));

test("successful rejection closes the dialog and does not show a failure toast", async () => {
  api.get.mockResolvedValue({
    data: {
      data: {
        items: [{
          _id: "deployment-1",
          identifier: "DEP-0001",
          application: { name: "Payments" },
          environment: "production",
          riskSnapshot: { score: 60, riskLevel: "MEDIUM" },
          requestedBy: { name: "Developer" }
        }]
      }
    }
  });
  api.post.mockResolvedValue({ data: { message: "Deployment rejected" } });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AuthContext.Provider value={{ user: { role: "REVIEWER" } }}>
          <ApprovalCenter />
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>
  );

  fireEvent.click(await screen.findByRole("button", { name: "Reject" }));
  fireEvent.change(screen.getByLabelText("Rejection reason"), {
    target: { value: "Please add rollout evidence before resubmission." }
  });
  fireEvent.click(screen.getByRole("button", { name: "Reject deployment" }));

  await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Deployment rejected"));
  expect(toast.error).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(api.post).toHaveBeenCalledWith("/deployments/deployment-1/reject", {
    reason: "Please add rollout evidence before resubmission."
  });
});
