import { NextResponse } from 'next/server';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

export async function POST(req: Request) {
  try {
    const { userId, userEmail, noteId, noteTitle, notePrice } = await req.json();

    if (!userId || !noteId || !notePrice) {
      return NextResponse.json(
        { error: 'userId, noteId ve notePrice zorunludur.' },
        { status: 400 }
      );
    }

    if (notePrice <= 0) {
      return NextResponse.json(
        { error: 'Bu not ücretsiz, satın alma gerekmez.' },
        { status: 400 }
      );
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      customer_email: userEmail,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'try',
            unit_amount: Math.round(notePrice * 100), 
            product_data: {
              name: noteTitle || 'Ders Notu',
              description: 'AtılımNest - Tek seferlik not erişimi',
            },
          },
        },
      ],
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/odeme-basarili?noteId=${noteId}`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/notlar/${noteId}`,
      metadata: {
        userId,
        noteId,
      },
    });

    return NextResponse.json({ url: session.url });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}