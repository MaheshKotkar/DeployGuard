import { canTransition, assertTransition } from "../services/stateService.js";

test("allows valid transitions", () => {
  expect(canTransition("DRAFT","PENDING_APPROVAL")).toBe(true);
  expect(canTransition("IN_PROGRESS","SUCCESSFUL")).toBe(true);
  expect(canTransition("FAILED","ROLLED_BACK")).toBe(true);
});

test("rejects invalid transitions", () => {
  expect(canTransition("SUCCESSFUL","DRAFT")).toBe(false);
  expect(() => assertTransition("SUCCESSFUL","DRAFT")).toThrow(/Invalid deployment state transition/);
});
