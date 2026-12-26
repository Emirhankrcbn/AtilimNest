// app/api/webhook/route.ts
// Stripe webhook — abonelik ve ödeme olaylarını işler

import { stripe } from "@/lib/stripe-service"
import { createClient } from "@/lib/supabase"
import { sendSubscriptionConfirmEmail } from "@/lib/mail-service"

export async function POST(req: Request) {
  const body = await req.text()
  const sig = req.headers.get("stripe-signature")!

  let event

  try {
    event = stripe.webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!
    )
  } catch (err) {
    return new Response("Webhook Error", { status: 400 })
  }

  const supabase = createClient()

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as any
    const userId = session.metadata?.user_id

    await supabase.from("subscriptions").insert({
      user_id: userId,
      stripe_customer_id: session.customer,
      stripe_subscription_id: session.subscription,
      status: "active",
    })

    if (userId) {
      const { data: userData } = await supabase
        .from("profiles")
        .select("email, first_name")
        .eq("id", userId)
        .single()

      if (userData?.email) {
        await sendSubscriptionConfirmEmail({
          to: userData.email,
          firstName: userData.first_name ?? "Kullanıcı",
          plan: session.metadata?.plan ?? "Pro",
        })
      }
    }
  }

  if (event.type === "payment_intent.succeeded") {
    const payment = event.data.object as any
    await supabase.from("purchases").insert({
      user_id: payment.metadata?.user_id,
      stripe_payment_intent: payment.id,
      amount: payment.amount / 100,
      currency: payment.currency,
    })
  }

  if (event.type === "customer.subscription.deleted") {
    const sub = event.data.object as any
    await supabase
      .from("subscriptions")
      .update({ status: "cancelled" })
      .eq("stripe_subscription_id", sub.id)
  }

  if (event.type === "invoice.payment_succeeded") {
    const invoice = event.data.object as any
    await supabase
      .from("subscriptions")
      .update({
        status: "active",
        current_period_end: new Date(invoice.period_end * 1000),
      })
      .eq("stripe_subscription_id", invoice.subscription)
  }

  return new Response("ok", { status: 200 })
}
