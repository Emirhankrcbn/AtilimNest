import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'


const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');

serve(async (req) => {
  try {
    
    const payload = await req.json();
    const match = payload.record;

    if (!match.student1_id || !match.student2_id) {
      return new Response(JSON.stringify({ message: "Öğrenci ID'leri eksik." }), { status: 400 });
    }

   
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    
    const { data: students, error } = await supabase
      .from('users')
      .select('email')
      .in('id', [match.student1_id, match.student2_id]);

    if (error || !students || students.length !== 2) {
      throw new Error("Öğrencilerin e-posta adresleri bulunamadı.");
    }

    
    const emails = students.map(s => s.email);

    
    const resResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: 'AtılımNest StudyBody <onboarding@resend.dev>',
        to: emails, 
        subject: `AtılımNest: Çalışma Arkadaşın Bulundu! 📚`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
            <h2 style="color: #0033a0;">StudyBody Eşleşmesi Başarılı!</h2>
            <p>Merhaba,</p>
            <p>Harika bir haberimiz var! AtılımNest StudyBody sisteminde aradığınız kriterlere uygun bir çalışma arkadaşı ile eşleştiniz.</p>
            <p>Hemen platforma girip mesajlaşmaya başlayabilir ve <strong>${match.topic || 'belirlediğiniz konu'}</strong> üzerine çalışma planınızı yapabilirsiniz. İyi çalışmalar dileriz!</p>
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