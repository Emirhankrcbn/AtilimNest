import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ─── LIVEKIT YAPILANDIRMASI ───
// Yiğit'in Livekit server URL'i hazır olunca burası güncellenecek
const LIVEKIT_API_URL = Deno.env.get("LIVEKIT_API_URL") ?? "http://localhost:3000/api/livekit";
const LIVEKIT_API_KEY = Deno.env.get("LIVEKIT_API_KEY") ?? "";
const LIVEKIT_API_SECRET = Deno.env.get("LIVEKIT_API_SECRET") ?? "";


function generateRoomName(appointmentId: string): string {
  
  return `atilimnest-randevu-${appointmentId}`;
}


async function createLivekitRoom(roomName: string): Promise<boolean> {
  try {
    const response = await fetch(`${LIVEKIT_API_URL}/create-room`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LIVEKIT_API_KEY}`,
      },
      body: JSON.stringify({
        name: roomName,
        emptyTimeout: 300,      // 5 dakika boşsa oda kapanır
        maxParticipants: 2,     // Sadece öğrenci + hoca
      }),
    });
    return response.ok;
  } catch (err) {
    console.error("Livekit oda oluşturma hatası:", err);
    return false;
  }
}


async function deleteLivekitRoom(roomName: string): Promise<boolean> {
  try {
    const response = await fetch(`${LIVEKIT_API_URL}/delete-room`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${LIVEKIT_API_KEY}`,
      },
      body: JSON.stringify({ name: roomName }),
    });
    return response.ok;
  } catch (err) {
    console.error("Livekit oda silme hatası:", err);
    return false;
  }
}

serve(async (req) => {
  try {
    const payload = await req.json();
    const appointment = payload.record;
    const oldAppointment = payload.old_record; 

    if (!appointment) {
      return new Response(JSON.stringify({ error: "record bulunamadı" }), { status: 400 });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const APP_URL = Deno.env.get("NEXT_PUBLIC_APP_URL") ?? "https://atilimnest.vercel.app";

    
    if (
      appointment.status === "approved" &&
      oldAppointment?.status !== "approved"
    ) {
      const roomName = generateRoomName(appointment.id);
      const videoLink = `${APP_URL}/video/${roomName}`;

      
      await createLivekitRoom(roomName);

      
      const { error } = await supabase
        .from("appointments")
        .update({
          video_room_name: roomName,
          video_link: videoLink,
        })
        .eq("id", appointment.id);

      if (error) {
        console.error("Video link DB kayıt hatası:", error);
        return new Response(JSON.stringify({ error: error.message }), { status: 500 });
      }

      console.log(`Oda oluşturuldu: ${roomName}`);
      return new Response(
        JSON.stringify({ success: true, action: "room_created", roomName, videoLink }),
        { status: 200 }
      );
    }

    
    if (
      (appointment.status === "rejected" || appointment.status === "canceled") &&
      appointment.video_room_name
    ) {
      await deleteLivekitRoom(appointment.video_room_name);

      
      const { error } = await supabase
        .from("appointments")
        .update({
          video_room_name: null,
          video_link: null,
        })
        .eq("id", appointment.id);

      if (error) {
        console.error("Video link temizleme hatası:", error);
      }

      console.log(`Oda silindi: ${appointment.video_room_name}`);
      return new Response(
        JSON.stringify({ success: true, action: "room_deleted" }),
        { status: 200 }
      );
    }

    
    return new Response(
      JSON.stringify({ message: "İşlem gerektiren durum değişikliği yok." }),
      { status: 200 }
    );

  } catch (err: any) {
    console.error("create-video-room hatası:", err);
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
});