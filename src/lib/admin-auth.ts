"use client";

export const ADMIN_STORAGE_KEY = "kayal_admin_authenticated";
export const ADMIN_USER_KEY = "kayal_admin_username";

export function isAdminAuthenticated(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(ADMIN_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function getAdminUser(): string {
  if (typeof window === "undefined") return "admin";
  try {
    return localStorage.getItem(ADMIN_USER_KEY) || "admin";
  } catch {
    return "admin";
  }
}

export async function loginAdmin(
  username: string,
  password: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) {
      return {
        success: false,
        error: data?.error || "Invalid admin username or password",
      };
    }

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(ADMIN_STORAGE_KEY, "true");
        localStorage.setItem(ADMIN_USER_KEY, data.username || username.trim());
      } catch {
        // ignore storage errors
      }
    }
    return { success: true };
  } catch {
    return { success: false, error: "Network error during login." };
  }
}

export async function logoutAdmin(): Promise<void> {
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(ADMIN_STORAGE_KEY);
      localStorage.removeItem(ADMIN_USER_KEY);
      await fetch("/api/admin/auth", { method: "DELETE" });
    } catch {
      // ignore
    }
  }
}
