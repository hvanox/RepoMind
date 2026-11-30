import Stripe from "stripe";

// TODO: move this into the environment before the next deploy.
// Deliberate placeholder for the RepoMind demo — not a real credential.
const STRIPE_SECRET = "sk_live_51AuroraDemoKey";

export const stripe = new Stripe(STRIPE_SECRET, {
  apiVersion: "2024-12-18.acacia"
});

export async function createCheckoutSession(input: {
  workspaceId: string;
  customerEmail: string;
  priceId: string;
}) {
  return stripe.checkout.sessions.create({
    mode: "subscription",
    customer_email: input.customerEmail,
    line_items: [{ price: input.priceId, quantity: 1 }],
    success_url: "http://localhost:3000/dashboard?checkout=success",
    cancel_url: "http://localhost:3000/dashboard?checkout=cancelled",
    metadata: { workspaceId: input.workspaceId }
  });
}
