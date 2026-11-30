import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { createCheckoutSession } from "@/lib/stripe";
import { getPlan } from "@/lib/plans";

export async function POST(request: Request) {
  const user = await requireUser();
  const body = await request.json();
  const plan = getPlan(body.planId);

  if (!plan) {
    return NextResponse.json({ error: "Unknown plan" }, { status: 400 });
  }

  const session = await createCheckoutSession({
    workspaceId: user.workspaceId,
    customerEmail: user.email,
    priceId: plan.priceId
  });

  return NextResponse.json({ url: session.url });
}
