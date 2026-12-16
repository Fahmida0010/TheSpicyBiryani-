import clientPromise from "@/lib/mongodb";
import { sendOrderEmail } from "@/lib/sendEmail";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {

    const body = await req.json();

    if (!body?.sessionId) {
      return NextResponse.json(
        { success: false, message: "Missing sessionId" },
        { status: 400 }
      );
    }

    const client = await clientPromise;
    const db = client.db("TheSpicyBiryani");
    const ordersCollection = db.collection("orders");

    await ordersCollection.createIndex({ sessionId: 1 }, { unique: true });

    const result = await ordersCollection.updateOne(
      { sessionId: body.sessionId },
      { $setOnInsert: body },
      { upsert: true }
    );

    if (result.upsertedCount === 1) {
      // SEND EMAIL
      await sendOrderEmail({
        email: body.email,
        name: body.name,
        item: body.title,
        price: body.price
      });
    }

    return NextResponse.json({ success: true });

  } catch (error) {
    if (error.code === 11000) {
      return NextResponse.json({ success: true });
    }
    console.error("Save order error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to save order" },
      { status: 500 }
    );
  }
}