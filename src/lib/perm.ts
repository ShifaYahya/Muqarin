export type Role = "admin" | "buyer" | "approver" | "viewer";
export const ROLES: Role[] = ["admin", "buyer", "approver", "viewer"];

const MATRIX = {
  editCatalog: ["admin", "buyer"],
  editQuotes: ["admin", "buyer"],
  createOrder: ["admin", "buyer"],
  approveOrder: ["admin", "approver"],
  trackDelivery: ["admin", "buyer"],
  importData: ["admin", "buyer"],
  manageTeam: ["admin"],
} as const satisfies Record<string, readonly Role[]>;

export type Action = keyof typeof MATRIX;
export function can(role: Role | undefined, action: Action): boolean {
  return !!role && (MATRIX[action] as readonly Role[]).includes(role);
}
export const PERMISSION_MATRIX = MATRIX;
