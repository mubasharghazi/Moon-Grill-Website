import { Router, type IRouter, type Request, type Response } from "express";
import { eq, asc, desc } from "drizzle-orm";
import {
  db,
  branchesTable,
  promotionsTable,
  restaurantTablesTable,
  reservationsTable,
  websiteSettingsTable,
  heroSlidesTable,
  testimonialsTable,
  restaurantEventsTable,
  newsletterSubscribersTable,
} from "@workspace/db";
import {
  CreatePromotionBody,
  UpdatePromotionParams,
  UpdatePromotionBody,
  DeletePromotionParams,
  ValidateCouponBody,
  CreateTableBody,
  UpdateTableParams,
  UpdateTableBody,
  CreateReservationBody,
  UpdateReservationParams,
  UpdateReservationBody,
  UpdateWebsiteSettingsBody,
  CreateHeroSlideBody,
  UpdateHeroSlideParams,
  UpdateHeroSlideBody,
  DeleteHeroSlideParams,
  CreateTestimonialBody,
  UpdateTestimonialParams,
  UpdateTestimonialBody,
  SubscribeNewsletterBody,
} from "@workspace/api-zod";
import { ensureSeeded } from "../lib/seed";

const router: IRouter = Router();

// ── Promotions & Coupons ────────────────────────────────────────────────────
router.get("/promotions", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const promos = await db.select().from(promotionsTable).orderBy(desc(promotionsTable.id));
    res.json(promos);
  } catch (err) {
    req.log.error({ err }, "Failed to list promotions");
    res.status(500).json({ error: "Failed to list promotions" });
  }
});

router.post("/promotions", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const parsed = CreatePromotionBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid promotion" });
      return;
    }
    const d = parsed.data;
    const [created] = await db
      .insert(promotionsTable)
      .values({
        code: d.code.trim().toUpperCase(),
        title: d.title,
        description: d.description ?? null,
        discountType: d.discountType,
        discountValue: d.discountValue,
        minOrderAmount: d.minOrderAmount ?? 0,
        maxDiscountAmount: d.maxDiscountAmount ?? null,
        branchId: d.branchId ?? null,
        isActive: d.isActive ?? true,
        usageLimit: d.usageLimit ?? null,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    req.log.error({ err }, "Failed to create promotion");
    res.status(500).json({ error: "Failed to create promotion" });
  }
});

router.patch("/promotions/:id", async (req: Request, res: Response) => {
  try {
    const params = UpdatePromotionParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid promotion ID" });
      return;
    }
    const parsed = UpdatePromotionBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid promotion update" });
      return;
    }
    const [updated] = await db
      .update(promotionsTable)
      .set(parsed.data)
      .where(eq(promotionsTable.id, params.data.id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Promotion not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update promotion");
    res.status(500).json({ error: "Failed to update promotion" });
  }
});

router.delete("/promotions/:id", async (req: Request, res: Response) => {
  try {
    const params = DeletePromotionParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid promotion ID" });
      return;
    }
    await db.delete(promotionsTable).where(eq(promotionsTable.id, params.data.id));
    res.json({ deleted: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete promotion");
    res.status(500).json({ error: "Failed to delete promotion" });
  }
});

router.post("/promotions/validate", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const parsed = ValidateCouponBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid coupon request" });
      return;
    }
    const { code, branchId, subtotal } = parsed.data;
    const codeUpper = code.trim().toUpperCase();
    const [promo] = await db
      .select()
      .from(promotionsTable)
      .where(eq(promotionsTable.code, codeUpper));

    if (!promo || !promo.isActive) {
      res.json({ valid: false, code: null, discountAmount: 0, message: "Coupon code is invalid or inactive." });
      return;
    }
    if (promo.branchId !== null && promo.branchId !== branchId) {
      res.json({ valid: false, code: null, discountAmount: 0, message: "This coupon is not valid for the selected branch." });
      return;
    }
    if (subtotal < promo.minOrderAmount) {
      res.json({
        valid: false,
        code: null,
        discountAmount: 0,
        message: `Minimum order of Rs. ${promo.minOrderAmount.toLocaleString()} required for ${promo.code}.`,
      });
      return;
    }
    if (promo.usageLimit !== null && promo.usedCount >= promo.usageLimit) {
      res.json({ valid: false, code: null, discountAmount: 0, message: "This coupon has reached its usage limit." });
      return;
    }

    let discountAmount = 0;
    if (promo.discountType === "percentage") {
      discountAmount = Math.round((subtotal * promo.discountValue) / 100);
      if (promo.maxDiscountAmount && discountAmount > promo.maxDiscountAmount) {
        discountAmount = promo.maxDiscountAmount;
      }
    } else {
      discountAmount = Math.min(promo.discountValue, subtotal);
    }

    res.json({
      valid: true,
      code: promo.code,
      discountAmount,
      message: `${promo.title} applied — you save Rs. ${discountAmount.toLocaleString()}!`,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to validate coupon");
    res.status(500).json({ error: "Failed to validate coupon" });
  }
});

// ── Tables ──────────────────────────────────────────────────────────────────
router.get("/tables", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const branchId = req.query.branchId ? Number(req.query.branchId) : undefined;
    let tables = await db.select().from(restaurantTablesTable).orderBy(asc(restaurantTablesTable.id));
    if (branchId && !Number.isNaN(branchId)) {
      tables = tables.filter((t) => t.branchId === branchId);
    }
    res.json(tables);
  } catch (err) {
    req.log.error({ err }, "Failed to list tables");
    res.status(500).json({ error: "Failed to list tables" });
  }
});

router.post("/tables", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const parsed = CreateTableBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid table" });
      return;
    }
    const trimmedName = parsed.data.name.trim();
    const existingTables = await db
      .select()
      .from(restaurantTablesTable)
      .where(eq(restaurantTablesTable.branchId, parsed.data.branchId));
    if (existingTables.some((t) => t.name.trim().toLowerCase() === trimmedName.toLowerCase())) {
      res.status(409).json({ error: `Table "${trimmedName}" already exists in this branch. Duplicate entries are not allowed.` });
      return;
    }

    const [created] = await db
      .insert(restaurantTablesTable)
      .values({
        branchId: parsed.data.branchId,
        name: trimmedName,
        section: parsed.data.section.trim(),
        capacity: parsed.data.capacity,
        shape: parsed.data.shape ?? "rectangle",
        status: "available",
        waiterName: parsed.data.waiterName ?? null,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    req.log.error({ err }, "Failed to create table");
    res.status(500).json({ error: "Failed to create table" });
  }
});

router.patch("/tables/:id", async (req: Request, res: Response) => {
  try {
    const params = UpdateTableParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid table ID" });
      return;
    }
    const parsed = UpdateTableBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid table update" });
      return;
    }
    const [current] = await db.select().from(restaurantTablesTable).where(eq(restaurantTablesTable.id, params.data.id));
    if (!current) {
      res.status(404).json({ error: "Table not found" });
      return;
    }
    if (parsed.data.name && parsed.data.name.trim().toLowerCase() !== current.name.trim().toLowerCase()) {
      const siblings = await db
        .select()
        .from(restaurantTablesTable)
        .where(eq(restaurantTablesTable.branchId, current.branchId));
      if (siblings.some((t) => t.id !== current.id && t.name.trim().toLowerCase() === parsed.data.name!.trim().toLowerCase())) {
        res.status(409).json({ error: `Table "${parsed.data.name.trim()}" already exists in this branch.` });
        return;
      }
    }
    const [updated] = await db
      .update(restaurantTablesTable)
      .set(parsed.data)
      .where(eq(restaurantTablesTable.id, params.data.id))
      .returning();
    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update table");
    res.status(500).json({ error: "Failed to update table" });
  }
});

router.delete("/tables/:id", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!id || Number.isNaN(id)) {
      res.status(400).json({ error: "Invalid table ID" });
      return;
    }
    await db.delete(restaurantTablesTable).where(eq(restaurantTablesTable.id, id));
    res.json({ deleted: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete table");
    res.status(500).json({ error: "Failed to delete table" });
  }
});

// ── Reservations ────────────────────────────────────────────────────────────
router.get("/reservations", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const branchId = req.query.branchId ? Number(req.query.branchId) : undefined;
    const date = typeof req.query.date === "string" ? req.query.date : undefined;
    const status = typeof req.query.status === "string" ? req.query.status : undefined;

    let list = await db.select().from(reservationsTable).orderBy(desc(reservationsTable.createdAt));
    if (branchId && !Number.isNaN(branchId)) {
      list = list.filter((r) => r.branchId === branchId);
    }
    if (date) {
      list = list.filter((r) => r.reservationDate === date);
    }
    if (status && status !== "all") {
      list = list.filter((r) => r.status === status);
    }
    res.json(list.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })));
  } catch (err) {
    req.log.error({ err }, "Failed to list reservations");
    res.status(500).json({ error: "Failed to list reservations" });
  }
});

router.post("/reservations", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const raw = req.body ?? {};
    const branchId = Number(raw.branchId);
    const customerName = typeof raw.customerName === "string" ? raw.customerName.trim() : "";
    const customerPhone = typeof raw.customerPhone === "string" ? raw.customerPhone.trim() : "";
    const customerEmail = typeof raw.customerEmail === "string" && raw.customerEmail.trim() ? raw.customerEmail.trim() : null;
    const reservationDate = typeof raw.reservationDate === "string" ? raw.reservationDate.trim() : "";
    const timeSlot = typeof raw.timeSlot === "string" ? raw.timeSlot.trim() : "";
    const guestCount = Number(raw.guestCount) || 2;
    const bookingType = typeof raw.bookingType === "string" && raw.bookingType.trim() ? raw.bookingType.trim() : null;
    const seatingPreference = bookingType ?? (typeof raw.seatingPreference === "string" && raw.seatingPreference.trim() ? raw.seatingPreference.trim() : "Advance Booking");
    const specialRequest = typeof raw.specialRequest === "string" && raw.specialRequest.trim() ? raw.specialRequest.trim() : null;

    if (!branchId || Number.isNaN(branchId) || !customerName || !reservationDate || !timeSlot) {
      res.status(400).json({ error: "Branch, guest name, date, and time slot are required." });
      return;
    }

    const [branch] = await db
      .select()
      .from(branchesTable)
      .where(eq(branchesTable.id, branchId));
    if (!branch) {
      res.status(400).json({ error: "Selected branch not found" });
      return;
    }

    const activeStatuses = new Set(["pending", "confirmed", "seated"]);
    const sameDayRes = await db
      .select()
      .from(reservationsTable)
      .where(eq(reservationsTable.branchId, branch.id));

    // Prevent duplicate booking for same phone + date + time slot (only when phone is provided)
    if (customerPhone.length > 0) {
      const normalizedPhone = customerPhone.replace(/\s+/g, "");
      const dupPhone = sameDayRes.find(
        (r) =>
          activeStatuses.has(r.status) &&
          r.reservationDate === reservationDate &&
          r.timeSlot === timeSlot &&
          r.customerPhone.trim().length > 0 &&
          r.customerPhone.replace(/\s+/g, "") === normalizedPhone,
      );
      if (dupPhone) {
        res.status(409).json({
          error: `A booking for ${customerPhone} already exists on ${reservationDate} at ${timeSlot}.`,
        });
        return;
      }
    }

    // Optional tableId passed during admin manual booking — block if already booked!
    const requestedTableId = typeof raw.tableId === "number" ? raw.tableId : null;
    let assignedTableName: string | null = null;
    if (requestedTableId) {
      const [tbl] = await db
        .select()
        .from(restaurantTablesTable)
        .where(eq(restaurantTablesTable.id, requestedTableId));
      if (!tbl) {
        res.status(404).json({ error: "Selected table not found" });
        return;
      }
      const alreadyBooked = sameDayRes.find(
        (r) =>
          activeStatuses.has(r.status) &&
          r.reservationDate === reservationDate &&
          r.timeSlot === timeSlot &&
          r.tableId === requestedTableId,
      );
      if (alreadyBooked) {
        res.status(409).json({
          error: `Table ${tbl.name} is already booked on ${reservationDate} at ${timeSlot}. Choose another table.`,
        });
        return;
      }
      assignedTableName = tbl.name;
    }

    const code = `MG-RES-${Math.floor(1000 + Math.random() * 9000)}`;
    const [created] = await db
      .insert(reservationsTable)
      .values({
        reservationCode: code,
        branchId: branch.id,
        branchName: branch.name,
        customerName,
        customerPhone,
        customerEmail,
        reservationDate,
        timeSlot,
        guestCount,
        seatingPreference,
        specialRequest,
        tableId: requestedTableId,
        tableName: assignedTableName,
        status: "confirmed",
      })
      .returning();

    res.status(201).json({ ...created, createdAt: created.createdAt.toISOString() });
  } catch (err) {
    req.log.error({ err }, "Failed to create reservation");
    res.status(500).json({ error: "Failed to book reservation" });
  }
});

router.patch("/reservations/:id", async (req: Request, res: Response) => {
  try {
    const params = UpdateReservationParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid reservation ID" });
      return;
    }
    const parsed = UpdateReservationBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid reservation update" });
      return;
    }

    const [current] = await db
      .select()
      .from(reservationsTable)
      .where(eq(reservationsTable.id, params.data.id));
    if (!current) {
      res.status(404).json({ error: "Reservation not found" });
      return;
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    if (parsed.data.specialRequest !== undefined) updates.specialRequest = parsed.data.specialRequest;
    if (parsed.data.tableId !== undefined) {
      updates.tableId = parsed.data.tableId;
      if (parsed.data.tableId) {
        const [tbl] = await db
          .select()
          .from(restaurantTablesTable)
          .where(eq(restaurantTablesTable.id, parsed.data.tableId));
        if (!tbl) {
          res.status(404).json({ error: "Selected table not found" });
          return;
        }
        // Prevent double-booking the same table on the same date + time slot!
        const activeStatuses = new Set(["pending", "confirmed", "seated"]);
        const branchBookings = await db
          .select()
          .from(reservationsTable)
          .where(eq(reservationsTable.branchId, current.branchId));
        const conflict = branchBookings.find(
          (r) =>
            r.id !== current.id &&
            activeStatuses.has(r.status) &&
            r.reservationDate === current.reservationDate &&
            r.timeSlot === current.timeSlot &&
            r.tableId === parsed.data.tableId,
        );
        if (conflict) {
          res.status(409).json({
            error: `Table ${tbl.name} is already booked by ${conflict.customerName} on ${current.reservationDate} at ${current.timeSlot}.`,
          });
          return;
        }
        updates.tableName = tbl.name;
      } else {
        updates.tableName = null;
      }
    }

    const [updated] = await db
      .update(reservationsTable)
      .set(updates)
      .where(eq(reservationsTable.id, params.data.id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Reservation not found" });
      return;
    }
    res.json({ ...updated, createdAt: updated.createdAt.toISOString() });
  } catch (err) {
    req.log.error({ err }, "Failed to update reservation");
    res.status(500).json({ error: "Failed to update reservation" });
  }
});

router.delete("/reservations/:id", async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    await db.delete(reservationsTable).where(eq(reservationsTable.id, id));
    res.json({ deleted: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete reservation");
    res.status(500).json({ error: "Failed to delete reservation" });
  }
});

// ── Website CMS ─────────────────────────────────────────────────────────────
router.get("/cms/homepage", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const [settingsList, heroSlides, testimonials, events] = await Promise.all([
      db.select().from(websiteSettingsTable).limit(1),
      db
        .select()
        .from(heroSlidesTable)
        .where(eq(heroSlidesTable.isActive, true))
        .orderBy(asc(heroSlidesTable.sortOrder), asc(heroSlidesTable.id)),
      db
        .select()
        .from(testimonialsTable)
        .where(eq(testimonialsTable.isPublished, true))
        .orderBy(desc(testimonialsTable.id)),
      db.select().from(restaurantEventsTable).orderBy(asc(restaurantEventsTable.id)),
    ]);

    res.json({
      settings: settingsList[0],
      heroSlides,
      testimonials,
      events,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to load homepage CMS");
    res.status(500).json({ error: "Failed to load homepage content" });
  }
});

router.patch("/cms/settings", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const parsed = UpdateWebsiteSettingsBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid settings update" });
      return;
    }
    const [existing] = await db.select().from(websiteSettingsTable).limit(1);
    if (!existing) {
      res.status(404).json({ error: "Settings not found" });
      return;
    }
    const [updated] = await db
      .update(websiteSettingsTable)
      .set(parsed.data)
      .where(eq(websiteSettingsTable.id, existing.id))
      .returning();
    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update website settings");
    res.status(500).json({ error: "Failed to update website settings" });
  }
});

router.get("/cms/hero-slides", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const slides = await db
      .select()
      .from(heroSlidesTable)
      .orderBy(asc(heroSlidesTable.sortOrder), asc(heroSlidesTable.id));
    res.json(slides);
  } catch (err) {
    req.log.error({ err }, "Failed to list hero slides");
    res.status(500).json({ error: "Failed to list hero slides" });
  }
});

router.post("/cms/hero-slides", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const parsed = CreateHeroSlideBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid hero slide" });
      return;
    }
    const [created] = await db
      .insert(heroSlidesTable)
      .values({
        ...parsed.data,
        sortOrder: parsed.data.sortOrder ?? 0,
        isActive: parsed.data.isActive ?? true,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    req.log.error({ err }, "Failed to create hero slide");
    res.status(500).json({ error: "Failed to create hero slide" });
  }
});

router.patch("/cms/hero-slides/:id", async (req: Request, res: Response) => {
  try {
    const params = UpdateHeroSlideParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid hero slide ID" });
      return;
    }
    const parsed = UpdateHeroSlideBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid hero slide update" });
      return;
    }
    const [updated] = await db
      .update(heroSlidesTable)
      .set(parsed.data)
      .where(eq(heroSlidesTable.id, params.data.id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Hero slide not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update hero slide");
    res.status(500).json({ error: "Failed to update hero slide" });
  }
});

router.delete("/cms/hero-slides/:id", async (req: Request, res: Response) => {
  try {
    const params = DeleteHeroSlideParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid hero slide ID" });
      return;
    }
    await db.delete(heroSlidesTable).where(eq(heroSlidesTable.id, params.data.id));
    res.json({ deleted: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete hero slide");
    res.status(500).json({ error: "Failed to delete hero slide" });
  }
});

router.get("/cms/testimonials", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const list = await db.select().from(testimonialsTable).orderBy(desc(testimonialsTable.id));
    res.json(list);
  } catch (err) {
    req.log.error({ err }, "Failed to list testimonials");
    res.status(500).json({ error: "Failed to list testimonials" });
  }
});

router.post("/cms/testimonials", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const parsed = CreateTestimonialBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid testimonial" });
      return;
    }
    const [created] = await db
      .insert(testimonialsTable)
      .values({
        customerName: parsed.data.customerName,
        roleOrBranch: parsed.data.roleOrBranch ?? null,
        reviewText: parsed.data.reviewText,
        rating: parsed.data.rating,
        isPublished: parsed.data.isPublished ?? true,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    req.log.error({ err }, "Failed to create testimonial");
    res.status(500).json({ error: "Failed to submit review" });
  }
});

router.patch("/cms/testimonials/:id", async (req: Request, res: Response) => {
  try {
    const params = UpdateTestimonialParams.safeParse({ id: Number(req.params.id) });
    if (!params.success) {
      res.status(400).json({ error: "Invalid testimonial ID" });
      return;
    }
    const parsed = UpdateTestimonialBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid testimonial update" });
      return;
    }
    const [updated] = await db
      .update(testimonialsTable)
      .set(parsed.data)
      .where(eq(testimonialsTable.id, params.data.id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Testimonial not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "Failed to update testimonial");
    res.status(500).json({ error: "Failed to update testimonial" });
  }
});

router.post("/cms/newsletter", async (req: Request, res: Response) => {
  try {
    await ensureSeeded();
    const parsed = SubscribeNewsletterBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Please enter a valid email address" });
      return;
    }
    const email = parsed.data.email.trim().toLowerCase();
    await db
      .insert(newsletterSubscribersTable)
      .values({ email })
      .onConflictDoNothing({ target: newsletterSubscribersTable.email });

    res.status(201).json({
      subscribed: true,
      message: "Welcome to the Moon Grill table! You will receive our seasonal offers and events.",
    });
  } catch (err) {
    req.log.error({ err }, "Failed to subscribe newsletter");
    res.status(500).json({ error: "Failed to subscribe" });
  }
});

export default router;
