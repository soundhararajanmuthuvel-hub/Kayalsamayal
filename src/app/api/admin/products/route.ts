import { NextRequest, NextResponse } from "next/server";
import { API_URL } from "@/lib/api";
import { requireAdminSession } from "@/lib/admin-session";

export async function POST(req: NextRequest) {
  if (!requireAdminSession(req).authenticated) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const productId = String(body.productId || body.id || "").trim();

    if (!productId) {
      return NextResponse.json(
        { success: false, error: "Product ID is required." },
        { status: 400 }
      );
    }

    const price = Number(body.price);
    const mrp = Number(body.mrp);
    const stock = Number(body.stock);
    const gst = body.gst !== undefined ? Number(body.gst) : 0;

    if (
      !Number.isFinite(price) ||
      price < 0 ||
      !Number.isFinite(mrp) ||
      mrp < 0 ||
      !Number.isFinite(stock) ||
      stock < 0
    ) {
      return NextResponse.json(
        { success: false, error: "Price, MRP, and Stock must be valid non-negative numbers." },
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
        action: "admin_update_product",
        serverAuthToken: serverAuthSecret,
        productId,
        name: body.name,
        category: body.category,
        tier: body.tier,
        price,
        mrp,
        gst,
        stock,
        image: body.image,
        description: body.description,
        highlights: body.highlights,
        active: body.active,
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
      const errMsg = data?.error || data?.message || "Failed to update product in Google Sheets.";
      const isUnauthorized = /unauthorized|invalid.*token/i.test(errMsg);
      return NextResponse.json(
        {
          success: false,
          error: errMsg,
        },
        { status: isUnauthorized ? 401 : 400 }
      );
    }

    return NextResponse.json({ success: true, message: data.message || `Product ${productId} updated.` });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

async function handleProductStatusAction(
  req: NextRequest,
  action: "admin_delete_product" | "admin_deactivate_product"
) {
  if (!requireAdminSession(req).authenticated) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const productId = String(body.productId || body.id || "").trim();
    if (!productId) {
      return NextResponse.json({ success: false, error: "Product ID is required." }, { status: 400 });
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
        productId,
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
      const errMsg = data?.error || data?.message || "Operation failed in Google Sheets.";
      const isUnauthorized = /unauthorized|invalid.*token/i.test(errMsg);
      const status = isUnauthorized ? 401 : data?.hasOrderHistory ? 409 : 400;
      return NextResponse.json(
        { success: false, hasOrderHistory: Boolean(data?.hasOrderHistory), error: errMsg },
        { status }
      );
    }

    return NextResponse.json({ success: true, message: data.message });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error.";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  return handleProductStatusAction(req, "admin_delete_product");
}

export async function PATCH(req: NextRequest) {
  return handleProductStatusAction(req, "admin_deactivate_product");
}
