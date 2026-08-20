import { NextResponse } from "next/server";
import { auth, AuthError } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

const BUCKET = "news-videos";

async function ensureBucket() {
  const supabase = await createClient();
  const { data } = await supabase.storage.getBucket(BUCKET);
  if (!data) {
    await supabase.storage.createBucket(BUCKET, { public: true });
  }
}

export async function POST(req: Request) {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    throw e;
  }

  try {
    const form = await req.formData();
    const file = form.get("video");
    const title = String(form.get("title") || "News Video");
    const storyboardRaw = String(form.get("storyboard") || "{}");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "Video file required" }, { status: 400 });
    }

    await ensureBucket();

    const supabase = await createClient();
    const id = randomUUID();
    const ext = file.name.split(".").pop() || "mp4";
    const path = `${user.id}/${id}.${ext}`;

    const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, {
      contentType: file.type || "video/mp4",
      upsert: false,
    });
    if (uploadError) throw uploadError;

    const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(path);
    const outputUrl = urlData.publicUrl;

    let storyboard;
    try {
      storyboard = JSON.parse(storyboardRaw);
    } catch {
      storyboard = undefined;
    }

    const job = await prisma.newsVideoJob.create({
      data: {
        id,
        userId: user.id,
        title,
        storyboard: storyboard || undefined,
        status: "done",
        outputUrl,
      },
    });

    return NextResponse.json({ job });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Upload failed";
    console.error("jobs route error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET() {
  let user;
  try {
    user = await auth();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    throw e;
  }

  try {
    const jobs = await prisma.newsVideoJob.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { id: true, title: true, status: true, outputUrl: true, storyboard: true, createdAt: true },
    });
    return NextResponse.json({ jobs });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to list jobs";
    console.error("jobs list error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}