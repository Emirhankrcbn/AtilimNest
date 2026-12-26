"use client";

import { useState, useEffect } from "react";
import { createBrowserClient } from "@supabase/ssr";

export default function PricingPage() {
  const [loading, setLoading] = useState<'aylik' | 'yillik' | null>(null);
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUser({ id: data.user.id, email: data.user.email ?? "" });
      }
    });
  }, []);

  const handleCheckout = async (planType: 'aylik' | 'yillik') => {
    if (!user) {
      alert("Lütfen önce giriş yapın.");
      return;
    }

    setLoading(planType);
    try {
      const res = await fetch('/api/stripe/create-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          userEmail: user.email,
          planType,
        }),
      });
      const data = await res.json();

      if (data.url) {
        window.location.href = data.url;
      } else {
        console.error("URL alınamadı:", data.error);
        alert("Ödeme sayfası açılamadı: " + data.error);
      }
    } catch (err) {
      console.error("İşlem Hatası:", err);
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-white gap-8 p-8">
      <h2 className="text-3xl font-bold">Premium Planları</h2>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Aylık Plan */}
        <div className="border rounded-2xl p-8 flex flex-col items-center gap-4 shadow-md w-72">
          <h3 className="text-xl font-bold">Aylık Premium</h3>
          <p className="text-gray-500 text-sm text-center">Tüm notlara sınırsız erişim, AI özet ve daha fazlası.</p>
          <span className="text-3xl font-bold text-[#0033a0]">₺99 <span className="text-base font-normal text-gray-500">/ ay</span></span>
          <button
            onClick={() => handleCheckout('aylik')}
            disabled={loading !== null}
            className="bg-[#0033a0] text-white px-8 py-3 rounded-xl font-bold shadow hover:bg-blue-800 transition disabled:opacity-50 w-full"
          >
            {loading === 'aylik' ? 'Yönlendiriliyor...' : 'Aylık Başla'}
          </button>
        </div>

        {/* Yıllık Plan */}
        <div className="border-2 border-[#0033a0] rounded-2xl p-8 flex flex-col items-center gap-4 shadow-lg w-72 relative">
          <span className="absolute -top-3 bg-[#0033a0] text-white text-xs px-3 py-1 rounded-full font-bold">En Avantajlı</span>
          <h3 className="text-xl font-bold">Yıllık Premium</h3>
          <p className="text-gray-500 text-sm text-center">2 ay bedava! Yıllık öde, tasarruf et.</p>
          <span className="text-3xl font-bold text-[#0033a0]">₺990 <span className="text-base font-normal text-gray-500">/ yıl</span></span>
          <button
            onClick={() => handleCheckout('yillik')}
            disabled={loading !== null}
            className="bg-[#0033a0] text-white px-8 py-3 rounded-xl font-bold shadow hover:bg-blue-800 transition disabled:opacity-50 w-full"
          >
            {loading === 'yillik' ? 'Yönlendiriliyor...' : 'Yıllık Başla'}
          </button>
        </div>
      </div>
    </div>
  );
}