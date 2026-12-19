import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Applications from "../pages/Applications";
import { api } from "../services/api";

vi.mock("../services/api", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn()
  }
}));

function renderApplications() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter><Applications /></MemoryRouter>
    </QueryClientProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: /create application/i }));
}

test("shows a clear duplicate-slug validation message", async () => {
  api.get.mockResolvedValue({ data: { data: [] } });
  api.post.mockRejectedValue({
    response: {
      status: 409,
      data: {
        message: "An application with this slug already exists",
        errors: [{ field: "slug", message: "This slug is already in use." }]
      }
    }
  });
  renderApplications();
  fireEvent.change(screen.getByLabelText("Application name"), { target: { value: "Payments" } });
  fireEvent.change(screen.getByLabelText("Unique slug"), { target: { value: "payments" } });
  fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Handles payment requests." } });
  fireEvent.click(screen.getByRole("button", { name: /create application/i }));

  await waitFor(() => expect(screen.getByText("This slug is already in use.")).toBeInTheDocument());
});

test("shows required-field validation for an empty application name", async () => {
  api.get.mockResolvedValue({ data: { data: [] } });
  renderApplications();
  fireEvent.click(screen.getByRole("button", { name: /create application/i }));
  expect(await screen.findByText("Application name must be at least 2 characters.")).toBeInTheDocument();
  expect(screen.getByText("Description must be at least 3 characters.")).toBeInTheDocument();
  expect(api.post).not.toHaveBeenCalled();
});

test("rejects and explains an invalid repository URL", async () => {
  api.get.mockResolvedValue({ data: { data: [] } });
  renderApplications();
  fireEvent.change(screen.getByLabelText("Application name"), { target: { value: "Payments" } });
  fireEvent.change(screen.getByLabelText("Unique slug"), { target: { value: "payments" } });
  fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Handles payment requests." } });
  fireEvent.change(screen.getByLabelText("Repository URL"), { target: { value: "invalid-url" } });
  fireEvent.click(screen.getByRole("button", { name: /create application/i }));
  expect(await screen.findByText("Enter a valid HTTP or HTTPS repository URL.")).toBeInTheDocument();
  expect(api.post).not.toHaveBeenCalled();
});
