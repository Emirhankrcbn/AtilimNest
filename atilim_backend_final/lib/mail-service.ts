// lib/mail-service.ts
// Resend ile mail gönderimi — kayıt doğrulama ve abonelik onayı

import { Resend } from "resend"

const resend = new Resend(process.env.RESEND_API_KEY!)
const FROM = "AtılımNest <noreply@atilimnest.com>"

// ─── Abonelik onay maili ───
export async function sendSubscriptionConfirmEmail({
  to,
  firstName,
  plan,
}: {
  to: string
  firstName: string
  plan: string
}) {
  return await resend.emails.send({
    from: FROM,
    to,
    subject: `${plan} Plan Aktif — AtılımNest`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px">
        <h2 style="color:#1d3a8a">Merhaba ${firstName} 👋</h2>
        <p><strong>${plan} planın</strong> başarıyla aktif edildi.</p>
        <p>Artık tüm premium özelliklere erişebilirsin.</p>
        <a href="${process.env.NEXT_PUBLIC_APP_URL}/profile.html"
           style="display:inline-block;margin-top:16px;padding:12px 24px;
                  background:#1d3a8a;color:white;border-radius:8px;
                  text-decoration:none;font-weight:600;">
          Profile Git
        </a>
        <p style="margin-top:24px;font-size:12px;color:#9ca3af">
          AtılımNest · Atılım Üniversitesi
        </p>
      </div>
    `,
  })
}

// ─── Randevu onay maili ───
export async function sendAppointmentConfirmEmail({
  to,
  firstName,
  instructorName,
  date,
  time,
  room,
}: {
  to: string
  firstName: string
  instructorName: string
  date: string
  time: string
  room: string
}) {
  return await resend.emails.send({
    from: FROM,
    to,
    subject: `Randevu Onaylandı — ${instructorName}`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px">
        <h2 style="color:#1d3a8a">Randevun Onaylandı ✅</h2>
        <p>Merhaba ${firstName},</p>
        <div style="background:#f0f4ff;border-radius:10px;padding:16px;margin:16px 0">
          <p><strong>Öğretim Görevlisi:</strong> ${instructorName}</p>
          <p><strong>Tarih:</strong> ${date}</p>
          <p><strong>Saat:</strong> ${time}</p>
          <p><strong>Yer:</strong> ${room}</p>
        </div>
        <p style="font-size:12px;color:#9ca3af">
          Randevudan 24 saat önce hatırlatma maili alacaksın.
        </p>
        <p style="font-size:12px;color:#9ca3af">
          AtılımNest · Atılım Üniversitesi
        </p>
      </div>
    `,
  })
}

// ─── Randevu hatırlatma maili (24 saat önce) ───
export async function sendAppointmentReminderEmail({
  to,
  firstName,
  instructorName,
  date,
  time,
  room,
}: {
  to: string
  firstName: string
  instructorName: string
  date: string
  time: string
  room: string
}) {
  return await resend.emails.send({
    from: FROM,
    to,
    subject: `Yarın Randevun Var — ${instructorName}`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px">
        <h2 style="color:#1d3a8a">Randevu Hatırlatması 🔔</h2>
        <p>Merhaba ${firstName}, yarın bir randevun var:</p>
        <div style="background:#fffbeb;border-left:4px solid #f59e0b;
                    border-radius:6px;padding:14px;margin:16px 0">
          <p><strong>${instructorName}</strong></p>
          <p>${date} · ${time}</p>
          <p>📍 ${room}</p>
        </div>
        <p style="font-size:12px;color:#9ca3af">AtılımNest · Atılım Üniversitesi</p>
      </div>
    `,
  })
}
