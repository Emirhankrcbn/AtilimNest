import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'


const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';

serve(async (req) => {
  try {
    
    const payload = await req.json();
    const newMessage = payload.record;

    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    
    // Yiğit users tablosuna 'expo_push_token' diye bir sütun eklemeli
    const { data: receiver } = await supabase
      .from('users')
      .select('expo_push_token')
      .eq('id', newMessage.receiver_id) 
      .single();

    if (!receiver || !receiver.expo_push_token) {
      return new Response(JSON.stringify({ error: "Kullanıcının push token'ı yok" }), { status: 400 });
    }

    
    const pushResponse = await fetch(EXPO_PUSH_ENDPOINT, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: receiver.expo_push_token,
        sound: 'default',
        title: 'Yeni bir mesajın var! 💬',
        body: newMessage.content, 
        data: { conversationId: newMessage.conversation_id }, // Zeynep bildirime tıklanınca hangi sohbete gideceğini bilsin
      }),
    });

    const result = await pushResponse.json();
    return new Response(JSON.stringify(result), { headers: { "Content-Type": "application/json" } });

  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
});