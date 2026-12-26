import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ─── TOKEN LİMİT YÖNETİMİ ───
// Claude API'ye gönderilecek maksimum karakter sayısı
// ~15.000 karakter ≈ ~4.000 token — güvenli sınır
const MAX_CHARS = 15000;

function truncateText(text: string): { text: string; truncated: boolean } {
  if (text.length <= MAX_CHARS) {
    return { text, truncated: false };
  }
  
  const slice = text.slice(0, MAX_CHARS);
  const lastBreak = Math.max(
    slice.lastIndexOf(". "),
    slice.lastIndexOf("\n"),
    slice.lastIndexOf("。")
  );
  const cutPoint = lastBreak > MAX_CHARS * 0.8 ? lastBreak + 1 : MAX_CHARS;
  return { text: text.slice(0, cutPoint), truncated: true };
}

// ─── PDF METİN ÇIKARMA ───
function pdfBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

serve(async (req) => {
  try {
    const body = await req.json();

    
    const record = body.record;
    if (!record) {
      return new Response(JSON.stringify({ error: "record bulunamadı" }), {
        status: 400,
      });
    }

    const noteId: string = record.id;
    const storagePath: string = record.storage_path; // örn: "notes/uuid.pdf"
    const noteTitle: string = record.title || "Ders Notu";

    if (!storagePath || !storagePath.endsWith(".pdf")) {
      
      return new Response(
        JSON.stringify({ message: "PDF değil, atlanıyor." }),
        { status: 200 }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // ───  ÖNBELLEKTE VAR MI? ───
    const { data: cached } = await supabase
      .from("note_ai_cache")
      .select("id")
      .eq("note_id", noteId)
      .single();

    if (cached) {
      return new Response(
        JSON.stringify({ message: "Zaten önbellekte mevcut." }),
        { status: 200 }
      );
    }

    // ───  PDF'İ STORAGE'DAN İNDİR ───
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("notes")
      .download(storagePath);

    if (downloadError || !fileData) {
      console.error("PDF indirme hatası:", downloadError);
      return new Response(
        JSON.stringify({ error: "PDF indirilemedi: " + downloadError?.message }),
        { status: 500 }
      );
    }

    const pdfBuffer = await fileData.arrayBuffer();
    const pdfBase64 = pdfBufferToBase64(pdfBuffer);

    // ───  CLAUDE API'YE GÖNDER ───
    const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY");
    if (!ANTHROPIC_API_KEY) {
      return new Response(
        JSON.stringify({ error: "ANTHROPIC_API_KEY ayarlanmamış." }),
        { status: 500 }
      );
    }

    const prompt = `Sen AtılımNest akademik platformunun AI asistanısın. Bu ders notunu analiz et.

ÇIKTI FORMATINI TAM OLARAK AŞAĞIDAKİ JSON YAPISI OLARAK VER. Başka hiçbir şey yazma.

{
  "summary": "3-4 cümlelik Türkçe özet.",
  "multipleChoice": [
    {
      "question": "Soru metni?",
      "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
      "answer": "A",
      "explanation": "Kısa açıklama"
    }
  ],
  "openEnded": ["Soru 1?", "Soru 2?", "Soru 3?"],
  "keyTerms": ["terim1", "terim2", "terim3", "terim4", "terim5", "terim6"],
  "qualityScore": {
    "overall": 85,
    "clarity": 88,
    "completeness": 82,
    "structure": 85,
    "feedback": "1-2 cümle geri bildirim."
  }
}

Kurallar:
- multipleChoice: tam 4 soru
- openEnded: tam 3 soru
- keyTerms: 6-8 terim
- Tüm içerik Türkçe
- Sadece JSON, başka hiçbir şey yazma`;

    const claudeResponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 2000,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "document",
                source: {
                  type: "base64",
                  media_type: "application/pdf",
                  data: pdfBase64,
                },
                title: noteTitle,
              },
              {
                type: "text",
                text: prompt,
              },
            ],
          },
        ],
      }),
    });

    if (!claudeResponse.ok) {
      const err = await claudeResponse.json();

      // ─── TOKEN LİMİT AŞILDI  KISA METİN FALLBACK ───
      if (err.error?.type === "invalid_request_error" && err.error?.message?.includes("token")) {
        console.warn("Token limiti aşıldı, metin kırpılarak tekrar deneniyor...");

        // PDF'den metin olarak çıkarmak yerine kısa bir özet iste
        const fallbackResponse = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": ANTHROPIC_API_KEY,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: "claude-sonnet-4-20250514",
            max_tokens: 2000,
            messages: [
              {
                role: "user",
                content: [
                  {
                    type: "document",
                    source: {
                      type: "base64",
                      media_type: "application/pdf",
                      // İlk ~%60'ını gönder
                      data: pdfBase64.slice(0, Math.floor(pdfBase64.length * 0.6)),
                    },
                    title: noteTitle,
                  },
                  { type: "text", text: prompt },
                ],
              },
            ],
          }),
        });

        if (!fallbackResponse.ok) {
          const fallbackErr = await fallbackResponse.json();
          throw new Error("Fallback da başarısız: " + fallbackErr.error?.message);
        }

        const fallbackData = await fallbackResponse.json();
        const fallbackRaw = fallbackData.content
          .map((c: any) => (c.type === "text" ? c.text : ""))
          .join("");

        return await saveToCache(supabase, noteId, fallbackRaw, true);
      }

      throw new Error("Claude API hatası: " + (err.error?.message || claudeResponse.status));
    }

    const claudeData = await claudeResponse.json();
    const rawText = claudeData.content
      .map((c: any) => (c.type === "text" ? c.text : ""))
      .join("");

    return await saveToCache(supabase, noteId, rawText, false);

  } catch (error: any) {
    console.error("analyze-note-pdf hatası:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
    });
  }
});

// ─── CACHE'E KAYDET ───
async function saveToCache(
  supabase: any,
  noteId: string,
  rawText: string,
  truncated: boolean
) {
  // JSON çıkar
  const jsonMatch = rawText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return new Response(
      JSON.stringify({ error: "Claude geçerli JSON döndürmedi." }),
      { status: 500 }
    );
  }

  let result;
  try {
    result = JSON.parse(jsonMatch[0]);
  } catch {
    return new Response(
      JSON.stringify({ error: "JSON parse hatası." }),
      { status: 500 }
    );
  }

  const { error: insertError } = await supabase.from("note_ai_cache").insert({
    note_id: noteId,
    summary: result.summary,
    multiple_choice: result.multipleChoice,
    open_ended: result.openEnded,
    key_terms: result.keyTerms,
    quality_score: result.qualityScore,
    truncated,
    created_at: new Date().toISOString(),
  });

  if (insertError) {
    console.error("Cache kayıt hatası:", insertError);
    return new Response(
      JSON.stringify({ error: "Cache kaydedilemedi: " + insertError.message }),
      { status: 500 }
    );
  }

  // ─── KALITE SKORUNU notes TABLOSUNA YAZ ───
  if (result.qualityScore) {
    const { error: updateError } = await supabase
      .from("notes")
      .update({ ai_quality_score: result.qualityScore })
      .eq("id", noteId);

    if (updateError) {
      console.error("Kalite skoru güncelleme hatası:", updateError);
    }
  }

  return new Response(
    JSON.stringify({ success: true, noteId, truncated }),
    { status: 200 }
  );
}