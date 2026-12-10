import { NextRequest, NextResponse } from "next/server";
import { API_URL } from "@/lib/api";

async function handleCouponAction(
  req: NextRequest,
  action: "admin_delete_coupon" | "admin_deactivate_coupon"
) {
  try {
    const body = await req.json();
    const code = String(body.code || "").trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ success: false, error: "Coupon code is required." }, { status: 400 });
    }
    if (!API_URL) {
      return NextResponse.json({ success: false, error: "Google Apps Script API URL is not configured." }, { status: 500 });
    }
    const serverAuthSecret = (process.env.SERVER_AUTH_SECRET || "").trim();
    if (!serverAuthSecret) {
      return NextResponse.json({ success: false, error: "SERVER_AUTH_SECRET is not configured on the server." }, { status: 500 });
    }

    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action,
        serverAuthToken: serverAuthSecret,
        code,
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
      const errMsg = data?.error || data?.message || "Failed to update coupon in Google Sheets.";
      const isUnauthorized = /unauthorized|invalid.*token/i.test(errMsg);
      return NextResponse.json(
        { success: false, error: errMsg },
        { status: isUnauthorized ? 401 : 400 }
      );
    }

    return NextResponse.json({
      success: true,
      deleted: Boolean(data.deleted),
      deactivated: Boolean(data.deactivated),
      message: data.message,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  return handleCouponAction(req, "admin_delete_coupon");
}

export async function PATCH(req: NextRequest) {
  return handleCouponAction(req, "admin_deactivate_coupon");
}
