// import clientPromise from "@/lib/mongodb";
// import { sendOrderEmail } from "@/lib/sendEmail";
// import { NextResponse } from "next/server";

// export async function POST(req) {
//   try {

//     const body = await req.json();

//     if (!body?.sessionId) {
//       return NextResponse.json(
//         { success: false, message: "Missing sessionId" },
//         { status: 400 }
//       );
//     }

//     const client = await clientPromise;
//     const db = client.db("TheSpicyBiryani");
//     const ordersCollection = db.collection("orders");

//     await ordersCollection.createIndex({ sessionId: 1 }, { unique: true });

//     const result = await ordersCollection.updateOne(
//       { sessionId: body.sessionId },
//       { $setOnInsert: body },
//       { upsert: true }
//     );

//     if (result.upsertedCount === 1) {
//       // SEND EMAIL
//       await sendOrderEmail({
//         email: body.email,
//         name: body.name,
//         item: body.title,
//         price: body.price
//       });
//     }

//     return NextResponse.json({ success: true });

//   } catch (error) {
//     if (error.code === 11000) {
//       return NextResponse.json({ success: true });
//     }
//     console.error("Save order error:", error);
//     return NextResponse.json(
//       { success: false, message: "Failed to save order" },
//       { status: 500 }
//     );
//   }
// }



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

    // Partial unique index: only enforces uniqueness when sessionId is a string
    // (avoids conflicts with older documents that don't have sessionId)
    await ordersCollection.createIndex(
      { sessionId: 1 },
      {
        unique: true,
        partialFilterExpression: { sessionId: { $type: "string" } },
      }
    );

    const normalizedEmail =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    const orderToInsert = {
      ...body,
      sessionId: String(body.sessionId).trim(),
      email: normalizedEmail,
      date: new Date(),
    };

    const result = await ordersCollection.updateOne(
      { sessionId: orderToInsert.sessionId },
      { $setOnInsert: orderToInsert },
      { upsert: true }
    );

    console.log("Order upsert result:", {
      sessionId: orderToInsert.sessionId,
      email: orderToInsert.email,
      matchedCount: result.matchedCount,
      upsertedCount: result.upsertedCount,
    });

    let emailSent = false;

    if (result.upsertedCount === 1) {
      try {
        await sendOrderEmail({
          email: orderToInsert.email,
          name: orderToInsert.name,
          item: orderToInsert.title,
          price: orderToInsert.price,
        });
        emailSent = true;
        console.log("Order confirmation email sent to:", orderToInsert.email);
      } catch (emailError) {
        // Don't fail the order save if email sending fails; log details for debugging
        console.error("Send order email error:", emailError);
      }
    }

    return NextResponse.json({
      success: true,
      inserted: result.upsertedCount === 1,
      emailSent,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json({
        success: true,
        inserted: false,
        duplicate: true,
      });
    }

    console.error("Save order error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to save order" },
      { status: 500 }
    );
  }
}