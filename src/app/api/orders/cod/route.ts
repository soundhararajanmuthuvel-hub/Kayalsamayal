import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      error: "Cash on Delivery is no longer available. Please use Razorpay Online Payment.",
    },
    { status: 410 }
  );
}
