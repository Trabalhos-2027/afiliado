import type { User } from "../../drizzle/schema";
import type { AdminPermission } from "../../shared/adminPermissions";
import { ALL_ADMIN_PERMISSIONS } from "../../shared/adminPermissions";
import { SUPER_ADMIN_USERNAME } from "../../shared/const";
import { getUserPermissions } from "../db";

export function isSuperAdmin(user: Pick<User, "username"> | null | undefined): boolean {
  return user?.username?.toLowerCase() === SUPER_ADMIN_USERNAME;
}

export function isPlatformAdmin(user: Pick<User, "role">): boolean {
  return user.role === "admin";
}

export async function resolveUserPermissions(user: Pick<User, "id" | "role" | "username">): Promise<AdminPermission[]> {
  if (isSuperAdmin(user)) return [...ALL_ADMIN_PERMISSIONS];
  return getUserPermissions(user.id);
}

export function hasPermission(
  user: Pick<User, "role" | "username">,
  permissions: AdminPermission[],
  required: AdminPermission
): boolean {
  if (isSuperAdmin(user)) return true;
  return permissions.includes(required);
}

export function hasAnyPermission(
  user: Pick<User, "role" | "username">,
  permissions: AdminPermission[],
  required: AdminPermission[]
): boolean {
  if (isSuperAdmin(user)) return true;
  return required.some(p => permissions.includes(p));
}

export function isStaff(user: Pick<User, "role">, permissions: AdminPermission[]): boolean {
  return isPlatformAdmin(user) || permissions.length > 0;
}
