import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { getDb, users } from "@/db";

export const SESSION_COOKIE = "harbor_session";
const SESSION_DAYS = 7;

export type SessionRole = "broker" | "policyholder";

export type SessionPayload = {
  sub: string;
  role: SessionRole;
  name: string;
  email: string;
  customerId: string | null;
};

export type CurrentUser = typeof users.$inferSelect;

function secretKey() {
  const secret =
    process.env.SESSION_SECRET ?? "harbor-local-trial-session-secret-2026-do-not-use-in-prod";
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    role: payload.role,
    name: payload.name,
    email: payload.email,
    customerId: payload.customerId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}

export async function readSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (!payload.sub) return null;
    return {
      sub: payload.sub,
      role: payload.role as SessionRole,
      name: String(payload.name ?? ""),
      email: String(payload.email ?? ""),
      customerId: (payload.customerId as string | null | undefined) ?? null,
    };
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await readSession();
  if (!session) return null;
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.id, session.sub)).limit(1);
  return user ?? null;
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireBroker(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "broker") redirect("/portal");
  return user;
}

export async function requirePolicyholder(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== "policyholder") redirect("/broker");
  return user;
}
