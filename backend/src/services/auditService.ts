import { Types } from 'mongoose';
import { AuditLog } from '../models/AuditLog';

export interface AuditInput {
  actor?: Types.ObjectId | string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  beforeSnapshot?: Record<string, unknown>;
  afterSnapshot?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  note?: string;
}

export const recordAuditLog = async (input: AuditInput): Promise<void> => {
  try {
    await AuditLog.create({
      actor: input.actor ? new Types.ObjectId(input.actor) : undefined,
      actorRole: input.actorRole,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      beforeSnapshot: input.beforeSnapshot,
      afterSnapshot: input.afterSnapshot,
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      note: input.note,
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record audit log:', err);
  }
};
