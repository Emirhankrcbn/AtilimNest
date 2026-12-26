import { NextResponse } from 'next/server';
import Stripe from 'stripe';


const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-10-16',
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    
    
    const { userId, userEmail, planType } = body; 

    if (!userId || !planType) {
      return NextResponse.json({ error: "Kullanıcı ID ve Plan Tipi gerekli" }, { status: 400 });
    }

   
    let secilenPriceId = '';
    
    if (planType === 'aylik') {
      secilenPriceId = process.env.NEXT_PUBLIC_STRIPE_PREMIUM_PRICE_ID!;
    } else if (planType === 'yillik') {
      secilenPriceId = process.env.NEXT_PUBLIC_STRIPE_YILLIK_PRICE_ID!;
    } else {
      
      return NextResponse.json({ error: "Geçersiz plan tipi" }, { status: 400 });
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'subscription', 
      customer_email: userEmail, 
      line_items: [
        {
          price: secilenPriceId, 
          quantity: 1,
        },
      ],
      
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/odeme-basarili`, 
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/pricing`,
      metadata: {
        userId: userId,
        planType: planType,
      },
    });

    return NextResponse.json({ url: session.url });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}