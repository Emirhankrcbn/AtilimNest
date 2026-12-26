import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// ─── ADMIN KONTROLÜ ───
async function isAdmin(req: Request): Promise<boolean> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return false;

  const token = authHeader.replace('Bearer ', '');
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return false;

  
  const { data } = await supabase
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single();

  return data?.role === 'admin';
}

export async function GET(req: Request) {
  try {
    // Admin kontrolü
    const admin = await isAdmin(req);
    if (!admin) {
      return NextResponse.json({ error: 'Yetkisiz erişim.' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const period = searchParams.get('period') || 'month'; // month | year | all

    // ─── DÖNEM HESAPLA ───
    const now = Math.floor(Date.now() / 1000);
    let createdAfter: number;
    if (period === 'month') {
      createdAfter = now - 30 * 24 * 60 * 60;
    } else if (period === 'year') {
      createdAfter = now - 365 * 24 * 60 * 60;
    } else {
      createdAfter = 0;
    }

    // ─── STRİPE: ÖDEMELER ───
    const charges = await stripe.charges.list({
      limit: 100,
      created: createdAfter > 0 ? { gte: createdAfter } : undefined,
    });

    const successfulCharges = charges.data.filter(c => c.status === 'succeeded');
    const totalRevenue = successfulCharges.reduce((sum, c) => sum + c.amount, 0) / 100;

    // ─── STRİPE: AKTİF ABONELİKLER ───
    const subscriptions = await stripe.subscriptions.list({
      status: 'active',
      limit: 100,
    });

    const monthlyCount = subscriptions.data.filter(s =>
      s.items.data[0]?.price.id === process.env.NEXT_PUBLIC_STRIPE_PREMIUM_PRICE_ID
    ).length;

    const yearlyCount = subscriptions.data.filter(s =>
      s.items.data[0]?.price.id === process.env.NEXT_PUBLIC_STRIPE_YILLIK_PRICE_ID
    ).length;

    // ─── SUPABASE: NOT SATIŞLARI ───
    const purchasesQuery = supabase
      .from('purchases')
      .select('amount, created_at');

    if (createdAfter > 0) {
      purchasesQuery.gte('created_at', new Date(createdAfter * 1000).toISOString());
    }

    const { data: purchases } = await purchasesQuery;
    const noteSalesTotal = purchases?.reduce((sum, p) => sum + (p.amount || 0), 0) || 0;
    const noteSalesCount = purchases?.length || 0;

    // ─── SUPABASE: TOPLAM KULLANICI ───
    const { count: totalUsers } = await supabase
      .from('users')
      .select('*', { count: 'exact', head: true });

    // ─── AYLIK GELİR GRAFİĞİ (son 6 ay) ───
    const monthlyRevenue: { month: string; revenue: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const start = new Date(date.getFullYear(), date.getMonth(), 1);
      const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);

      const { data: monthPurchases } = await supabase
        .from('purchases')
        .select('amount')
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString());

      const { data: monthSubs } = await supabase
        .from('subscriptions')
        .select('plan')
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString())
        .eq('status', 'active');

      const subRevenue = monthSubs?.reduce((sum, s) =>
        sum + (s.plan === 'premium_yearly' ? 990 : 99), 0) || 0;
      const noteRevenue = monthPurchases?.reduce((sum, p) =>
        sum + (p.amount || 0), 0) || 0;

      monthlyRevenue.push({
        month: start.toLocaleString('tr-TR', { month: 'short', year: 'numeric' }),
        revenue: subRevenue + noteRevenue,
      });
    }

    return NextResponse.json({
      period,
      overview: {
        totalRevenue,
        activeSubscriptions: subscriptions.data.length,
        monthlySubscriptions: monthlyCount,
        yearlySubscriptions: yearlyCount,
        noteSalesCount,
        noteSalesTotal,
        totalUsers: totalUsers || 0,
      },
      monthlyRevenue,
      generatedAt: new Date().toISOString(),
    });

  } catch (error: any) {
    console.error('Gelir raporu hatası:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}