// app/api/auth/register/route.ts
// Kullanıcı kaydı — sadece @atilim.edu.tr mailleri kabul eder

import { createClient } from "@/lib/supabase"
import { NextResponse } from "next/server"

export async function POST(req: Request) {
  const { email, password, firstName, lastName, role } = await req.json()

  // ─── @atilim.edu.tr kontrolü ───
  if (!email?.endsWith("@atilim.edu.tr")) {
    return NextResponse.json(
      { error: "Sadece @atilim.edu.tr uzantılı e-postalar kabul edilir." },
      { status: 400 }
    )
  }

  const supabase = createClient()

  // Supabase Auth ile kayıt — otomatik doğrulama maili gönderir
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`,
      data: {
        first_name: firstName,
        last_name: lastName,
        role: role ?? "student",
      },
    },
  })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }

  return NextResponse.json({ user: data.user }, { status: 201 })
}
