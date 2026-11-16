import { storage } from "./storage";
import { smsService } from "./sms-service";
import type { Otp } from "@shared/schema";

// OTP Configuration
const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = 5;

/**
 * Generate a random numeric OTP code
 */
function generateOtpCode(length: number = OTP_LENGTH): string {
  let otp = "";
  for (let i = 0; i < length; i++) {
    otp += Math.floor(Math.random() * 10).toString();
  }
  return otp;
}

/**
 * Send OTP message using SMS
 */
async function sendSmsOtp(phone: string, code: string): Promise<boolean> {
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🔐 [OTP Service] Starting OTP send process...');
  console.log(`🔐 [OTP Service] Phone number: ${phone}`);
  console.log(`🔐 [OTP Service] OTP code: ${code}`);
  console.log(`🔐 [OTP Service] Timestamp: ${new Date().toISOString()}`);

  // Check if SMS service is configured
  if (!smsService.isConfigured()) {
    console.error('❌ [OTP Service] SMS service is not configured!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    return false;
  }

  console.log('✅ [OTP Service] SMS service is configured');

  const smsBody = `Your verification code is ${code}`;
  console.log(`📝 [OTP Service] SMS body: ${smsBody}`);

  try {
    const smsResult = await smsService.sendSmsMessage({
      to: phone,
      body: smsBody,
    });

    console.log(`📊 [OTP Service] SMS send result:`, JSON.stringify(smsResult, null, 2));

    if (!smsResult.success) {
      console.error(`❌ [OTP Service] Failed to send SMS OTP to ${phone}`);
      console.error(`❌ [OTP Service] Error: ${smsResult.error}`);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      return false;
    }

    console.log(`✅ [OTP Service] SMS OTP sent successfully to ${phone}`);
    console.log(`✅ [OTP Service] Message ID: ${smsResult.messageId || 'N/A'}`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    return true;
  } catch (error: any) {
    console.error(`❌ [OTP Service] Exception in sendSmsOtp:`);
    console.error(`❌ [OTP Service] Error:`, error);
    console.error(`❌ [OTP Service] Stack:`, error.stack);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    return false;
  }
}

export interface RequestOtpParams {
  phone: string;
  firstName?: string;
  lastName?: string;
  accountType?: string; // '1' | '2' | '3' -> موسسة | شركة | فرد
}

export class OtpService {
  /**
   * Request OTP - Generate and send OTP to phone number
   */
  async requestOtp(
    params: RequestOtpParams
  ): Promise<{ success: boolean; expiresAt: Date }> {
    const { phone, firstName, lastName, accountType } = params;
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🔐 [OTP Service] ===== OTP REQUEST STARTED =====');
    console.log(`🔐 [OTP Service] Phone: ${phone}`);
    console.log(`🔐 [OTP Service] Request time: ${new Date().toISOString()}`);

    try {
      // Generate OTP code
      const code = generateOtpCode();
      console.log(`🔐 [OTP Service] Generated OTP code: ${code}`);

      // Calculate expiry time
      const expiresAt = new Date();
      expiresAt.setMinutes(expiresAt.getMinutes() + OTP_EXPIRY_MINUTES);
      console.log(`🔐 [OTP Service] OTP expires at: ${expiresAt.toISOString()}`);
      console.log(`🔐 [OTP Service] OTP valid for: ${OTP_EXPIRY_MINUTES} minutes`);

      // Save OTP to database
      console.log(`💾 [OTP Service] Saving OTP to database...`);
      try {
        await storage.createOtp({
          phone,
          firstName,
          lastName,
          accountType,
          code,
          expiresAt,
          used: false,
        });
        console.log(`✅ [OTP Service] OTP saved to database successfully`);
      } catch (dbError: any) {
        console.error(`❌ [OTP Service] Failed to save OTP to database:`);
        console.error(`❌ [OTP Service] Error:`, dbError);
        console.error(`❌ [OTP Service] Stack:`, dbError.stack);
        throw dbError;
      }

      // Send SMS OTP
      console.log(`📤 [OTP Service] Attempting to send SMS OTP...`);
      const smsSent = await sendSmsOtp(phone, code);
      
      if (!smsSent) {
        console.error(`⚠️ [OTP Service] SMS sending failed, but OTP was saved to database`);
        console.error(`⚠️ [OTP Service] User can still verify using the saved OTP`);
      }

      // Clean up old OTPs
      console.log(`🧹 [OTP Service] Cleaning up expired OTPs...`);
      try {
        await storage.cleanupExpiredOtps();
        console.log(`✅ [OTP Service] Cleanup completed`);
      } catch (cleanupError: any) {
        console.warn(`⚠️ [OTP Service] Cleanup failed (non-critical):`, cleanupError.message);
      }

      console.log(`✅ [OTP Service] ===== OTP REQUEST COMPLETED =====`);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

      return {
        success: true,
        expiresAt,
      };
    } catch (error: any) {
      console.error(`❌ [OTP Service] ===== OTP REQUEST FAILED =====`);
      console.error(`❌ [OTP Service] Error:`, error);
      console.error(`❌ [OTP Service] Stack:`, error.stack);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      throw error;
    }
  }

  /**
   * Verify OTP - Check if OTP is valid and not expired
   * Returns OTP data when valid (for firstName, lastName, accountType)
   */
  async verifyOtp(
    phone: string,
    code: string
  ): Promise<{ valid: boolean; error?: string; otp?: Otp }> {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🔍 [OTP Service] ===== OTP VERIFICATION STARTED =====');
    console.log(`🔍 [OTP Service] Phone: ${phone}`);
    console.log(`🔍 [OTP Service] Provided code: ${code}`);
    console.log(`🔍 [OTP Service] Verification time: ${new Date().toISOString()}`);

    try {
      // Get the latest OTP for this phone
      console.log(`🔍 [OTP Service] Fetching OTP from database...`);
      const otp = await storage.getLatestOtpByPhone(phone);

      if (!otp) {
        console.error(`❌ [OTP Service] No OTP found for phone number: ${phone}`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        return { valid: false, error: "No OTP found for this phone number" };
      }

      console.log(`✅ [OTP Service] OTP found in database:`);
      console.log(`   - OTP ID: ${otp.id}`);
      console.log(`   - Stored code: ${otp.code}`);
      console.log(`   - Created at: ${otp.createdAt}`);
      console.log(`   - Expires at: ${otp.expiresAt}`);
      console.log(`   - Used: ${otp.used}`);

      // Check if OTP has been used
      if (otp.used) {
        console.error(`❌ [OTP Service] OTP has already been used`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        return { valid: false, error: "OTP has already been used" };
      }

      // Check if OTP is expired
      const now = new Date();
      const expiresAt = new Date(otp.expiresAt);
      console.log(`🔍 [OTP Service] Current time: ${now.toISOString()}`);
      console.log(`🔍 [OTP Service] Expiry time: ${expiresAt.toISOString()}`);
      
      if (now > expiresAt) {
        const expiredMinutes = Math.floor((now.getTime() - expiresAt.getTime()) / 60000);
        console.error(`❌ [OTP Service] OTP has expired (expired ${expiredMinutes} minutes ago)`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        return { valid: false, error: "OTP has expired" };
      }

      // Check if code matches
      console.log(`🔍 [OTP Service] Comparing codes:`);
      console.log(`   - Provided: "${code}"`);
      console.log(`   - Stored: "${otp.code}"`);
      console.log(`   - Match: ${otp.code === code}`);
      
      if (otp.code !== code) {
        console.error(`❌ [OTP Service] Code mismatch`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        return { valid: false, error: "Invalid OTP code" };
      }

      // Mark OTP as used
      console.log(`✅ [OTP Service] Code matches! Marking OTP as used...`);
      await storage.markOtpAsUsed(otp.id);
      console.log(`✅ [OTP Service] OTP marked as used`);

      console.log(`✅ [OTP Service] ===== OTP VERIFICATION SUCCESSFUL =====`);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      return { valid: true, otp };
    } catch (error: any) {
      console.error(`❌ [OTP Service] ===== OTP VERIFICATION FAILED =====`);
      console.error(`❌ [OTP Service] Error:`, error);
      console.error(`❌ [OTP Service] Stack:`, error.stack);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      return { valid: false, error: error.message || "Verification failed" };
    }
  }

  /**
   * Get OTP for debugging (for testing without SMS)
   * TODO: Remove this in production or restrict to development environment
   */
  async getOtpForDebug(phone: string): Promise<Otp | undefined> {
    return await storage.getLatestOtpByPhone(phone);
  }
}

export const otpService = new OtpService();
