import { getDb } from '../db/connection.js';
import { generateId } from '../utils/security.js';

export function writeAuditLog(params: {
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO audit_logs (id, actor_user_id, action, entity_type, entity_id, metadata_json, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    generateId(),
    params.actorUserId || null,
    params.action,
    params.entityType,
    params.entityId || null,
    params.metadata ? JSON.stringify(params.metadata) : null,
    params.ipAddress || null
  );
}
