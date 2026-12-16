import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, type UserSummary } from "@/lib/auth/service";

export async function requireOwner(): Promise<UserSummary & { establishmentId: string }> {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.registrationCompleted) redirect("/register");
  if (user.role !== "owner" || !user.establishmentId) redirect("/dashboard");
  return user as UserSummary & { establishmentId: string };
}

export async function requireAdmin(): Promise<UserSummary> {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}