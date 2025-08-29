import { BadRequestError, UnauthorizedError } from '@core/error.classes';

import prisma from '@config/db';
import env from '@config/env';
import i18n from '@config/i18n-compat';
import { addLoginNotificationJob, addWelcomeEmailJob } from '@jobs/queue';
import { ResetType } from '@prisma/client';
import emailService from '@services/email.service';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import type {
  ForgotPasswordInput,
  RegisterInput,
  ResetPasswordInput,
  ResetPasswordWithOtpInput,
  VerifyOtpInput,
} from './auth.validation';

const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'access_secret';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'refresh_secret';

export class AuthService {
  private SALT_ROUNDS = 10;

  // নতুন ইউজার রেজিস্টার
  async register(userData: RegisterInput, ip: string, userAgent: string) {
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({ where: { email: userData.email } });
    if (existingUser) throw new Error('User already exists');

    // Password hash করা
    const hashedPassword = await bcrypt.hash(userData.password, this.SALT_ROUNDS);

    // ইউজার তৈরি
    const user = await prisma.user.create({
      data: {
        email: userData.email,
        name: userData.name,
        password: hashedPassword,
        // অন্যান্য প্রয়োজনীয় ফিল্ড
      },
    });

    // Send welcome email
    try {
      await addWelcomeEmailJob(user.email, user.name || 'User', user.role);
    } catch (error) {
      console.error('Failed to queue welcome email:', error);
    }

    // চাইলে এখানে লগ ইত্যাদি করা যায় (ip, userAgent)
    // await this.logUserActivity(user.id, "register", ip, userAgent);

    return user;
  }

  // লগইন ফাংশন (ইমেইল + পাসওয়ার্ড)
  async login(email: string, password: string, ip: string, userAgent: string) {
    const user = await prisma.user.findUnique({ where: { email }, include: { avatar: true } });
    if (!user) throw new UnauthorizedError('Invalid credentials', 'invalid_credentials');
    if (!user?.password) {
      throw new Error('Password not set for user');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) throw new UnauthorizedError('Invalid credentials', 'invalid_credentials');

    // Send login notification email
    try {
      await addLoginNotificationJob(user.email, user.name || 'User', {
        ipAddress: ip,
        userAgent: userAgent,
        location: 'Unknown', // You can add geolocation service here
      });
    } catch (error) {
      console.error('Failed to queue login notification email:', error);
    }

    // JWT টোকেন তৈরি
    const accessToken = this.generateAccessToken(user);
    const refreshToken = this.generateRefreshToken(user);

    // লগ ইত্যাদি করতে পারো

    return { user, accessToken, refreshToken };
  }

  // Access Token & Refresh Token generate করার মেথড
  generateAccessToken(user: any) {
    return jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role,
      },
      JWT_ACCESS_SECRET,
      { expiresIn: '15m' },
    );
  }

  generateRefreshToken(user: any) {
    return jwt.sign(
      {
        userId: user.id,
      },
      JWT_REFRESH_SECRET,
      { expiresIn: '7d' },
    );
  }

  // Refresh Token থেকে নতুন Access Token তৈরি করা
  async refreshAccessToken(refreshToken: string) {
    try {
      const payload = jwt.verify(refreshToken, JWT_REFRESH_SECRET) as { userId: string };

      const user = await prisma.user.findUnique({ where: { id: payload.userId } });
      if (!user) throw new UnauthorizedError('User not found', 'user_not_found');

      const newAccessToken = this.generateAccessToken(user);
      const newRefreshToken = this.generateRefreshToken(user);

      return { accessToken: newAccessToken, newRefreshToken };
    } catch (error) {
      throw new UnauthorizedError('Invalid refresh token', 'invalid_refresh_token');
    }
  }

  // গুগল OAuth বা অন্য OAuth থেকে টোকেন জেনারেট
  async generateAuthTokens(userId: string, email: string, role: string, permissions: string[]) {
    // তোমার টোকেনে permissions যোগ করতে পারো যদি দরকার হয়
    const accessToken = jwt.sign({ userId, email, role, permissions }, JWT_ACCESS_SECRET, {
      expiresIn: '15m',
    });

    const refreshToken = jwt.sign({ userId }, JWT_REFRESH_SECRET, { expiresIn: '7d' });

    return { accessToken, refreshToken };
  }

  // Forgot Password - Generate OTP and/or Reset Link
  async forgotPassword(data: ForgotPasswordInput, ip: string, userAgent: string) {
    const { email } = data;
    
    // Use the verification method from environment variable
    const verificationMethod = env.VERIFICATION_METHOD || 'BOTH';

    // Check if user exists
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      // Don't reveal if user exists or not for security
      return { message: i18n.__('auth.forgot_password_email_sent') };
    }

    // Delete any existing reset tokens for this user
    await prisma.passwordReset.deleteMany({
      where: { email },
    });

    // Generate OTP and token
    const otp = this.generateOTP();
    const token = this.generateResetToken();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Determine the type based on verification method
    let resetType: ResetType;
    switch (verificationMethod) {
      case 'LINK':
        resetType = ResetType.LINK;
        break;
      case 'OTP':
        resetType = ResetType.OTP;
        break;
      case 'BOTH':
      default:
        resetType = ResetType.BOTH;
        break;
    }

    // Create password reset record
    const passwordReset = await prisma.passwordReset.create({
      data: {
        email,
        otp,
        token,
        type: resetType,
        expiresAt,
      },
    });

    // Send email based on verification method
    try {
      const resetUrl = `${process.env.CORS_ORIGIN || 'http://localhost:3000'}/auth/reset-password?token=${token}`;
      
      switch (verificationMethod) {
        case 'LINK':
          await emailService.sendForgotPasswordLinkEmail(email, user.name || 'User', resetUrl);
          break;
        case 'OTP':
          await emailService.sendForgotPasswordOtpEmail(email, user.name || 'User', otp);
          break;
        case 'BOTH':
        default:
          await emailService.sendForgotPasswordBothEmail(email, user.name || 'User', otp, resetUrl);
          break;
      }
    } catch (error) {
      console.error('Failed to send forgot password email:', error);
      throw new BadRequestError('Failed to send email', 'errors.failed_to_send_email');
    }

    // Log the activity
    await this.logUserActivity(user.id, 'FORGOT_PASSWORD_REQUEST', ip, userAgent);

    return { message: i18n.__('auth.forgot_password_email_sent') };
  }

  // Verify OTP
  async verifyOtp(data: VerifyOtpInput) {
    const { email, otp } = data;

    const passwordReset = await prisma.passwordReset.findFirst({
      where: {
        email,
        otp,
        expiresAt: { gt: new Date() },
        usedAt: null,
      },
    });

    if (!passwordReset) {
      throw new BadRequestError(
        i18n.__('errors.invalid_or_expired_otp'),
        'errors.invalid_or_expired_otp',
      );
    }

    return { message: i18n.__('auth.otp_verified_successfully') };
  }

  // Reset Password with Token
  async resetPassword(data: ResetPasswordInput, ip: string, userAgent: string) {
    const { token, password } = data;

    const passwordReset = await prisma.passwordReset.findFirst({
      where: {
        token,
        expiresAt: { gt: new Date() },
        usedAt: null,
      },
    });

    if (!passwordReset) {
      throw new BadRequestError(
        i18n.__('errors.invalid_or_expired_token'),
        'errors.invalid_or_expired_token',
      );
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(password, this.SALT_ROUNDS);

    // Update user password
    const user = await prisma.user.update({
      where: { email: passwordReset.email },
      data: { password: hashedPassword },
    });

    // Mark reset token as used
    await prisma.passwordReset.update({
      where: { id: passwordReset.id },
      data: { usedAt: new Date() },
    });

    // Log the activity
    await this.logUserActivity(user.id, 'PASSWORD_RESET', ip, userAgent);

    return { message: i18n.__('auth.password_reset_successful') };
  }

  // Reset Password with OTP
  async resetPasswordWithOtp(data: ResetPasswordWithOtpInput, ip: string, userAgent: string) {
    const { email, otp, password } = data;

    const passwordReset = await prisma.passwordReset.findFirst({
      where: {
        email,
        otp,
        expiresAt: { gt: new Date() },
        usedAt: null,
      },
    });

    if (!passwordReset) {
      throw new BadRequestError(
        i18n.__('errors.invalid_or_expired_otp'),
        'errors.invalid_or_expired_otp',
      );
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(password, this.SALT_ROUNDS);

    // Update user password
    const user = await prisma.user.update({
      where: { email: passwordReset.email },
      data: { password: hashedPassword },
    });

    // Mark reset token as used
    await prisma.passwordReset.update({
      where: { id: passwordReset.id },
      data: { usedAt: new Date() },
    });

    // Log the activity
    await this.logUserActivity(user.id, 'PASSWORD_RESET_WITH_OTP', ip, userAgent);

    return { message: i18n.__('auth.password_reset_successful') };
  }

  // Generate 6-digit OTP
  private generateOTP(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  // Generate reset token
  private generateResetToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  // Log user activity
  private async logUserActivity(userId: string, action: string, ip: string, userAgent: string) {
    try {
      await prisma.auditLog.create({
        data: {
          entityType: 'user',
          entityId: userId,
          action,
          changedBy: userId,
          ipAddress: ip,
          userAgent,
          timestamp: new Date(),
        },
      });
    } catch (error) {
      console.error('Failed to log user activity:', error);
    }
  }
}
