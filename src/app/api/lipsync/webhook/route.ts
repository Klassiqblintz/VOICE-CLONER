import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    const text = await req.text().catch(() => "");
    body = { raw: text };
  }

  const payload = body as Record<string, unknown>;
  const taskId =
    (payload.taskId as string | undefined) ??
    (payload.task_id as string | undefined) ??
    ((payload.data as Record<string, unknown> | undefined)?.taskId as string | undefined) ??
    "unknown";

  console.log("[lipsync webhook] received", JSON.stringify({ taskId, preview: JSON.stringify(payload).slice(0, 800) }));

  return NextResponse.json({ received: true, taskId }, { status: 200 });
}

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      message: "DreamFace webhook endpoint. Configure DREAMFACE_WEBHOOK_URL in env to enable push delivery.",
      url: "/api/lipsync/webhook",
    },
    { status: 200 }
  );
}
