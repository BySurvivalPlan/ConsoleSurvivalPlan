import admin from "firebase-admin";
import { storage } from "./storage";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// تهيئة Firebase Admin SDK
// البحث عن الملف في مجلد المشروع (للتطوير) أو مجلد dist (للإنتاج)
let serviceAccountPath = path.resolve(
  __dirname,
  "../al-najat-firebase-adminsdk-fbsvc-38c9d192e9.json"
);

// إذا لم يكن الملف موجود في مجلد dist، ابحث في مجلد المشروع
if (!fs.existsSync(serviceAccountPath)) {
  serviceAccountPath = path.resolve(
    __dirname,
    "../../al-najat-firebase-adminsdk-fbsvc-38c9d192e9.json"
  );
}

// التحقق من وجود ملف Firebase
if (!fs.existsSync(serviceAccountPath)) {
  console.error(`❌ Firebase service account file not found at: ${serviceAccountPath}`);
  throw new Error("Firebase service account file not found");
}

let firebaseApp;
try {
  // التحقق من أن admin معرّف
  if (!admin) {
    throw new Error("Firebase Admin SDK not loaded");
  }

  if (!admin.apps || !Array.isArray(admin.apps) || admin.apps.length === 0) {
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccountPath),
    });
    console.log("✅ Firebase Admin SDK initialized successfully");
  } else {
    firebaseApp = admin.apps[0];
  }
} catch (error) {
  console.error("❌ Failed to initialize Firebase Admin SDK:", error);
  throw error;
}

export interface NotificationData {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export class NotificationService {
  /**
   * إرسال إشعار إلى token واحد
   */
  async sendNotification(
    token: string,
    title: string,
    body: string,
    data?: Record<string, string>
  ): Promise<{ success: boolean; error?: string }> {
    try {
      if (!token) {
        return { success: false, error: "Token مطلوب" };
      }

      const message = {
        token: token,
        notification: {
          title: title,
          body: body,
        },
        data: data || {},
      };

      const response = await admin.messaging().send(message);

      console.log("✅ تم إرسال الإشعار:", response);
      return { success: true };
    } catch (error: any) {
      console.error("❌ خطأ في إرسال الإشعار:", error);

      // معالجة أنواع الأخطاء المختلفة
      if (error.code === "messaging/invalid-registration-token") {
        return { success: false, error: "Token غير صالح" };
      } else if (error.code === "messaging/registration-token-not-registered") {
        return { success: false, error: "Token غير مسجل" };
      } else if (error.code === "messaging/server-unavailable") {
        return { success: false, error: "خادم Firebase غير متاح" };
      }

      return { success: false, error: error.message || "خطأ غير معروف" };
    }
  }

  /**
   * إرسال إشعار إلى مستخدم معين باستخدام userId
   */
  async sendNotificationToUser(
    userId: string,
    title: string,
    body: string,
    data?: Record<string, string>
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const user = await storage.getUser(userId);
      if (!user) {
        return { success: false, error: "المستخدم غير موجود" };
      }

      if (!user.notificationToken) {
        console.log(`⚠️ المستخدم ${userId} لا يملك notification token`);
        return { success: false, error: "لا يوجد notification token للمستخدم" };
      }

      return await this.sendNotification(
        user.notificationToken,
        title,
        body,
        data
      );
    } catch (error: any) {
      console.error("❌ خطأ في إرسال الإشعار للمستخدم:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * إرسال إشعار إلى عميل معين باستخدام customerId
   */
  async sendNotificationToCustomer(
    customerId: string,
    title: string,
    body: string,
    data?: Record<string, string>
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const customer = await storage.getCustomer(customerId);
      if (!customer) {
        return { success: false, error: "العميل غير موجود" };
      }

      if (!customer.notificationToken) {
        console.log(`⚠️ العميل ${customerId} لا يملك notification token`);
        return { success: false, error: "لا يوجد notification token للعميل" };
      }

      return await this.sendNotification(
        customer.notificationToken,
        title,
        body,
        data
      );
    } catch (error: any) {
      console.error("❌ خطأ في إرسال الإشعار للعميل:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * إرسال إشعار إلى مستخدم أو عميل (يحاول البحث في كلا الجدولين)
   */
  async sendNotificationToUserOrCustomer(
    id: string,
    title: string,
    body: string,
    data?: Record<string, string>
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // أولاً نبحث في جدول المستخدمين
      const userResult = await this.sendNotificationToUser(id, title, body, data);
      if (userResult.success) {
        return userResult;
      }

      // إذا لم نجد في المستخدمين، نبحث في العملاء
      const customerResult = await this.sendNotificationToCustomer(id, title, body, data);
      if (customerResult.success) {
        return customerResult;
      }

      return { success: false, error: "المستخدم أو العميل غير موجود أو لا يملك notification token" };
    } catch (error: any) {
      console.error("❌ خطأ في إرسال الإشعار:", error);
      return { success: false, error: error.message };
    }
  }

  /**
   * إرسال إشعار إلى عدة مستخدمين
   */
  async sendNotificationToMultipleUsers(
    userIds: string[],
    title: string,
    body: string,
    data?: Record<string, string>
  ): Promise<{
    total: number;
    successful: number;
    failed: number;
    errors: string[];
  }> {
    const results = {
      total: userIds.length,
      successful: 0,
      failed: 0,
      errors: [] as string[],
    };

    for (const userId of userIds) {
      const result = await this.sendNotificationToUser(
        userId,
        title,
        body,
        data
      );
      if (result.success) {
        results.successful++;
      } else {
        results.failed++;
        if (result.error) {
          results.errors.push(`${userId}: ${result.error}`);
        }
      }
    }

    console.log(
      `📊 نتائج إرسال الإشعارات: ${results.successful}/${results.total} نجح`
    );
    return results;
  }

  /**
   * إرسال إشعار إلى جميع الفنيين
   */
  async sendNotificationToAllTechnicians(
    title: string,
    body: string,
    data?: Record<string, string>
  ): Promise<{
    total: number;
    successful: number;
    failed: number;
    errors: string[];
  }> {
    try {
      const allUsers = await storage.listUsers();
      const technicians = allUsers.filter(
        (user) => user.role === "technician" && user.status === "active"
      );

      const technicianIds = technicians.map((tech) => tech.id);
      console.log(`📢 إرسال إشعار لـ ${technicianIds.length} فني`);

      return await this.sendNotificationToMultipleUsers(
        technicianIds,
        title,
        body,
        data
      );
    } catch (error: any) {
      console.error("❌ خطأ في إرسال الإشعار للفنيين:", error);
      return {
        total: 0,
        successful: 0,
        failed: 0,
        errors: [error.message],
      };
    }
  }

  /**
   * إرسال إشعار إلى جميع المدراء والمشرفين النشطين
   */
  async sendNotificationToAdminsAndManagers(
    title: string,
    body: string,
    data?: Record<string, string>
  ): Promise<{
    total: number;
    successful: number;
    failed: number;
    errors: string[];
  }> {
    try {
      const allUsers = await storage.listUsers();
      const staff = allUsers.filter(
        (user) =>
          (user.role === "admin" || user.role === "manager") &&
          user.status === "active"
      );

      const staffIds = staff.map((user) => user.id);
      console.log(`📢 إرسال إشعار لـ ${staffIds.length} مدير/مشرف`);

      return await this.sendNotificationToMultipleUsers(
        staffIds,
        title,
        body,
        data
      );
    } catch (error: any) {
      console.error("❌ خطأ في إرسال الإشعار للمدراء:", error);
      return {
        total: 0,
        successful: 0,
        failed: 0,
        errors: [error.message],
      };
    }
  }
}

export const notificationService = new NotificationService();
