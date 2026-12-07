import AuditLog from '../models/AuditLog.js';
export async function audit(actor, action, resource, resourceId, session) {
  await AuditLog.create([{ actor, action, resource, resourceId }], session ? { session } : {});
}
