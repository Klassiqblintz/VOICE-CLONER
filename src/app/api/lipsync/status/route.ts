import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DreamfaceAuthError, DreamfaceApiError, pollTask } from "@/lib/dreamface";

export const runtime = "nodejs";

export async function GET(req: Request) {
  let authedUser;
  try {
    authedUser = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  const url = new URL(req.url);
  const taskId = url.searchParams.get("taskId")?.trim();
  if (!taskId) {
    return NextResponse.json({ error: "taskId query param is required" }, { status: 400 });
  }

  const profile = await prisma.user.findUnique({ where: { id: authedUser.id }, select: { dreamfaceApiKey: true } });
  const dreamfaceKey = profile?.dreamfaceApiKey?.trim() || null;

  try {
    const result = await pollTask(taskId, dreamfaceKey);
    return NextResponse.json(
      {
        taskId: result.taskId,
        status: result.status,
        rawStatus: result.rawStatus,
        reason: result.reason ?? null,
        outputUrl: result.outputUrl ?? null,
        outputType: result.outputType ?? null,
        videos: result.videos ?? [],
        images: result.images ?? [],
        audios: result.audios ?? [],
      },
      { status: 200 }
    );
  } catch (e) {
    if (e instanceof DreamfaceAuthError) {
      return NextResponse.json({ error: e.message }, { status: 503 });
    }
    if (e instanceof DreamfaceApiError) {
      const status = e.status && e.status >= 400 && e.status < 500 ? e.status : 502;
      return NextResponse.json({ error: e.message, code: e.code }, { status });
    }
    const message = e instanceof Error ? e.message : "Failed to poll task";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
