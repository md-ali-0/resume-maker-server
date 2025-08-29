import prisma from "@config/db"
import logger from "@config/winston"
import type { AuditLog, PrismaClient } from "@prisma/client"

// Define a generic type for Prisma models
type PrismaModel = keyof PrismaClient

/**
 * Utility class for logging audit trails.
 */
export class AuditLogUtil {
  /**
   * Logs an audit event to the database.
   * @param entityType The type of entity being audited (e.g., 'User', 'Post').
   * @param entityId The ID of the entity.
   * @param action The action performed (e.g., 'CREATE', 'UPDATE', 'DELETE', 'LOGIN').
   * @param oldValue The state of the entity before the change (optional).
   * @param newValue The state of the entity after the change (optional).
   * @param changedBy The ID of the user who performed the action (optional).
   * @param ipAddress The IP address from which the action originated (optional).
   * @param userAgent The user agent string of the client (optional).
   */
  async logAudit(
    entityType: PrismaModel,
    entityId: string,
    action: string,
    oldValue: any = null,
    newValue: any = null,
    changedBy: string | null = null,
    ipAddress: string | null = null,
    userAgent: string | null = null,
  ): Promise<AuditLog | null> {
    try {
      const auditLog = await prisma.auditLog.create({
        data: {
          entityType: entityType as string, // Cast to string as PrismaModel is a union of string literals
          entityId: entityId,
          action: action,
          oldValue: oldValue ? JSON.parse(JSON.stringify(oldValue)) : null, // Ensure JSON compatibility
          newValue: newValue ? JSON.parse(JSON.stringify(newValue)) : null, // Ensure JSON compatibility
          changedBy: changedBy,
          ipAddress: ipAddress,
          userAgent: userAgent,
          // Link to specific entities if IDs are provided
          userId: entityType === "user" ? entityId : changedBy,
          postId: entityType === "post" ? entityId : undefined,
          fileId: entityType === "file" ? entityId : undefined,
          commentId: entityType === "comment" ? entityId : undefined,
        },
      })
      logger.debug(`Audit Logged: ${action} on ${String(entityType)} (ID: ${entityId}) by ${changedBy || "System"}`)
      return auditLog
    } catch (error) {
      logger.error(`Failed to log audit for ${String(entityType)} (ID: ${entityId}, Action: ${action}):`, error)
      return null
    }
  }
}
