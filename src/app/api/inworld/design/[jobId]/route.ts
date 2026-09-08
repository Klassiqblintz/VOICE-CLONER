import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { getDesignJobStatus, InworldApiError, resolveInworldApiKey } from "@/lib/inworld";

export const runtime = "nodejs";

type Params = Promise<{ jobId: string }>;

export async function GET(_req: Request, { params }: { params: Params }) {
  const { jobId } = await params;
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) {
      return NextResponse.json({ error: e.message }, { status: 401 });
    }
    throw e;
  }

  try {
    const result = await getDesignJobStatus(resolveInworldApiKey(user.inworldApiKey || undefined), jobId);

    if (result.status === "completed" && result.voiceIds && result.voiceIds.length > 0) {
      return NextResponse.json({
        status: "completed",
        candidates: result.voiceIds,
        voiceId: result.voiceIds[0],
      });
    }

    return NextResponse.json({
      status: result.status,
      candidates: result.voiceIds ?? [],
    });
  } catch (err) {
    if (err instanceof InworldApiError) {
      console.error("[inworld/design/[jobId]] Inworld API error:", err.message);
    } else if (err instanceof Error) {
      console.error("[inworld/design/[jobId]] error:", err.message);
    }
    return NextResponse.json({ status: "running", candidates: [] });
  }
}