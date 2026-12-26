import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');

serve(async () => {
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    
    const yarin = new Date();
    yarin.setDate(yarin.getDate() + 1);
    const yarinBaslangic = new Date(yarin.setHours(0,0,0,0)).toISOString();
    const yarinBitis = new Date(yarin.setHours(23,59,59,999)).toISOString();

    
    const { data: appointments, error } = await supabase
      .from('appointments')
      .select(`
        *,
        student:users!appointments_student_id_fkey (email),
        instructor:users!appointments_instructor_id_fkey (email)
      `)
      .eq('status', 'approved')
      .gte('scheduled_at', yarinBaslangic)
      .lte('scheduled_at', yarinBitis);

    if (error) throw error;
    if (!appointments || appointments.length === 0) {
      return new Response(JSON.stringify({ message: "Yarına ait randevu bulunamadı, yatışa devam." }), { status: 200 });
    }

    
    let gonderilenSayisi = 0;
    for (const randevu of appointments) {
      
      const studentEmail = randevu.student?.email;
      // @ts-ignore
      const instructorEmail = randevu.instructor?.email;

      if (studentEmail && instructorEmail) {
         await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${RESEND_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: 'AtılımNest Asistanı <onboarding@resend.dev>',
            to: [studentEmail, instructorEmail],
            subject: `AtılımNest: Hatırlatma! Yarın Randevunuz Var ⏰`,
            html: `
              <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
                <h2 style="color: #0033a0;">Randevu Hatırlatması</h2>
                <p>Merhaba,</p>
                <p>Yarın için planlanmış bir AtılımNest görüşmeniz olduğunu hatırlatmak istedik.</p>
                <p>Lütfen görüşme saatinde link üzerinden (veya ofiste) hazır bulunmayı unutmayın. İyi çalışmalar!</p>
              </div>
            `
          })
        });
        gonderilenSayisi++;
      }
    }

    return new Response(JSON.stringify({ message: `${gonderilenSayisi} randevu için hatırlatma gönderildi!` }), { headers: { "Content-Type": "application/json" } });

  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
});