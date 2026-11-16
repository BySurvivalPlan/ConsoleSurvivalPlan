import twilio from 'twilio';

export interface WhatsAppMessageResult {
  success: boolean;
  error?: string;
  messageId?: string;
}

export interface SendSmsMessageParams {
  to: string;
  body: string;
}

export interface SendWhatsAppMessageParams {
  to: string;
  body: string;
  contentSid?: string;
  contentVariables?: string;
}

/**
 * Twilio WhatsApp service for sending messages
 */
export class TwilioWhatsAppService {
  private client: twilio.Twilio | null = null;
  private whatsappFrom: string;
  private smsFrom: string;

  constructor() {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    this.whatsappFrom = process.env.TWILIO_WHATSAPP_FROM || '';
    this.smsFrom = process.env.TWILIO_SMS_FROM || '';

    if (!accountSid || !authToken) {
      console.warn('[Twilio] Missing TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN. Messages will be logged only.');
      return;
    }

    if (!this.whatsappFrom) {
      console.warn('[Twilio WhatsApp] Missing TWILIO_WHATSAPP_FROM. WhatsApp messages cannot be sent.');
    }

    if (!this.smsFrom) {
      console.warn('[Twilio SMS] Missing TWILIO_SMS_FROM. SMS messages cannot be sent.');
    }

    try {
      this.client = twilio(accountSid, authToken);
      console.log('[Twilio] Twilio client initialized successfully');
    } catch (error) {
      console.error('[Twilio WhatsApp] Failed to initialize Twilio client:', error);
      this.client = null;
    }
  }

  /**
   * Normalize phone number to E.164 format
   */
  private normalizePhoneNumberBase(phone: string): string {
    // Remove any existing whatsapp: prefix
    let cleanPhone = phone.replace(/^whatsapp:/, '');

    // Remove any non-numeric characters except + at the beginning
    cleanPhone = cleanPhone.replace(/[^\d+]/g, '');

    // Ensure it starts with + for international format
    if (!cleanPhone.startsWith('+')) {
      // If it starts with 00, replace with +
      if (cleanPhone.startsWith('00')) {
        cleanPhone = '+' + cleanPhone.slice(2);
      } else {
        // Just add + at the beginning, don't assume any country code
        cleanPhone = '+' + cleanPhone;
      }
    }

    return cleanPhone;
  }

  /**
   * Normalize phone number to WhatsApp format
   * Converts phone numbers to E.164 format with whatsapp: prefix
   */
  private normalizePhoneNumber(phone: string): string {
    const cleanPhone = this.normalizePhoneNumberBase(phone);
    return `whatsapp:${cleanPhone}`;
  }

  /**
   * Normalize phone number for SMS (E.164 without whatsapp: prefix)
   */
  private normalizePhoneNumberForSms(phone: string): string {
    return this.normalizePhoneNumberBase(phone);
  }

  /**
   * Send a WhatsApp message
   */
  async sendWhatsAppMessage({ to, body, contentSid, contentVariables }: SendWhatsAppMessageParams): Promise<WhatsAppMessageResult> {
    const isEnabled = process.env.WHATSAPP_ENABLED === 'true';

    if (!isEnabled) {
      console.log(`[Twilio WhatsApp] DISABLED - Would send to ${to}: ${body}`);
      return { success: true };
    }

    if (!this.client) {
      const error = 'Twilio client not initialized';
      console.error(`[Twilio WhatsApp] ${error}`);
      return { success: false, error };
    }

    if (!this.whatsappFrom) {
      const error = 'TWILIO_WHATSAPP_FROM not configured';
      console.error(`[Twilio WhatsApp] ${error}`);
      return { success: false, error };
    }

    try {
      const normalizedTo = this.normalizePhoneNumber(to);

      console.log(`[Twilio WhatsApp] Sending message to ${normalizedTo}`);

      const message = await this.client.messages.create({
        from: `whatsapp:${this.whatsappFrom}`,
        to: normalizedTo,
        body: contentSid ? '' : body,
        contentSid: contentSid,
        contentVariables: contentVariables,
      });

      console.log(`[Twilio WhatsApp] Message sent successfully: ${message.sid}`);

      return {
        success: true,
        messageId: message.sid,
      };
    } catch (error: any) {
      const errorMessage = error.message || 'Unknown error';
      console.error(`[Twilio WhatsApp] Failed to send message:`, errorMessage);

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Send an SMS message
   */
  async sendSmsMessage({ to, body }: SendSmsMessageParams): Promise<WhatsAppMessageResult> {
    if (!this.client) {
      const error = 'Twilio client not initialized';
      console.error(`[Twilio SMS] ${error}`);
      console.log(`[Twilio SMS] WOULD SEND to ${to}: ${body}`);
      return { success: false, error };
    }

    if (!this.smsFrom) {
      const error = 'SMS sender not configured (TWILIO_SMS_FROM missing)';
      console.error(`[Twilio SMS] ${error}`);
      console.log(`[Twilio SMS] WOULD SEND to ${to}: ${body}`);
      return { success: false, error };
    }

    try {
      const normalizedTo = this.normalizePhoneNumberForSms(to);

      console.log(`[Twilio SMS] Sending message to ${normalizedTo}`);

      const message = await this.client.messages.create({
        from: this.smsFrom,
        to: normalizedTo,
        body,
      });

      console.log(`[Twilio SMS] Message sent successfully: ${message.sid}`);

      return {
        success: true,
        messageId: message.sid,
      };
    } catch (error: any) {
      const errorMessage = error.message || 'Unknown error';
      console.error(`[Twilio SMS] Failed to send message:`, errorMessage);

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Check if the service is properly configured
   */
  isConfigured(): boolean {
    return this.client !== null && !!this.whatsappFrom;
  }

  /**
   * Check if WhatsApp sending is enabled and configured
   */
  isWhatsAppEnabled(): boolean {
    const isEnabled = process.env.WHATSAPP_ENABLED === 'true';
    return isEnabled && this.client !== null && !!this.whatsappFrom;
  }

  /**
   * Check if SMS sending is configured
   */
  isSmsConfigured(): boolean {
    return this.client !== null && !!this.smsFrom;
  }
}

// Singleton instance
export const twilioWhatsAppService = new TwilioWhatsAppService();
