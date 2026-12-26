// app/auth/callback/route.ts
// Supabase mail doğrulama linkine tıklandığında buraya gelir

import { createClient } from "@/lib/supabase"
import { NextResponse } from "next/server"

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const code = searchParams.get("code")

  if (code) {
    const supabase = createClient()
    await supabase.auth.exchangeCodeForSession(code)
  }

  // Doğrulama tamamlandı, ana sayfaya yönlendir
  return NextResponse.redirect(
    new URL("/home.html", process.env.NEXT_PUBLIC_APP_URL)
  )
}
