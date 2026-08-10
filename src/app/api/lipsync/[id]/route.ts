import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteFiles, uploadGenerationFile } from "@/lib/storage";
import { getSpaceJobStatus, downloadSpaceResult, SpaceNotConfiguredError } from "@/lib/lipsync";

export const runtime = "nodejs";

type Params = Promise<{ id: string }>;

export async function GET(_req: Request, { params }: { params: Params }) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const { id } = await params;
  const lipsync = await prisma.lipsyncVideo.findFirst({ where: { id, userId: user.id } });
  if (!lipsync) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (lipsync.status === "processing" && lipsync.spaceJobId) {
    try {
      const job = await getSpaceJobStatus(lipsync.spaceJobId);

      if (job.status === "done" && job.result_url) {
        const blob = await downloadSpaceResult(job.result_url);
        const videoPath = `lipsync/${user.id}/${lipsync.id}/result.mp4`;
        await uploadGenerationFile(videoPath, blob);
        await prisma.lipsyncVideo.update({
          where: { id: lipsync.id },
          data: { status: "done", videoPath, finishedAt: new Date() },
        });
        lipsync.status = "done";
        lipsync.videoPath = videoPath;
      } else if (job.status === "error") {
        await prisma.lipsyncVideo.update({
          where: { id: lipsync.id },
          data: { status: "error", error: job.error ?? "Lipsync failed on the worker" },
        });
        lipsync.status = "error";
        lipsync.error = job.error ?? "Lipsync failed on the worker";
      }
      // "queued" / "running": leave the row as-is; the client keeps polling.
    } catch (e) {
      if (e instanceof SpaceNotConfiguredError) {
        await prisma.lipsyncVideo.update({
          where: { id: lipsync.id },
          data: { status: "error", error: e.message },
        });
        return NextResponse.json({ status: "error", error: e.message });
      }
      // Transient worker error: keep the job queued; client can retry the poll.
      return NextResponse.json({ status: lipsync.status });
    }
  }

  return NextResponse.json({
    id: lipsync.id,
    status: lipsync.status,
    error: lipsync.error,
    videoUrl: lipsync.videoPath ? `/api/lipsync/${lipsync.id}/video` : null,
  });
}

export async function DELETE(_req: Request, { params }: { params: Params }) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }

  const { id } = await params;
  const lipsync = await prisma.lipsyncVideo.findFirst({ where: { id, userId: user.id } });
  if (!lipsync) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await deleteFiles(
    [lipsync.sourceVideoPath, lipsync.audioPath, lipsync.videoPath].filter(
      (p): p is string => Boolean(p)
    )
  );
  await prisma.lipsyncVideo.delete({ where: { id: lipsync.id } });

  return NextResponse.json({ ok: true });
}
