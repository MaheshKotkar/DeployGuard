import ActivityLog from "../models/ActivityLog.js";

export async function logActivity({ actor, action, application = null, deployment = null, previousState = null, newState = null, metadata = {} }) {
  await ActivityLog.create({
    actor: actor._id, actorName: actor.name, action, application, deployment,
    previousState, newState, metadata
  });
}
