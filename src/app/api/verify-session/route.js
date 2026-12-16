import Stripe from "stripe";
import { NextResponse } from "next/server";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export async function POST(req) {

  const { session_id } = await req.json();

  if (!session_id) {
    return NextResponse.json({ message: "Missing session_id" }, { status: 400 });
  }

  const session = await stripe.checkout.sessions.retrieve(session_id);

  if (session.payment_status !== "paid") {
    return NextResponse.json({ message: "Payment not completed" }, { status: 400 });
  }

  return NextResponse.json({

    name: session.metadata.name,
    email: session.metadata.email,
    title: session.metadata.title,
    category: session.metadata.category,
    price: session.metadata.price,
    sessionId: session.id,
    paymentStatus: "paid",
    date: new Date()

  });

}