import { BaseService } from '@core/base.service';
import { PrismaClient, type User } from '@prisma/client';

export class UserService extends BaseService<User> {
  constructor() {
    const prisma = new PrismaClient();
    super(prisma.user);
  }

  // Override the base methods to add user-specific logic if needed
  async createUser(
    userData: any,
    changedBy?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<User> {
    return this.create(userData, changedBy, ipAddress, userAgent);
  }

  async updateUser(
    id: string,
    userData: any,
    changedBy?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<User> {
    return this.update(id, userData, changedBy, ipAddress, userAgent);
  }

  async softDeleteUser(
    id: string,
    changedBy?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<User> {
    return this.softDelete(id, changedBy, ipAddress, userAgent);
  }
}
