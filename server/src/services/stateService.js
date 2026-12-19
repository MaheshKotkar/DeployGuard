const transitions = {
  DRAFT: ["PENDING_APPROVAL", "CANCELLED"],
  PENDING_APPROVAL: ["APPROVED", "REJECTED", "CANCELLED"],
  APPROVED: ["IN_PROGRESS", "CANCELLED"],
  REJECTED: ["DRAFT"],
  IN_PROGRESS: ["SUCCESSFUL", "FAILED"],
  FAILED: ["ROLLED_BACK"],
  SUCCESSFUL: [],
  ROLLED_BACK: [],
  CANCELLED: []
};

export function canTransition(from, to) {
  return Boolean(transitions[from]?.includes(to));
}

export function assertTransition(from, to) {
  if (!canTransition(from, to)) {
    const error = new Error(`Invalid deployment state transition: ${from} -> ${to}`);
    error.status = 409;
    error.code = "INVALID_TRANSITION";
    throw error;
  }
}
