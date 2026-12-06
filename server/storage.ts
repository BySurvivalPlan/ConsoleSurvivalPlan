import {
  users,
  orders,
  subOrders,
  reports,
  forms,
  questions,
  sections,
  services,
  customers,
  otps,
  customerOrders,
  formResponses,
  supportTickets,
  type User,
  type InsertUser,
  type Order,
  type InsertOrder,
  type SubOrder,
  type InsertSubOrder,
  type Report,
  type InsertReport,
  type Form,
  type InsertForm,
  type Question,
  type InsertQuestion,
  type Section,
  type InsertSection,
  type Service,
  type InsertService,
  type ServiceWithRating,
  type Customer,
  type InsertCustomer,
  type Otp,
  type InsertOtp,
  type CustomerOrder,
  type InsertCustomerOrder,
  type FormResponse,
  type InsertFormResponse,
  type SocialMediaLink,
  type InsertSocialMediaLink,
  type SupportTicket,
  type InsertSupportTicket,
  socialMediaLinks,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql, isNotNull, inArray, lt, gte } from "drizzle-orm";

function joinCustomerName(
  firstName: string | null | undefined,
  lastName: string | null | undefined,
): string | undefined {
  const full = [firstName, lastName]
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter((v) => v.length > 0)
    .join(" ");
  return full || undefined;
}

/** Fill `name` from first/last name when it is empty, so every screen shows a name. */
function withCustomerDisplayName(customer: Customer): Customer {
  if (customer.name && customer.name.trim()) return customer;
  const full = joinCustomerName(customer.firstName, customer.lastName);
  return full ? { ...customer, name: full } : customer;
}

const customerNameSql = sql<string | null>`COALESCE(
  NULLIF(TRIM(${customers.name}), ''),
  NULLIF(TRIM(CONCAT_WS(' ', NULLIF(TRIM(${customers.firstName}), ''), NULLIF(TRIM(${customers.lastName}), ''))), '')
)`;

export type DashboardStats = {
  activeOrders: number;
  completedOrders: number;
  reportsThisWeek: number;
  avgRating: number | null;
  sectionActivity: { nameAr: string; nameEn: string; orders: number }[];
  statusBreakdown: { status: string; count: number }[];
  recentReports: {
    id: string;
    reportNumber: string;
    clientName: string;
    technicianName: string;
    date: string | null;
    status: string;
    orderId: string;
  }[];
};

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  findUsersByUsernameInsensitive(username: string, limit?: number): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, user: Partial<InsertUser>): Promise<User | undefined>;
  deleteUser(id: string): Promise<boolean>;
  listUsers(): Promise<User[]>;

  // Orders
  getOrder(id: string): Promise<Order | undefined>;
  listOrders(): Promise<Order[]>;
  createOrder(order: InsertOrder): Promise<Order>;
  updateOrder(id: string, order: Partial<InsertOrder>): Promise<Order | undefined>;
  deleteOrder(id: string): Promise<boolean>;

  // Sub Orders
  getSubOrder(id: string): Promise<SubOrder | undefined>;
  listSubOrdersByOrderId(orderId: string): Promise<SubOrder[]>;
  createSubOrder(subOrder: InsertSubOrder): Promise<SubOrder>;
  updateSubOrder(id: string, subOrder: Partial<InsertSubOrder>): Promise<SubOrder | undefined>;
  deleteSubOrder(id: string): Promise<boolean>;

  // Reports
  getReport(id: string): Promise<Report | undefined>;
  listReports(): Promise<Report[]>;
  createReport(report: InsertReport): Promise<Report>;
  updateReport(id: string, report: Partial<InsertReport>): Promise<Report | undefined>;
  deleteReport(id: string): Promise<boolean>;

  // Forms
  getForm(id: string): Promise<Form | undefined>;
  listForms(): Promise<Form[]>;
  createForm(form: InsertForm): Promise<Form>;
  updateForm(id: string, form: Partial<InsertForm>): Promise<Form | undefined>;
  deleteForm(id: string): Promise<boolean>;

  // Questions
  getQuestion(id: string): Promise<Question | undefined>;
  listQuestionsByFormId(formId: string): Promise<Question[]>;
  createQuestion(question: InsertQuestion): Promise<Question>;
  updateQuestion(id: string, question: Partial<InsertQuestion>): Promise<Question | undefined>;
  deleteQuestion(id: string): Promise<boolean>;

  // Sections
  getSection(id: string): Promise<Section | undefined>;
  listSections(): Promise<Section[]>;
  listActiveSections(): Promise<Section[]>;
  createSection(section: InsertSection): Promise<Section>;
  updateSection(id: string, section: Partial<InsertSection>): Promise<Section | undefined>;
  deleteSection(id: string): Promise<boolean>;

  // Services
  getService(id: string): Promise<Service | undefined>;
  listServices(): Promise<Service[]>;
  listActiveServicesBySectionId(sectionId: string): Promise<ServiceWithRating[]>;
  createService(service: InsertService): Promise<Service>;
  updateService(id: string, service: Partial<InsertService>): Promise<Service | undefined>;
  deleteService(id: string): Promise<boolean>;

  // Customers
  getCustomer(id: string): Promise<Customer | undefined>;
  getCustomerByPhone(phone: string): Promise<Customer | undefined>;
  listCustomers(): Promise<Customer[]>;
  createCustomer(customer: InsertCustomer): Promise<Customer>;
  updateCustomer(id: string, customer: Partial<InsertCustomer>): Promise<Customer | undefined>;
  deleteCustomer(id: string): Promise<boolean>;
  backfillCustomerNames(): Promise<number>;

  // OTPs
  createOtp(otp: InsertOtp): Promise<Otp>;
  getLatestOtpByPhone(phone: string): Promise<Otp | undefined>;
  markOtpAsUsed(id: string): Promise<void>;
  cleanupExpiredOtps(): Promise<void>;

  // Customer Orders
  createCustomerOrder(order: InsertCustomerOrder): Promise<CustomerOrder>;
  getCustomerOrder(id: string): Promise<CustomerOrder | undefined>;
  listCustomerOrders(): Promise<CustomerOrder[]>;
  listCustomerOrdersByCustomerId(customerId: string): Promise<CustomerOrder[]>;
  listCustomerOrdersByTechnicianId(technicianId: string): Promise<CustomerOrder[]>;
  listActiveServicesWithForm(): Promise<Service[]>;
  createTechnicianInitiatedOrder(data: {
    customerId: string;
    serviceId: string;
    technicianId: string;
    fullAddress: string;
    city: string;
    buildingNumber: string;
  }): Promise<CustomerOrder>;
  updateCustomerOrderStatus(id: string, status: string): Promise<CustomerOrder | undefined>;
  updateCustomerOrderRating(id: string, rating: number): Promise<CustomerOrder | undefined>;
  assignOrderToTechnician(
    id: string,
    technicianId: string,
    dueAt?: Date | null,
  ): Promise<CustomerOrder | undefined>;
  updateCustomerOrderDueAt(
    id: string,
    dueAt: Date | null,
  ): Promise<CustomerOrder | undefined>;
  listAssignedUnrespondedOrders(): Promise<CustomerOrder[]>;
  markOrdersReminded(ids: string[]): Promise<void>;

  // Social Media Links
  listActiveSocialMediaLinks(): Promise<SocialMediaLink[]>;
  listAllSocialMediaLinks(): Promise<SocialMediaLink[]>;
  getSocialMediaLink(id: string): Promise<SocialMediaLink | undefined>;
  createSocialMediaLink(link: InsertSocialMediaLink): Promise<SocialMediaLink>;
  updateSocialMediaLink(id: string, link: Partial<InsertSocialMediaLink>): Promise<SocialMediaLink | undefined>;
  deleteSocialMediaLink(id: string): Promise<boolean>;

  // Form Responses
  createFormResponse(data: InsertFormResponse): Promise<FormResponse>;
  getFormResponseByOrderId(customerOrderId: string): Promise<FormResponse | undefined>;
  listFormResponsesByTechnician(technicianId: string): Promise<FormResponse[]>;
  listSubmittedReports(): Promise<SubmittedReportRow[]>;
  getDashboardStats(): Promise<DashboardStats>;

  // Support Tickets
  createSupportTicket(data: InsertSupportTicket): Promise<SupportTicket>;
  getSupportTicket(id: string): Promise<SupportTicket | undefined>;
  listSupportTickets(): Promise<SupportTicket[]>;
  listSupportTicketsByTechnicianId(technicianId: string): Promise<SupportTicket[]>;
  updateSupportTicket(
    id: string,
    data: Partial<Pick<SupportTicket, "status" | "adminReply" | "resolvedAt">>,
  ): Promise<SupportTicket | undefined>;
}

export type SubmittedReportRow = {
  formResponseId: string;
  completedAt: Date | null;
  orderId: string;
  orderType: string;
  status: string;
  fullAddress: string;
  city: string;
  buildingNumber: string;
  customerName: string | null;
  customerPhone: string | null;
  technicianName: string | null;
  serviceNameAr: string | null;
  serviceNameEn: string | null;
};

export class DatabaseStorage implements IStorage {
  // Users
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  /** Users whose username matches ignoring letter case and surrounding spaces. */
  async findUsersByUsernameInsensitive(username: string, limit = 2): Promise<User[]> {
    return await db
      .select()
      .from(users)
      .where(sql`lower(trim(${users.username})) = lower(trim(${username}))`)
      .limit(limit);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateUser(id: string, updateData: Partial<InsertUser>): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set(updateData)
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }

  async deleteUser(id: string): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async listUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  // Orders
  async getOrder(id: string): Promise<Order | undefined> {
    const [order] = await db.select().from(orders).where(eq(orders.id, id));
    return order || undefined;
  }

  async listOrders(): Promise<Order[]> {
    return await db.select().from(orders);
  }

  async createOrder(insertOrder: InsertOrder): Promise<Order> {
    const [order] = await db
      .insert(orders)
      .values(insertOrder)
      .returning();
    return order;
  }

  async updateOrder(id: string, updateData: Partial<InsertOrder>): Promise<Order | undefined> {
    const [order] = await db
      .update(orders)
      .set(updateData)
      .where(eq(orders.id, id))
      .returning();
    return order || undefined;
  }

  async deleteOrder(id: string): Promise<boolean> {
    const result = await db.delete(orders).where(eq(orders.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Sub Orders
  async getSubOrder(id: string): Promise<SubOrder | undefined> {
    const [subOrder] = await db.select().from(subOrders).where(eq(subOrders.id, id));
    return subOrder || undefined;
  }

  async listSubOrdersByOrderId(orderId: string): Promise<SubOrder[]> {
    return await db.select().from(subOrders).where(eq(subOrders.orderId, orderId));
  }

  async createSubOrder(insertSubOrder: InsertSubOrder): Promise<SubOrder> {
    const [subOrder] = await db
      .insert(subOrders)
      .values(insertSubOrder)
      .returning();
    return subOrder;
  }

  async updateSubOrder(id: string, updateData: Partial<InsertSubOrder>): Promise<SubOrder | undefined> {
    const [subOrder] = await db
      .update(subOrders)
      .set(updateData)
      .where(eq(subOrders.id, id))
      .returning();
    return subOrder || undefined;
  }

  async deleteSubOrder(id: string): Promise<boolean> {
    const result = await db.delete(subOrders).where(eq(subOrders.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Reports
  async getReport(id: string): Promise<Report | undefined> {
    const [report] = await db.select().from(reports).where(eq(reports.id, id));
    return report || undefined;
  }

  async listReports(): Promise<Report[]> {
    return await db.select().from(reports).orderBy(desc(reports.createdAt));
  }

  async createReport(insertReport: InsertReport): Promise<Report> {
    const [report] = await db
      .insert(reports)
      .values(insertReport)
      .returning();
    return report;
  }

  async updateReport(id: string, updateData: Partial<InsertReport>): Promise<Report | undefined> {
    const [report] = await db
      .update(reports)
      .set(updateData)
      .where(eq(reports.id, id))
      .returning();
    return report || undefined;
  }

  async deleteReport(id: string): Promise<boolean> {
    const result = await db.delete(reports).where(eq(reports.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Forms
  async getForm(id: string): Promise<Form | undefined> {
    const [form] = await db.select().from(forms).where(eq(forms.id, id));
    return form || undefined;
  }

  async listForms(): Promise<Form[]> {
    return await db.select().from(forms).orderBy(desc(forms.createdAt));
  }

  async createForm(insertForm: InsertForm): Promise<Form> {
    const [form] = await db
      .insert(forms)
      .values(insertForm)
      .returning();
    return form;
  }

  async updateForm(id: string, updateData: Partial<InsertForm>): Promise<Form | undefined> {
    const [form] = await db
      .update(forms)
      .set(updateData)
      .where(eq(forms.id, id))
      .returning();
    return form || undefined;
  }

  async deleteForm(id: string): Promise<boolean> {
    const result = await db.delete(forms).where(eq(forms.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Questions
  async getQuestion(id: string): Promise<Question | undefined> {
    const [question] = await db.select().from(questions).where(eq(questions.id, id));
    return question || undefined;
  }

  async listQuestionsByFormId(formId: string): Promise<Question[]> {
    return await db.select().from(questions).where(eq(questions.formId, formId));
  }

  async createQuestion(insertQuestion: InsertQuestion): Promise<Question> {
    const [question] = await db
      .insert(questions)
      .values(insertQuestion)
      .returning();
    return question;
  }

  async updateQuestion(id: string, updateData: Partial<InsertQuestion>): Promise<Question | undefined> {
    const [question] = await db
      .update(questions)
      .set(updateData)
      .where(eq(questions.id, id))
      .returning();
    return question || undefined;
  }

  async deleteQuestion(id: string): Promise<boolean> {
    const result = await db.delete(questions).where(eq(questions.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Sections
  async getSection(id: string): Promise<Section | undefined> {
    const [section] = await db.select().from(sections).where(eq(sections.id, id));
    return section || undefined;
  }

  async listSections(): Promise<Section[]> {
    return await db.select().from(sections);
  }

  async listActiveSections(): Promise<Section[]> {
    return await db.select().from(sections).where(eq(sections.status, 'active'));
  }

  async createSection(insertSection: InsertSection): Promise<Section> {
    const [section] = await db
      .insert(sections)
      .values(insertSection)
      .returning();
    return section;
  }

  async updateSection(id: string, updateData: Partial<InsertSection>): Promise<Section | undefined> {
    const [section] = await db
      .update(sections)
      .set(updateData)
      .where(eq(sections.id, id))
      .returning();
    return section || undefined;
  }

  async deleteSection(id: string): Promise<boolean> {
    const result = await db.delete(sections).where(eq(sections.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Services
  async getService(id: string): Promise<Service | undefined> {
    const [service] = await db.select().from(services).where(eq(services.id, id));
    return service || undefined;
  }

  async listServices(): Promise<Service[]> {
    return await db.select().from(services);
  }

  async listActiveServicesBySectionId(sectionId: string): Promise<ServiceWithRating[]> {
    const results = await db
      .select({
        service: services,
        averageRating: sql<number | null>`AVG(CASE WHEN ${customerOrders.status} = 'completed' AND ${customerOrders.rating} IS NOT NULL THEN ${customerOrders.rating} ELSE NULL END)`,
        totalRatings: sql<number>`COUNT(CASE WHEN ${customerOrders.status} = 'completed' AND ${customerOrders.rating} IS NOT NULL THEN 1 ELSE NULL END)`,
      })
      .from(services)
      .leftJoin(customerOrders, eq(services.id, customerOrders.serviceId))
      .where(and(eq(services.sectionId, sectionId), eq(services.status, 'active')))
      .groupBy(services.id);

    return results.map(row => ({
      ...row.service,
      averageRating: row.averageRating ? Number(row.averageRating) : null,
      totalRatings: Number(row.totalRatings),
    }));
  }

  async createService(insertService: InsertService): Promise<Service> {
    const [service] = await db
      .insert(services)
      .values(insertService)
      .returning();
    return service;
  }

  async updateService(id: string, updateData: Partial<InsertService>): Promise<Service | undefined> {
    const [service] = await db
      .update(services)
      .set(updateData)
      .where(eq(services.id, id))
      .returning();
    return service || undefined;
  }

  async deleteService(id: string): Promise<boolean> {
    const result = await db.delete(services).where(eq(services.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Customers
  async getCustomer(id: string): Promise<Customer | undefined> {
    const [customer] = await db.select().from(customers).where(eq(customers.id, id));
    return customer ? withCustomerDisplayName(customer) : undefined;
  }

  async getCustomerByPhone(phone: string): Promise<Customer | undefined> {
    const [customer] = await db.select().from(customers).where(eq(customers.phone, phone));
    return customer ? withCustomerDisplayName(customer) : undefined;
  }

  async listCustomers(): Promise<Customer[]> {
    const rows = await db.select().from(customers).orderBy(desc(customers.createdAt));
    return rows.map(withCustomerDisplayName);
  }

  async createCustomer(insertCustomer: InsertCustomer): Promise<Customer> {
    const values = { ...insertCustomer };
    if (!values.name || !String(values.name).trim()) {
      const full = joinCustomerName(values.firstName, values.lastName);
      if (full) values.name = full;
    }
    const [customer] = await db
      .insert(customers)
      .values(values)
      .returning();
    return withCustomerDisplayName(customer);
  }

  async updateCustomer(id: string, updateData: Partial<InsertCustomer>): Promise<Customer | undefined> {
    const data = { ...updateData };
    // The mobile app only sends firstName/lastName when the customer completes
    // their profile. Keep the "name" column (used by the dashboard) in sync.
    const namePartsChanged = data.firstName !== undefined || data.lastName !== undefined;
    const nameProvided = typeof data.name === "string" && data.name.trim().length > 0;
    if (namePartsChanged && !nameProvided) {
      const [current] = await db.select().from(customers).where(eq(customers.id, id));
      if (current) {
        const full = joinCustomerName(
          data.firstName !== undefined ? data.firstName : current.firstName,
          data.lastName !== undefined ? data.lastName : current.lastName,
        );
        if (full) data.name = full;
      }
    }
    const [customer] = await db
      .update(customers)
      .set(data)
      .where(eq(customers.id, id))
      .returning();
    return customer ? withCustomerDisplayName(customer) : undefined;
  }

  /** One-time, idempotent fix for customers saved before the name sync existed. */
  async backfillCustomerNames(): Promise<number> {
    const result = await db.execute(sql`
      UPDATE customers
      SET name = NULLIF(TRIM(CONCAT_WS(' ', NULLIF(TRIM(first_name), ''), NULLIF(TRIM(last_name), ''))), '')
      WHERE (name IS NULL OR TRIM(name) = '')
        AND (COALESCE(TRIM(first_name), '') <> '' OR COALESCE(TRIM(last_name), '') <> '')
    `);
    return (result as any)?.rowCount ?? 0;
  }

  async deleteCustomer(id: string): Promise<boolean> {
    const result = await db.delete(customers).where(eq(customers.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // OTPs
  async createOtp(insertOtp: InsertOtp): Promise<Otp> {
    const [otp] = await db
      .insert(otps)
      .values(insertOtp)
      .returning();
    return otp;
  }

  async getLatestOtpByPhone(phone: string): Promise<Otp | undefined> {
    const [otp] = await db
      .select()
      .from(otps)
      .where(eq(otps.phone, phone))
      .orderBy(desc(otps.createdAt))
      .limit(1);
    return otp || undefined;
  }

  async markOtpAsUsed(id: string): Promise<void> {
    await db
      .update(otps)
      .set({ used: true })
      .where(eq(otps.id, id));
  }

  async cleanupExpiredOtps(): Promise<void> {
    await db.delete(otps).where(sql`${otps.expiresAt} < NOW()`);
  }

  // Customer Orders
  async createCustomerOrder(insertOrder: InsertCustomerOrder): Promise<CustomerOrder> {
    const [order] = await db
      .insert(customerOrders)
      .values(insertOrder)
      .returning();
    return order;
  }

  async getCustomerOrder(id: string): Promise<CustomerOrder | undefined> {
    const [order] = await db.select().from(customerOrders).where(eq(customerOrders.id, id));
    return order || undefined;
  }

  async listCustomerOrders(): Promise<CustomerOrder[]> {
    return await db
      .select()
      .from(customerOrders)
      .orderBy(desc(customerOrders.createdAt));
  }

  async listCustomerOrdersByCustomerId(customerId: string): Promise<CustomerOrder[]> {
    return await db
      .select()
      .from(customerOrders)
      .where(eq(customerOrders.customerId, customerId))
      .orderBy(desc(customerOrders.createdAt));
  }

  async updateCustomerOrderStatus(id: string, status: string): Promise<CustomerOrder | undefined> {
    const [order] = await db
      .update(customerOrders)
      .set({ status })
      .where(eq(customerOrders.id, id))
      .returning();
    return order || undefined;
  }

  async listCustomerOrdersByTechnicianId(technicianId: string): Promise<CustomerOrder[]> {
    return await db
      .select()
      .from(customerOrders)
      .where(eq(customerOrders.technicianId, technicianId))
      .orderBy(desc(customerOrders.createdAt));
  }

  async listActiveServicesWithForm(): Promise<Service[]> {
    const all = await db
      .select()
      .from(services)
      .where(and(eq(services.status, 'active'), isNotNull(services.formId)));
    return all;
  }

  async createTechnicianInitiatedOrder(data: {
    customerId: string;
    serviceId: string;
    technicianId: string;
    fullAddress: string;
    city: string;
    buildingNumber: string;
  }): Promise<CustomerOrder> {
    const [order] = await db
      .insert(customerOrders)
      .values({
        customerId: data.customerId,
        serviceId: data.serviceId,
        technicianId: data.technicianId,
        orderType: "technician_initiated",
        fullAddress: data.fullAddress,
        city: data.city,
        buildingNumber: data.buildingNumber,
        paymentMethod: "cash_on_delivery",
        totalPrice: "0",
        status: "pending_report",
      })
      .returning();
    return order;
  }

  async assignOrderToTechnician(
    id: string,
    technicianId: string,
    dueAt?: Date | null,
  ): Promise<CustomerOrder | undefined> {
    const values: {
      technicianId: string;
      dueAt?: Date | null;
      reminderCount: number;
      lastRemindedAt: Date;
    } = {
      technicianId,
      reminderCount: 0,
      lastRemindedAt: new Date(),
    };
    if (dueAt !== undefined) {
      values.dueAt = dueAt;
    }
    const [order] = await db
      .update(customerOrders)
      .set(values)
      .where(eq(customerOrders.id, id))
      .returning();
    return order || undefined;
  }

  async updateCustomerOrderDueAt(
    id: string,
    dueAt: Date | null,
  ): Promise<CustomerOrder | undefined> {
    const [order] = await db
      .update(customerOrders)
      .set({ dueAt })
      .where(eq(customerOrders.id, id))
      .returning();
    return order || undefined;
  }

  async listAssignedUnrespondedOrders(): Promise<CustomerOrder[]> {
    return await db
      .select()
      .from(customerOrders)
      .where(
        and(
          isNotNull(customerOrders.technicianId),
          inArray(customerOrders.status, ["pending", "confirmed"]),
          lt(customerOrders.reminderCount, 2),
        ),
      );
  }

  async markOrdersReminded(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await db
      .update(customerOrders)
      .set({
        lastRemindedAt: new Date(),
        reminderCount: sql`${customerOrders.reminderCount} + 1`,
      })
      .where(inArray(customerOrders.id, ids));
  }

  async updateCustomerOrderRating(id: string, rating: number): Promise<CustomerOrder | undefined> {
    const [order] = await db
      .update(customerOrders)
      .set({ rating })
      .where(eq(customerOrders.id, id))
      .returning();
    return order || undefined;
  }

  // Form Responses
  async createFormResponse(data: InsertFormResponse): Promise<FormResponse> {
    const [response] = await db
      .insert(formResponses)
      .values(data)
      .returning();
    return response;
  }

  async getFormResponseByOrderId(customerOrderId: string): Promise<FormResponse | undefined> {
    const [response] = await db
      .select()
      .from(formResponses)
      .where(eq(formResponses.customerOrderId, customerOrderId));
    return response || undefined;
  }

  async listFormResponsesByTechnician(technicianId: string): Promise<FormResponse[]> {
    return await db
      .select()
      .from(formResponses)
      .where(eq(formResponses.technicianId, technicianId))
      .orderBy(desc(formResponses.completedAt));
  }

  async listSubmittedReports(): Promise<SubmittedReportRow[]> {
    return await db
      .select({
        formResponseId: formResponses.id,
        completedAt: formResponses.completedAt,
        orderId: customerOrders.id,
        orderType: customerOrders.orderType,
        status: customerOrders.status,
        fullAddress: customerOrders.fullAddress,
        city: customerOrders.city,
        buildingNumber: customerOrders.buildingNumber,
        customerName: customerNameSql,
        customerPhone: customers.phone,
        technicianName: users.name,
        serviceNameAr: services.nameAr,
        serviceNameEn: services.nameEn,
      })
      .from(formResponses)
      .innerJoin(
        customerOrders,
        eq(formResponses.customerOrderId, customerOrders.id),
      )
      .leftJoin(customers, eq(customerOrders.customerId, customers.id))
      .leftJoin(users, eq(formResponses.technicianId, users.id))
      .leftJoin(services, eq(customerOrders.serviceId, services.id))
      .orderBy(desc(formResponses.completedAt));
  }

  async getDashboardStats(): Promise<DashboardStats> {
    const activeStatuses = [
      "pending",
      "confirmed",
      "on_the_way",
      "in_progress",
    ];

    const [activeRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(customerOrders)
      .where(inArray(customerOrders.status, activeStatuses));

    const [completedRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(customerOrders)
      .where(eq(customerOrders.status, "completed"));

    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    const [reportsWeekRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(formResponses)
      .where(gte(formResponses.completedAt, weekAgo));

    const [ratingRow] = await db
      .select({
        avg: sql<string | null>`avg(${customerOrders.rating})`,
      })
      .from(customerOrders)
      .where(isNotNull(customerOrders.rating));

    const sectionRows = await db
      .select({
        nameAr: sections.nameAr,
        nameEn: sections.nameEn,
        orders: sql<number>`count(${customerOrders.id})::int`,
      })
      .from(customerOrders)
      .innerJoin(services, eq(customerOrders.serviceId, services.id))
      .innerJoin(sections, eq(services.sectionId, sections.id))
      .groupBy(sections.id, sections.nameAr, sections.nameEn)
      .orderBy(desc(sql`count(${customerOrders.id})`));

    const statusRows = await db
      .select({
        status: customerOrders.status,
        count: sql<number>`count(*)::int`,
      })
      .from(customerOrders)
      .groupBy(customerOrders.status);

    const recentRows = await db
      .select({
        formResponseId: formResponses.id,
        completedAt: formResponses.completedAt,
        orderId: customerOrders.id,
        orderType: customerOrders.orderType,
        status: customerOrders.status,
        customerName: customerNameSql,
        technicianName: users.name,
      })
      .from(formResponses)
      .innerJoin(
        customerOrders,
        eq(formResponses.customerOrderId, customerOrders.id),
      )
      .leftJoin(customers, eq(customerOrders.customerId, customers.id))
      .leftJoin(users, eq(formResponses.technicianId, users.id))
      .orderBy(desc(formResponses.completedAt))
      .limit(8);

    const avgRating =
      ratingRow?.avg != null ? Math.round(Number(ratingRow.avg) * 10) / 10 : null;

    return {
      activeOrders: activeRow?.count ?? 0,
      completedOrders: completedRow?.count ?? 0,
      reportsThisWeek: reportsWeekRow?.count ?? 0,
      avgRating,
      sectionActivity: sectionRows.map((r) => ({
        nameAr: r.nameAr,
        nameEn: r.nameEn,
        orders: r.orders,
      })),
      statusBreakdown: statusRows.map((r) => ({
        status: r.status,
        count: r.count,
      })),
      recentReports: recentRows.map((r) => ({
        id: r.formResponseId,
        reportNumber: r.formResponseId.slice(0, 8).toUpperCase(),
        clientName: r.customerName || "-",
        technicianName: r.technicianName || "-",
        date: r.completedAt ? r.completedAt.toISOString() : null,
        status: r.status,
        orderId: r.orderId,
      })),
    };
  }

  // Support Tickets
  async createSupportTicket(data: InsertSupportTicket): Promise<SupportTicket> {
    const [ticket] = await db
      .insert(supportTickets)
      .values(data)
      .returning();
    return ticket;
  }

  async getSupportTicket(id: string): Promise<SupportTicket | undefined> {
    const [ticket] = await db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.id, id));
    return ticket || undefined;
  }

  async listSupportTickets(): Promise<SupportTicket[]> {
    return await db
      .select()
      .from(supportTickets)
      .orderBy(desc(supportTickets.createdAt));
  }

  async listSupportTicketsByTechnicianId(technicianId: string): Promise<SupportTicket[]> {
    return await db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.technicianId, technicianId))
      .orderBy(desc(supportTickets.createdAt));
  }

  async updateSupportTicket(
    id: string,
    data: Partial<Pick<SupportTicket, "status" | "adminReply" | "resolvedAt">>,
  ): Promise<SupportTicket | undefined> {
    const [ticket] = await db
      .update(supportTickets)
      .set(data)
      .where(eq(supportTickets.id, id))
      .returning();
    return ticket || undefined;
  }

  // Social Media Links
  async listActiveSocialMediaLinks(): Promise<SocialMediaLink[]> {
    return await db
      .select()
      .from(socialMediaLinks)
      .where(eq(socialMediaLinks.status, 'active'))
      .orderBy(socialMediaLinks.orderIndex);
  }

  async listAllSocialMediaLinks(): Promise<SocialMediaLink[]> {
    return await db
      .select()
      .from(socialMediaLinks)
      .orderBy(socialMediaLinks.orderIndex);
  }

  async getSocialMediaLink(id: string): Promise<SocialMediaLink | undefined> {
    const [link] = await db
      .select()
      .from(socialMediaLinks)
      .where(eq(socialMediaLinks.id, id));
    return link || undefined;
  }

  async createSocialMediaLink(data: InsertSocialMediaLink): Promise<SocialMediaLink> {
    const [link] = await db
      .insert(socialMediaLinks)
      .values(data)
      .returning();
    return link;
  }

  async updateSocialMediaLink(id: string, data: Partial<InsertSocialMediaLink>): Promise<SocialMediaLink | undefined> {
    const [link] = await db
      .update(socialMediaLinks)
      .set(data)
      .where(eq(socialMediaLinks.id, id))
      .returning();
    return link || undefined;
  }

  async deleteSocialMediaLink(id: string): Promise<boolean> {
    const result = await db.delete(socialMediaLinks).where(eq(socialMediaLinks.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }
}

export const storage = new DatabaseStorage();
