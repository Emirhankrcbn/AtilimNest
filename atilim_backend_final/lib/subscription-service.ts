// lib/subscription-service.ts

import { createClient } from "./supabase"

// Abonelik oluştur
export async function createSubscription(data: {
  user_id: string
  customer: string
  subscription: string
  status: string
  current_period_end: number
}) {
  const supabase = createClient()

  return await supabase.from("subscriptions").insert({
    user_id: data.user_id,
    stripe_customer_id: data.customer,
    stripe_subscription_id: data.subscription,
    status: data.status,
    current_period_end: new Date(data.current_period_end * 1000),
  })
}

// Kullanıcının aktif aboneliğini getir
export async function getActiveSubscription(userId: string) {
  const supabase = createClient()

  const { data, error } = await supabase
    .from("subscriptions")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .single()

  if (error) return null
  return data
}

// Abonelik var mı kontrol et
export async function hasActiveSubscription(userId: string): Promise<boolean> {
  const sub = await getActiveSubscription(userId)
  return !!sub
}
