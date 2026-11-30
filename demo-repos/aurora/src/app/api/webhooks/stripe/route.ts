import { NextResponse } from "next/server";
import Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { saveSubscription } from "@/lib/db";
import { logEvent } from "@/lib/logger";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const payload = await request.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      payload,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET ?? ""
    );
  } catch (error) {
    logEvent("stripe.webhook.rejected", { reason: String(error) });
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "customer.subscription.updated") {
    const subscription = event.data.object as Stripe.Subscription;
    await saveSubscription({
      workspaceId: subscription.metadata.workspaceId,
      status: subscription.status,
      currentPeriodEnd: subscription.current_period_end
    });
  }

  return NextResponse.json({ received: true });
}
