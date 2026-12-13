import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { isProductionRuntime } from "@/lib/runtime-env";
import { handleInboundComplianceSms } from "@/lib/sms/compliance";

type TwilioInboundForm = {
  From?: string;
  To?: string;
  Body?: string;
  MessageSid?: string;
  SmsStatus?: string;
  MessageStatus?: string;
};

const EMPTY_TWIML =
  '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';

function emptyTwimlResponse(): NextResponse {
  return new NextResponse(EMPTY_TWIML, {
    status: 200,
    headers: { "Content-Type": "text/xml" },
  });
}

async function validateTwilioRequest(
  request: Request,
  params: Record<string, string>,
): Promise<boolean> {
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  if (!authToken) {
    return !isProductionRuntime();
  }

  const signature = request.headers.get("x-twilio-signature");
  if (!signature) return false;

  const url = request.url;
  const twilio = await import("twilio");
  return twilio.validateRequest(authToken, signature, url, params);
}

export async function POST(request: Request) {
  const form = await request.formData();
  const params: Record<string, string> = {};
  form.forEach((value, key) => {
    params[key] = String(value);
  });

  const authorized = await validateTwilioRequest(request, params);
  if (!authorized) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
  }

  const payload = params as TwilioInboundForm;
  const status = payload.MessageStatus ?? payload.SmsStatus;
  if (status && payload.MessageSid) {
    await prisma.smsMessage.updateMany({
      where: { providerSid: payload.MessageSid },
      data: {
        status: status === "delivered" ? "delivered" : status === "failed" ? "failed" : "sent",
      },
    });
    return NextResponse.json({ ok: true, status: true });
  }

  const from = payload.From?.trim();
  const body = payload.Body ?? "";
  if (!from) {
    return NextResponse.json({ error: "Missing From" }, { status: 400 });
  }

  const result = await handleInboundComplianceSms({
    fromPhone: from,
    body,
    providerSid: payload.MessageSid,
  });

  if (result.handled) {
    return emptyTwimlResponse();
  }

  return emptyTwimlResponse();
}