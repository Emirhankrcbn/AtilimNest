import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'


const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');

serve(async (req) => {
  try {
    
    const payload = await req.json();
    const appointment = payload.record;

    
    if (appointment.status !== 'approved' && appointment.status !== 'rejected') {
      return new Response(JSON.stringify({ message: "Durum onay/ret değil, pas geçildi." }), { status: 200 });
    }

    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    
    const { data: student } = await supabase
      .from('users')
      .select('email')
      .eq('id', appointment.student_id)
      .single();

    if (!student || !student.email) {
      throw new Error("Öğrencinin e-posta adresi bulunamadı.");
    }

    
    const durumMetni = appointment.status === 'approved' ? 'ONAYLANDI ✅' : 'REDDEDİLDİ ❌';
    const mesaj = appointment.status === 'approved'
        ? 'Harika haber! Öğretim görevlisi randevu talebinizi onayladı. Lütfen belirtilen saatte görüşmeye katılmayı unutmayın.'
        : 'Maalesef öğretim görevlisi randevu talebinizi reddetti. Lütfen uygun olan başka bir saat için tekrar talep oluşturun.';

    
    const resResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: 'AtılımNest Randevu <onboarding@resend.dev>', 
        to: student.email,
        subject: `AtılımNest: Randevu Talebiniz ${durumMetni}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
            <h2 style="color: #0033a0;">AtılımNest Randevu Sistemi</h2>
            <p>Merhaba,</p>
            <p>${mesaj}</p>
            <br/>
            <hr style="border: none; border-top: 1px solid #eaeaea;" />
            <p style="font-size: 12px; color: #888;">Bu e-posta AtılımNest tarafından otomatik olarak gönderilmiştir. Lütfen yanıtlamayınız.</p>
          </div>
        `
      })
    });

    const result = await resResponse.json();
    return new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } });

  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
});