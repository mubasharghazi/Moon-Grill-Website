import { Router, type IRouter, type Request, type Response } from "express";
import crypto from "node:crypto";
import { eq, asc } from "drizzle-orm";
import { z } from "zod/v4";
import { db, rolesTable, staffUsersTable } from "@workspace/db";
import { ensureErpSeeded } from "../lib/seedErp";

const router: IRouter = Router();

const COOKIE_NAME = "mg_staff_session";

function getSecret(): string {
  return process.env.SESSION_SECRET || "moon-grill-rms-dev-session-secret";
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const target = Buffer.from(hash, "hex");
  if (candidate.length !== target.length) return false;
  return crypto.timingSafeEqual(candidate, target);
}

function signToken(userId: number): string {
  const payload = Buffer.from(JSON.stringify({ uid: userId, iat: Date.now() })).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verifyToken(token: string | undefined): { uid: number } | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof parsed?.uid === "number" ? { uid: parsed.uid } : null;
  } catch {
    return null;
  }
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie ?? "";
  const out: Record<string, string> = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  }
  return out;
}

const DEFAULT_STAFF_ACCOUNTS: Array<{
  username: string;
  fullName: string;
  email: string;
  password: string;
  roleSlug: string;
  branchId: number | null;
}> = [
  { username: "superadmin", fullName: "Moon Grill Super Admin", email: "superadmin@moongrill.pk", password: "Super@2026", roleSlug: "super-admin", branchId: null },
  { username: "owner_zafarwal", fullName: "Owner — Zafarwal Branch", email: "owner.zafarwal@moongrill.pk", password: "Zafarwal@2026", roleSlug: "owner", branchId: 1 },
  { username: "owner_jassar", fullName: "Owner — Jassar/Narowal Branch", email: "owner.jassar@moongrill.pk", password: "Jassar@2026", roleSlug: "owner", branchId: 2 },
  { username: "manager", fullName: "Bilal Ahmed (Manager — Zafarwal)", email: "manager@moongrill.pk", password: "Manager@2026", roleSlug: "restaurant-manager", branchId: 1 },
  { username: "cashier", fullName: "Usman Raza (Cashier — Zafarwal)", email: "cashier@moongrill.pk", password: "Cashier@2026", roleSlug: "cashier", branchId: 1 },
  { username: "chef", fullName: "Ustad Tariq Mahmood (Head Chef — Zafarwal)", email: "chef@moongrill.pk", password: "Chef@2026", roleSlug: "chef-kitchen", branchId: 1 },
  { username: "inventory", fullName: "Hamza Javed (Inventory — Zafarwal)", email: "inventory@moongrill.pk", password: "Inventory@2026", roleSlug: "inventory-purchase-manager", branchId: 1 },
  { username: "hr", fullName: "Sadia Noor (HR — Zafarwal)", email: "hr@moongrill.pk", password: "Hr@2026", roleSlug: "hr-payroll-manager", branchId: 1 },
  { username: "accountant", fullName: "Faisal Mehmood (Accountant — Zafarwal)", email: "accountant@moongrill.pk", password: "Account@2026", roleSlug: "accountant", branchId: 1 },
];

let staffSeeded = false;
async function ensureStaffSeeded() {
  await ensureErpSeeded();
  if (staffSeeded) return;
  // Remove legacy shared "owner" account so only branch-specific owners exist
  await db.delete(staffUsersTable).where(eq(staffUsersTable.username, "owner"));

  const [roles, existing] = await Promise.all([
    db.select().from(rolesTable),
    db.select().from(staffUsersTable),
  ]);
  const roleBySlug = new Map(roles.map((r) => [r.slug, r.id]));
  const existingUsernames = new Set(existing.map((u) => u.username.toLowerCase()));

  for (const acc of DEFAULT_STAFF_ACCOUNTS) {
    if (existingUsernames.has(acc.username)) continue;
    const roleId = roleBySlug.get(acc.roleSlug);
    if (!roleId) continue;
    await db.insert(staffUsersTable).values({
      username: acc.username,
      fullName: acc.fullName,
      email: acc.email,
      passwordHash: hashPassword(acc.password),
      roleId,
      branchId: acc.branchId,
      isActive: true,
    });
  }
  staffSeeded = true;
}

async function resolveSessionUser(req: Request) {
  await ensureStaffSeeded();
  const cookies = parseCookies(req);
  const verified = verifyToken(cookies[COOKIE_NAME]);
  if (!verified) return null;

  const [user] = await db.select().from(staffUsersTable).where(eq(staffUsersTable.id, verified.uid));
  if (!user || !user.isActive) return null;

  const [role] = await db.select().from(rolesTable).where(eq(rolesTable.id, user.roleId));
  if (!role) return null;

  const isSuperAdmin = role.slug === "super-admin";
  const isSuperOrOwner = isSuperAdmin || role.slug === "owner";

  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    email: user.email,
    branchId: isSuperAdmin ? null : user.branchId,
    roleId: role.id,
    roleSlug: role.slug,
    roleName: role.name,
    permissions: role.permissions,
    canSwitchRoles: isSuperOrOwner,
    canAccessAllBranches: isSuperAdmin,
  };
}

const LoginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

router.post("/auth/login", async (req: Request, res: Response) => {
  try {
    await ensureStaffSeeded();
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Username and password are required" });
      return;
    }

    const uname = parsed.data.username.trim().toLowerCase();
    const [user] = await db.select().from(staffUsersTable).where(eq(staffUsersTable.username, uname));
    if (!user || !user.isActive || !verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: "Invalid username or password" });
      return;
    }

    const [role] = await db.select().from(rolesTable).where(eq(rolesTable.id, user.roleId));
    if (!role) {
      res.status(500).json({ error: "User role configuration missing" });
      return;
    }

    const token = signToken(user.id);
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    const isSuperAdmin = role.slug === "super-admin";
    const isSuperOrOwner = isSuperAdmin || role.slug === "owner";
    res.json({
      authenticated: true,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        email: user.email,
        branchId: isSuperAdmin ? null : user.branchId,
        roleId: role.id,
        roleSlug: role.slug,
        roleName: role.name,
        permissions: role.permissions,
        canSwitchRoles: isSuperOrOwner,
        canAccessAllBranches: isSuperAdmin,
      },
    });
  } catch (err) {
    req.log.error({ err }, "Login error");
    res.status(500).json({ error: "Login failed" });
  }
});

router.get("/auth/me", async (req: Request, res: Response) => {
  try {
    const user = await resolveSessionUser(req);
    if (!user) {
      res.json({ authenticated: false, user: null });
      return;
    }
    res.json({ authenticated: true, user });
  } catch (err) {
    req.log.error({ err }, "Auth check failed");
    res.status(500).json({ error: "Failed to verify session" });
  }
});

router.post("/auth/logout", (_req: Request, res: Response) => {
  res.clearCookie(COOKIE_NAME, { path: "/" });
  res.json({ loggedOut: true });
});

// Staff accounts management (Super Admin & Owner only)
router.get("/auth/users", async (req: Request, res: Response) => {
  try {
    const session = await resolveSessionUser(req);
    if (!session || !session.canSwitchRoles) {
      res.status(403).json({ error: "Only Owner or Super Admin can manage staff logins" });
      return;
    }
    const [users, roles] = await Promise.all([
      db.select().from(staffUsersTable).orderBy(asc(staffUsersTable.id)),
      db.select().from(rolesTable),
    ]);
    const roleMap = new Map(roles.map((r) => [r.id, r]));
    // Branch owners only see staff accounts belonging to their own branch; Super Admin sees all
    const visibleUsers = session.canAccessAllBranches
      ? users
      : users.filter((u) => u.branchId === session.branchId);
    res.json(
      visibleUsers.map((u) => ({
        id: u.id,
        username: u.username,
        fullName: u.fullName,
        email: u.email,
        roleId: u.roleId,
        roleName: roleMap.get(u.roleId)?.name ?? "Unknown",
        roleSlug: roleMap.get(u.roleId)?.slug ?? "",
        branchId: u.branchId,
        isActive: u.isActive,
        createdAt: u.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    req.log.error({ err }, "Failed to list staff users");
    res.status(500).json({ error: "Failed to load staff users" });
  }
});

const CreateUserSchema = z.object({
  username: z.string().min(2),
  fullName: z.string().min(2),
  email: z.string().nullable().optional(),
  password: z.string().min(4),
  roleId: z.number().int(),
  branchId: z.number().int().nullable().optional(),
});

router.post("/auth/users", async (req: Request, res: Response) => {
  try {
    const session = await resolveSessionUser(req);
    if (!session || !session.canSwitchRoles) {
      res.status(403).json({ error: "Only Owner or Super Admin can create staff logins" });
      return;
    }
    const parsed = CreateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid user" });
      return;
    }
    const assignedBranchId = session.canAccessAllBranches
      ? parsed.data.branchId ?? null
      : session.branchId;

    const [created] = await db
      .insert(staffUsersTable)
      .values({
        username: parsed.data.username.trim().toLowerCase(),
        fullName: parsed.data.fullName.trim(),
        email: parsed.data.email || null,
        passwordHash: hashPassword(parsed.data.password),
        roleId: parsed.data.roleId,
        branchId: assignedBranchId,
        isActive: true,
      })
      .returning();

    res.status(201).json({
      id: created.id,
      username: created.username,
      fullName: created.fullName,
      roleId: created.roleId,
      isActive: created.isActive,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to create staff user");
    res.status(500).json({ error: "Failed to create staff user (username may already exist)" });
  }
});

const UpdateUserSchema = z.object({
  roleId: z.number().int().optional(),
  password: z.string().min(4).optional(),
  isActive: z.boolean().optional(),
});

router.patch("/auth/users/:id", async (req: Request, res: Response) => {
  try {
    const session = await resolveSessionUser(req);
    if (!session || !session.canSwitchRoles) {
      res.status(403).json({ error: "Only Owner or Super Admin can update staff logins" });
      return;
    }
    const id = Number(req.params.id);
    const parsed = UpdateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Invalid update" });
      return;
    }
    const updates: Record<string, unknown> = {};
    if (parsed.data.roleId !== undefined) updates.roleId = parsed.data.roleId;
    if (parsed.data.password) updates.passwordHash = hashPassword(parsed.data.password);
    if (parsed.data.isActive !== undefined) updates.isActive = parsed.data.isActive;

    const [updated] = await db.update(staffUsersTable).set(updates).where(eq(staffUsersTable.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: "Staff user not found" });
      return;
    }
    res.json({ id: updated.id, username: updated.username, roleId: updated.roleId, isActive: updated.isActive });
  } catch (err) {
    req.log.error({ err }, "Failed to update staff user");
    res.status(500).json({ error: "Failed to update staff user" });
  }
});

export default router;
