import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { compare } from "bcryptjs";
import { getDb, users } from "@/db";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
    }

    const db = await getDb();
    const email = parsed.data.email.trim().toLowerCase();
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }
    const valid = await compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }

    const token = await signSession({
      sub: user.id,
      role: user.role,
      name: user.name,
      email: user.email,
      customerId: user.customerId,
    });
    const response = NextResponse.json({
      ok: true,
      redirect: user.role === "broker" ? "/broker" : "/portal",
    });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  } catch (error) {
    console.error("Login failed", error);
    return NextResponse.json({ error: "Could not sign in. Try again." }, { status: 500 });
  }
}
