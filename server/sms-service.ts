import axios from 'axios';

export interface SmsMessageResult {
  success: boolean;
  error?: string;
  messageId?: string;
}

export interface SendSmsMessageParams {
  to: string;
  body: string;
}

/**
 * SMS service for sending messages via mobile.net.sa API
 */
export class SmsService {
  private apiUrl: string;
  private apiToken: string;
  private senderName: string;

  constructor() {
    this.apiUrl = process.env.SMS_API_URL || 'https://app.mobile.net.sa/api/v1/send';
    this.apiToken = process.env.SMS_API_TOKEN || '';
    this.senderName = process.env.SMS_SENDER_NAME || 'SURVPLAN';

    console.log('🔧 [SMS Service] Initializing SMS Service...');
    console.log(`🔧 [SMS Service] API URL: ${this.apiUrl}`);
    console.log(`🔧 [SMS Service] API Token: ${this.apiToken ? '✅ Set (' + this.apiToken.substring(0, 10) + '...)' : '❌ Missing'}`);
    console.log(`🔧 [SMS Service] Sender Name: ${this.senderName}`);

    if (!this.apiToken) {
      console.error('❌ [SMS Service] Missing SMS_API_TOKEN. Messages will be logged only.');
    } else {
      console.log('✅ [SMS Service] SMS Service initialized successfully');
    }
  }

  /**
   * Normalize phone number format
   * Removes any non-numeric characters except + at the beginning
   */
  private normalizePhoneNumber(phone: string): string {
    console.log(`📞 [SMS Service] Normalizing phone number: ${phone}`);

    // Remove any non-numeric characters except + at the beginning
    let cleanPhone = phone.replace(/[^\d+]/g, '');
    console.log(`📞 [SMS Service] After removing non-numeric: ${cleanPhone}`);

    // Ensure it starts with + for international format
    if (!cleanPhone.startsWith('+')) {
      // If it starts with 00, replace with +
      if (cleanPhone.startsWith('00')) {
        cleanPhone = '+' + cleanPhone.slice(2);
        console.log(`📞 [SMS Service] Replaced 00 with +: ${cleanPhone}`);
      } else {
        // Just add + at the beginning
        cleanPhone = '+' + cleanPhone;
        console.log(`📞 [SMS Service] Added + prefix: ${cleanPhone}`);
      }
    }

    // Remove the + sign for the API (it expects numbers only)
    const finalPhone = cleanPhone.replace(/^\+/, '');
    console.log(`📞 [SMS Service] Final normalized phone (without +): ${finalPhone}`);

    return finalPhone;
  }

  /**
   * Send an SMS message
   */
  async sendSmsMessage({ to, body }: SendSmsMessageParams): Promise<SmsMessageResult> {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📤 [SMS Service] Starting SMS send process...');
    console.log(`📤 [SMS Service] Original phone number: ${to}`);
    console.log(`📤 [SMS Service] Message body length: ${body.length} characters`);
    console.log(`📤 [SMS Service] Message preview: ${body.substring(0, 50)}${body.length > 50 ? '...' : ''}`);

    if (!this.apiToken) {
      const error = 'SMS_API_TOKEN not configured';
      console.error(`❌ [SMS Service] ${error}`);
      console.log(`⚠️ [SMS Service] WOULD SEND to ${to}: ${body}`);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      return { success: false, error };
    }

    try {
      const normalizedTo = this.normalizePhoneNumber(to);
      console.log(`📤 [SMS Service] Normalized phone number (API format): ${normalizedTo}`);

      const requestBody = {
        number: normalizedTo,
        senderName: this.senderName,
        sendAtOption: 'NOW',
        messageBody: body,
        allow_duplicate: false,
      };

      console.log(`📤 [SMS Service] Request URL: ${this.apiUrl}`);
      console.log(`📤 [SMS Service] Request Body:`, JSON.stringify(requestBody, null, 2));
      console.log(`📤 [SMS Service] Authorization Header: Bearer ${this.apiToken.substring(0, 10)}...`);

      const startTime = Date.now();
      console.log(`⏱️ [SMS Service] Sending request at ${new Date().toISOString()}...`);

      try {
        const axiosResponse = await axios.post(this.apiUrl, requestBody, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.apiToken}`,
            'Accept': 'application/json',
          },
          // Align closer to Python requests behaviour
          maxRedirects: 10,
          validateStatus: () => true, // we'll handle status codes manually
        });

        const endTime = Date.now();
        const duration = endTime - startTime;
        console.log(`⏱️ [SMS Service] Request completed in ${duration}ms`);
        console.log(`📥 [SMS Service] Response status: ${axiosResponse.status}`);
        console.log(`📥 [SMS Service] Response headers:`, axiosResponse.headers);
        console.log(`📥 [SMS Service] Response data:`, JSON.stringify(axiosResponse.data, null, 2));

        if (axiosResponse.status >= 200 && axiosResponse.status < 300) {
          const result: any = axiosResponse.data?.data?.message ?? axiosResponse.data;
          console.log(`✅ [SMS Service] Message sent successfully!`);
          console.log(`✅ [SMS Service] Message ID: ${result.id || result.messageId || 'unknown'}`);
          console.log(`✅ [SMS Service] Phone format used: ${normalizedTo}`);
          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

          return {
            success: true,
            messageId: result.id || result.messageId || 'unknown',
          };
        } else {
          console.error(`❌ [SMS Service] Request failed:`);
          console.error(`❌ [SMS Service] Status: ${axiosResponse.status}`);
          console.error(`❌ [SMS Service] Error response:`, JSON.stringify(axiosResponse.data, null, 2));

          return {
            success: false,
            error: `API returned ${axiosResponse.status}: ${JSON.stringify(axiosResponse.data)}`,
          };
        }
      } catch (axiosError: any) {
        console.error(`❌ [SMS Service] Axios error:`, axiosError);
        return {
          success: false,
          error: axiosError.message || 'Axios request failed',
        };
      }
    } catch (error: any) {
      const errorMessage = error.message || 'Unknown error';
      console.error(`❌ [SMS Service] Exception occurred while sending message:`);
      console.error(`❌ [SMS Service] Error type: ${error.constructor.name}`);
      console.error(`❌ [SMS Service] Error message: ${errorMessage}`);
      console.error(`❌ [SMS Service] Error stack:`, error.stack);
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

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
    return !!this.apiToken;
  }
}

// Singleton instance
export const smsService = new SmsService();
