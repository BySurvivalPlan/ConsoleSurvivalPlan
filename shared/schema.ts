import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  varchar,
  timestamp,
  integer,
  boolean,
  numeric,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  role: text("role").notNull().default("technician"),
  status: text("status").notNull().default("active"),
  imageUrl: text("image_url"),
  notificationToken: text("notification_token"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const orders = pgTable("orders", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  titleAr: text("title_ar").notNull(),
  titleEn: text("title_en").notNull(),
  descriptionAr: text("description_ar"),
  descriptionEn: text("description_en"),
  imageUrl: text("image_url"),
  iconName: text("icon_name"),
  status: text("status").notNull().default("active"),
});

export const subOrders = pgTable("sub_orders", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  orderId: varchar("order_id")
    .notNull()
    .references(() => orders.id),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  descriptionAr: text("description_ar"),
  descriptionEn: text("description_en"),
  status: text("status").notNull().default("active"),
});

export const reports = pgTable("reports", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  clientName: text("client_name").notNull(),
  clientAddress: text("client_address"),
  departmentId: varchar("department_id").references(() => orders.id),
  technicianId: varchar("technician_id").references(() => users.id),
  formId: varchar("form_id").references(() => forms.id),
  status: text("status").notNull().default("pending"),
  rating: integer("rating"),
  visitDate: timestamp("visit_date"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const forms = pgTable("forms", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  descriptionAr: text("description_ar"),
  descriptionEn: text("description_en"),
  linkedOrderId: varchar("linked_order_id").references(() => orders.id),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const questions = pgTable("questions", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  formId: varchar("form_id")
    .notNull()
    .references(() => forms.id, { onDelete: "cascade" }),
  labelAr: text("label_ar").notNull(),
  labelEn: text("label_en").notNull(),
  type: text("type").notNull(),
  required: boolean("required").notNull().default(false),
  options: text("options"),
  tableColumns: text("table_columns"),
  noteAr: text("note_ar"),
  noteEn: text("note_en"),
  orderIndex: integer("order_index").notNull(),
});

export const sections = pgTable("sections", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  descriptionAr: text("description_ar"),
  descriptionEn: text("description_en"),
  imageUrl: text("image_url"),
  iconUrl: text("icon_url"),
  status: text("status").notNull().default("active"),
});

export const services = pgTable("services", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  descriptionAr: text("description_ar"),
  descriptionEn: text("description_en"),
  imageUrl: text("image_url"),
  iconUrl: text("icon_url"),
  buyPrice: numeric("buy_price", { precision: 10, scale: 2 }),
  buyDescriptionAr: text("buy_description_ar"),
  buyDescriptionEn: text("buy_description_en"),
  maintenancePrice: numeric("maintenance_price", { precision: 10, scale: 2 }),
  maintenanceDescriptionAr: text("maintenance_description_ar"),
  maintenanceDescriptionEn: text("maintenance_description_en"),
  sectionId: varchar("section_id")
    .notNull()
    .references(() => sections.id),
  formId: varchar("form_id")
    .notNull()
    .references(() => forms.id),
  status: text("status").notNull().default("active"),
});

// Account type: 1 = موسسة (organization), 2 = شركة (company), 3 = فرد (individual)
export const ACCOUNT_TYPES = ["organization", "company", "individual"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const customers = pgTable("customers", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  phone: text("phone").notNull().unique(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  name: text("name"),
  accountType: text("account_type"), // '1' | '2' | '3' -> موسسة | شركة | فرد
  email: text("email"),
  address: text("address"),
  status: text("status").notNull().default("active"),
  notificationToken: text("notification_token"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const otps = pgTable("otps", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  phone: text("phone").notNull(),
  firstName: text("first_name"),
  lastName: text("last_name"),
  accountType: text("account_type"), // '1' | '2' | '3' -> موسسة | شركة | فرد
  code: text("code").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  used: boolean("used").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const customerOrders = pgTable("customer_orders", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  customerId: varchar("customer_id")
    .notNull()
    .references(() => customers.id),
  serviceId: varchar("service_id")
    .notNull()
    .references(() => services.id),
  technicianId: varchar("technician_id").references(() => users.id),
  orderType: text("order_type").notNull(), // 'buy' or 'maintenance'
  fullAddress: text("full_address").notNull(),
  city: text("city").notNull(),
  buildingNumber: text("building_number").notNull(),
  latitude: numeric("latitude", { precision: 10, scale: 8 }),
  longitude: numeric("longitude", { precision: 11, scale: 8 }),
  paymentMethod: text("payment_method").notNull().default("cash_on_delivery"),
  totalPrice: numeric("total_price", { precision: 10, scale: 2 }).notNull(),
  status: text("status").notNull().default("pending"), // pending, confirmed, on_the_way, in_progress, completed, cancelled
  rating: integer("rating"), // Customer rating 1-5 stars
  dueAt: timestamp("due_at"), // optional technician deadline
  lastRemindedAt: timestamp("last_reminded_at"),
  reminderCount: integer("reminder_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const formResponses = pgTable("form_responses", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  customerOrderId: varchar("customer_order_id")
    .notNull()
    .references(() => customerOrders.id),
  formId: varchar("form_id")
    .notNull()
    .references(() => forms.id),
  technicianId: varchar("technician_id")
    .notNull()
    .references(() => users.id),
  answers: text("answers").notNull(), // JSON string containing all answers
  notes: text("notes"), // optional JSON { [questionId]: string }
  images: text("images"), // optional JSON { [questionId]: string[] }
  completedAt: timestamp("completed_at").defaultNow(),
});

export const supportTickets = pgTable("support_tickets", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  technicianId: varchar("technician_id")
    .notNull()
    .references(() => users.id),
  orderId: varchar("order_id").references(() => customerOrders.id),
  type: text("type").notNull(), // 'help' or 'complaint'
  message: text("message").notNull(),
  imageUrl: text("image_url"),
  status: text("status").notNull().default("open"), // open, in_progress, resolved
  adminReply: text("admin_reply"),
  createdAt: timestamp("created_at").defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});

export const socialMediaLinks = pgTable("social_media_links", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  nameAr: text("name_ar").notNull(),
  nameEn: text("name_en").notNull(),
  iconUrl: text("icon_url").notNull(),
  url: text("url").notNull(),
  orderIndex: integer("order_index").notNull().default(0),
  status: text("status").notNull().default("active"),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertOrderSchema = createInsertSchema(orders).omit({
  id: true,
});

export const insertSubOrderSchema = createInsertSchema(subOrders).omit({
  id: true,
});

export const insertReportSchema = createInsertSchema(reports).omit({
  id: true,
  createdAt: true,
});

export const insertFormSchema = createInsertSchema(forms).omit({
  id: true,
  createdAt: true,
});

export const insertQuestionSchema = createInsertSchema(questions).omit({
  id: true,
});

export const insertSectionSchema = createInsertSchema(sections).omit({
  id: true,
});

export const insertServiceSchema = createInsertSchema(services)
  .omit({
    id: true,
  })
  .refine((data) => data.buyPrice || data.maintenancePrice, {
    message: "At least one price (buy or maintenance) must be provided",
    path: ["buyPrice"],
  });

export const insertCustomerSchema = createInsertSchema(customers).omit({
  id: true,
  createdAt: true,
});

export const insertOtpSchema = createInsertSchema(otps).omit({
  id: true,
  createdAt: true,
});

export const insertCustomerOrderSchema = createInsertSchema(customerOrders)
  .omit({
    id: true,
    createdAt: true,
    totalPrice: true,
    rating: true,
  })
  .extend({
    latitude: z.number().nullable().optional(),
    longitude: z.number().nullable().optional(),
  })
  .refine(
    (data) => ["buy", "maintenance", "technician_initiated"].includes(data.orderType),
    {
      message: "Order type must be 'buy', 'maintenance', or 'technician_initiated'",
      path: ["orderType"],
    }
  );

export const insertFormResponseSchema = createInsertSchema(formResponses).omit({
  id: true,
  completedAt: true,
});

export const insertSupportTicketSchema = createInsertSchema(supportTickets)
  .omit({
    id: true,
    createdAt: true,
    resolvedAt: true,
    status: true,
    adminReply: true,
  })
  .refine((data) => ["help", "complaint"].includes(data.type), {
    message: "Type must be 'help' or 'complaint'",
    path: ["type"],
  });

export const insertSocialMediaLinkSchema = createInsertSchema(
  socialMediaLinks
).omit({
  id: true,
});

// User sessions table (managed by connect-pg-simple)
export const userSessions = pgTable("user_sessions", {
  sid: varchar("sid").primaryKey(),
  sess: text("sess").notNull(),
  expire: timestamp("expire").notNull(),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type Order = typeof orders.$inferSelect;

export type InsertSubOrder = z.infer<typeof insertSubOrderSchema>;
export type SubOrder = typeof subOrders.$inferSelect;

export type InsertReport = z.infer<typeof insertReportSchema>;
export type Report = typeof reports.$inferSelect;

export type InsertForm = z.infer<typeof insertFormSchema>;
export type Form = typeof forms.$inferSelect;

export type InsertQuestion = z.infer<typeof insertQuestionSchema>;
export type Question = typeof questions.$inferSelect;

export type InsertSection = z.infer<typeof insertSectionSchema>;
export type Section = typeof sections.$inferSelect;

export type InsertService = z.infer<typeof insertServiceSchema>;
export type Service = typeof services.$inferSelect;
export type ServiceWithRating = Service & {
  averageRating: number | null;
  totalRatings: number;
};

export type InsertCustomer = z.infer<typeof insertCustomerSchema>;
export type Customer = typeof customers.$inferSelect;
export type CustomerWithToken = Customer;

export type InsertOtp = z.infer<typeof insertOtpSchema>;
export type Otp = typeof otps.$inferSelect;

export type InsertCustomerOrder = z.infer<typeof insertCustomerOrderSchema>;
export type CustomerOrder = typeof customerOrders.$inferSelect;

export type InsertFormResponse = z.infer<typeof insertFormResponseSchema>;
export type FormResponse = typeof formResponses.$inferSelect;

export type InsertSocialMediaLink = z.infer<typeof insertSocialMediaLinkSchema>;
export type SocialMediaLink = typeof socialMediaLinks.$inferSelect;

export type InsertSupportTicket = z.infer<typeof insertSupportTicketSchema>;
export type SupportTicket = typeof supportTickets.$inferSelect;
