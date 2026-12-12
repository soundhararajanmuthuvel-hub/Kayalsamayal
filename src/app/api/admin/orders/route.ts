import { NextRequest, NextResponse } from "next/server";
import { API_URL } from "@/lib/api";
import { requireAdminSession } from "@/lib/admin-session";

export async function GET(req: NextRequest) {
  if (!requireAdminSession(req).authenticated) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    if (!API_URL) {
      return NextResponse.json(
        { success: false, error: "Google Apps Script API URL is not configured." },
        { status: 500 }
      );
    }

    const res = await fetch(`${API_URL}?action=admin_get_orders`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: `Google Apps Script returned HTTP ${res.status}.` },
        { status: 502 }
      );
    }

    const data = await res.json().catch(() => null);
    if (!data || data.success === false || !Array.isArray(data.orders)) {
      return NextResponse.json(
        { success: false, error: data?.error || "Invalid orders response from Google Sheets." },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true, orders: data.orders });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch orders.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!requireAdminSession(req).authenticated) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const orderId = String(body.orderId || "").trim();
    const status = String(body.status || "").trim();
    if (!orderId || !status) {
      return NextResponse.json(
        { success: false, error: "orderId and status are required." },
        { status: 400 }
      );
    }
    if (!API_URL) {
      return NextResponse.json(
        { success: false, error: "Google Apps Script API URL is not configured." },
        { status: 500 }
      );
    }
    const serverAuthSecret = (process.env.SERVER_AUTH_SECRET || "").trim();
    if (!serverAuthSecret) {
      return NextResponse.json(
        { success: false, error: "SERVER_AUTH_SECRET is not configured on the server." },
        { status: 500 }
      );
    }

    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "admin_update_order_status",
        serverAuthToken: serverAuthSecret,
        orderId,
        status,
        trackingNumber: body.trackingNumber,
        courier: body.courier,
        notes: body.notes,
        adminUser: body.adminUser || "admin",
      }),
    });

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: `Google Apps Script returned HTTP ${res.status}.` },
        { status: 502 }
      );
    }

    const data = await res.json().catch(() => null);
    if (!data || data.success === false) {
      const errMsg = data?.error || data?.message || "Failed to update order status.";
      const isUnauthorized = /unauthorized|invalid.*token/i.test(errMsg);
      return NextResponse.json(
        { success: false, error: errMsg },
        { status: isUnauthorized ? 401 : 400 }
      );
    }

    return NextResponse.json({ success: true, message: data.message });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
