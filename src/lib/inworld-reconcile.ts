import { prisma } from "@/lib/prisma";
import { deleteInworldVoice, listInworldVoices, resolveInworldApiKey } from "@/lib/inworld";

/**
 * Delete cloned Inworld voices owned by the user's key that no longer have a local
 * database row (e.g. voices removed through the generic /api/voices delete routes,
 * which previously only cleaned local data). Returns the deleted Inworld voice IDs.
 */
export async function purgeOrphanedInworldVoices(
  userId: string,
  userKey?: string
): Promise<string[]> {
  let apiKey: string;
  try {
    apiKey = resolveInworldApiKey(userKey);
  } catch {
    return [];
  }

  const owned: string[] = [];
  let nextPageToken: string | undefined;
  do {
    const page = await listInworldVoices(apiKey, {
      isOwner: true,
      pageSize: 200,
      nextPageToken,
    });
    for (const v of page.voices) {
      if (v.id && !owned.includes(v.id)) owned.push(v.id);
    }
    nextPageToken = page.hasMore ? page.nextPageToken : undefined;
  } while (nextPageToken);

  if (owned.length === 0) return [];

  const rows = await prisma.voice.findMany({
    where: { userId, inworldVoiceId: { in: owned } },
    select: { inworldVoiceId: true },
  });
  const keep = new Set(
    rows.map((r) => r.inworldVoiceId).filter((v): v is string => Boolean(v))
  );

  const deleted: string[] = [];
  for (const id of owned) {
    if (keep.has(id)) continue;
    try {
      await deleteInworldVoice(apiKey, id);
      deleted.push(id);
    } catch (err) {
      console.warn(
        "[inworld-reconcile] Failed to delete orphaned voice",
        id,
        err instanceof Error ? err.message : err
      );
    }
  }
  return deleted;
}

/** Best-effort upstream deletion for a locally deleted Inworld voice. */
export async function deleteInworldVoiceForRow(
  userKey: string | null | undefined,
  inworldVoiceId: string | null | undefined
): Promise<void> {
  if (!inworldVoiceId) return;
  try {
    await deleteInworldVoice(resolveInworldApiKey(userKey || undefined), inworldVoiceId);
  } catch (err) {
    console.warn(
      "[inworld-reconcile] Failed to delete Inworld voice",
      inworldVoiceId,
      err instanceof Error ? err.message : err
    );
  }
}
