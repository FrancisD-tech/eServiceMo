import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser, type UserSummary } from "@/lib/auth/service";

// For customer-only pages: sends everyone else where they belong.
export async function requireCustomer(): Promise<UserSummary> {
  // Wait for the real request before reading the session (the auth library
  // reads the clock, which Next does not allow while prerendering).
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.registrationCompleted) redirect("/register");
  if (user.role !== "customer") redirect("/dashboard");
  return user;
}