import { storage } from "./storage";
import bcrypt from "bcryptjs";

async function seed() {
  try {
    console.log("Seeding database...");

    // Check if admin user already exists
    const existingAdmin = await storage.getUserByUsername("admin");
    
    if (!existingAdmin) {
      // Create admin user
      const hashedPassword = await bcrypt.hash("admin123", 10);
      const admin = await storage.createUser({
        username: "admin",
        password: hashedPassword,
        name: "Admin User",
        email: "admin@company.com",
        phone: "+1234567890",
        role: "admin",
        status: "active",
      });
      console.log("✓ Created admin user:", admin.username);
    } else {
      console.log("✓ Admin user already exists");
    }

    // Create some sample orders
    const orders = await storage.listOrders();
    if (orders.length === 0) {
      await storage.createOrder({
        titleAr: "الكاميرات",
        titleEn: "Cameras Department",
        descriptionAr: "حلول المراقبة والرصد",
        descriptionEn: "Surveillance & Monitoring Solutions",
        status: "active",
      });

      await storage.createOrder({
        titleAr: "الشبكات",
        titleEn: "Networking Solutions",
        descriptionAr: "البنية التحتية وخدمات الاتصال",
        descriptionEn: "Infrastructure & Connectivity Services",
        status: "active",
      });

      await storage.createOrder({
        titleAr: "الأمن",
        titleEn: "Security Systems",
        descriptionAr: "أنظمة الأمن والمراقبة",
        descriptionEn: "Security and surveillance systems",
        status: "active",
      });

      console.log("✓ Created sample orders");
    } else {
      console.log("✓ Sample orders already exist");
    }

    // Create sample forms
    const forms = await storage.listForms();
    if (forms.length === 0) {
      await storage.createForm({
        nameAr: "صيانة الكاميرات",
        nameEn: "Camera Maintenance",
        descriptionAr: "نموذج لفحص وصيانة الكاميرات",
        descriptionEn: "Form for camera inspection and maintenance",
        status: "active",
      });

      await storage.createForm({
        nameAr: "تركيب الشبكة",
        nameEn: "Network Installation",
        descriptionAr: "نموذج لتركيب وإعداد الشبكات",
        descriptionEn: "Form for network installation and setup",
        status: "active",
      });

      console.log("✓ Created sample forms");
    } else {
      console.log("✓ Sample forms already exist");
    }

    console.log("Database seeded successfully!");
    process.exit(0);
  } catch (error) {
    console.error("Seed error:", error);
    process.exit(1);
  }
}

seed();
