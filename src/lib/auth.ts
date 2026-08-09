import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import type { User } from "@/generated/prisma/client";

export type AppUser = Pick<User, "id" | "name" | "email" | "image" | "fishApiKey">;

export class AuthError extends Error {
  constructor(message = "Unauthorized") {
    super(message);
    this.name = "AuthError";
  }
}

/**
 * Returns the authenticated Supabase user (server-side).
 * Throws AuthError when there is no valid session.
 */
export async function requireUser(): Promise<AppUser> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) throw new AuthError();

  const profile = await prisma.user.upsert({
    where: { id: user.id },
    update: {
      email: user.email ?? "",
      name: user.user_metadata?.name ?? user.email ?? null,
      image: user.user_metadata?.avatar_url ?? user.user_metadata?.picture ?? null,
    },
    create: {
      id: user.id,
      email: user.email ?? "",
      name: user.user_metadata?.name ?? null,
      image: user.user_metadata?.avatar_url ?? user.user_metadata?.picture ?? null,
    },
  });

  return profile;
}

/**
 * Legacy name kept so API routes can call `auth()` unchanged.
 */
export { requireUser as auth };

/**
 * Returns the authenticated Supabase user or null (never throws).
 * Use in public pages that want to show a logged-in variant.
 */
export async function getOptionalUser(): Promise<AppUser | null> {
  try {
    return await requireUser();
  } catch (e) {
    if (e instanceof AuthError) return null;
    throw e;
  }
}