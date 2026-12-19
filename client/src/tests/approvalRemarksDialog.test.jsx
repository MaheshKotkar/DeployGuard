import { fireEvent, render, screen } from "@testing-library/react";
import ReviewRemarksDialog from "../components/ReviewRemarksDialog";

test("requires meaningful approval remarks before submitting", () => {
  const onSubmit = vi.fn();
  render(<ReviewRemarksDialog decision="approve" onSubmit={onSubmit} onClose={vi.fn()} />);

  fireEvent.click(screen.getByRole("button", { name: "Approve deployment" }));
  expect(screen.getByText("Approval remarks must be at least 3 characters.")).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText("Approval remarks"), { target: { value: "Reviewed tests and release plan." } });
  fireEvent.click(screen.getByRole("button", { name: "Approve deployment" }));
  expect(onSubmit).toHaveBeenCalledWith("Reviewed tests and release plan.");
});

test("uses a custom dialog and requires a reason when rejecting", () => {
  const onSubmit = vi.fn();
  render(<ReviewRemarksDialog decision="reject" onSubmit={onSubmit} onClose={vi.fn()} />);

  expect(screen.getByRole("dialog")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Reject deployment" }));
  expect(screen.getByText("Rejection reason must be at least 10 characters.")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Rejection reason"), { target: { value: "Please add rollout evidence." } });
  fireEvent.click(screen.getByRole("button", { name: "Reject deployment" }));
  expect(onSubmit).toHaveBeenCalledWith("Please add rollout evidence.");
});
