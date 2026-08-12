export function formatDuration(seconds: number): string {
  const s = Math.floor(seconds % 60);
  const m = Math.floor(seconds / 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function blobToFile(blob: Blob, name: string, type: string): File {
  return new File([blob], name, { type });
}

export function readAudioDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const element: HTMLMediaElement =
      file.type.startsWith("video/") || !("Audio" in window)
        ? document.createElement("video")
        : new Audio();
    element.preload = "metadata";
    element.src = url;
    element.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      if (!Number.isFinite(element.duration)) reject(new Error("Could not read audio duration"));
      else resolve(element.duration);
    };
    element.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read audio file"));
    };
  });
}

export async function convertToWavFile(blob: Blob, fileName = "recording.wav"): Promise<File> {
  const arrayBuffer = await blob.arrayBuffer();
  const ctx = new AudioContext();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const wavBuffer = audioBufferToWav(audioBuffer);
    return blobToFile(new Blob([wavBuffer], { type: "audio/wav" }), fileName, "audio/wav");
  } finally {
    void ctx.close();
  }
}

export function sniffAudioFormat(arrayBuffer: ArrayBuffer): string {
  const bytes = new Uint8Array(arrayBuffer.slice(0, 64));
  if (bytes.length < 12) return "too small to identify";
  const head = String.fromCharCode(...bytes.subarray(0, 12));
  if (head.startsWith("RIFF") && head.slice(8, 12) === "WAVE") return "a WAV file";
  if (head.startsWith("OggS")) return "an Ogg/Opus file";
  if (head.startsWith("fLaC")) return "a FLAC file";
  if (head.slice(4, 8) === "ftyp") return "an M4A/MP4 file";
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) return "an MP3 file (ID3 tag)";
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return "an MP3 file";
  if (bytes[0] === 0x30 && bytes[1] === 0x26 && bytes[2] === 0xb2 && bytes[3] === 0x75) return "a WMA file";
  if (head.startsWith("FORM") && head.slice(8, 12) === "AIFF") return "an AIFF file";
  return "an unknown format";
}

export async function decodeAudioBuffer(
  arrayBuffer: ArrayBuffer,
  mime: string
): Promise<AudioBuffer> {
  const ctx = new AudioContext();
  try {
    return await ctx.decodeAudioData(arrayBuffer);
  } catch {
    return decodeWithMediaElement(arrayBuffer, mime);
  } finally {
    void ctx.close().catch(() => {});
  }
}

async function decodeWithMediaElement(arrayBuffer: ArrayBuffer, mime: string): Promise<AudioBuffer> {
  const url = URL.createObjectURL(new Blob([arrayBuffer], { type: mime || "audio/mpeg" }));
  const audio = new Audio();
  await new Promise<void>((resolve, reject) => {
    audio.onloadedmetadata = () => resolve();
    audio.onerror = () => reject(new Error("Media element could not read the file"));
    audio.src = url;
  });
  const sampleRate = 44100;
  const offline = new OfflineAudioContext(
    2,
    Math.max(1, Math.ceil(audio.duration * sampleRate)),
    sampleRate
  );
  const live = new AudioContext({ sampleRate });
  try {
    const dest = live.createMediaStreamDestination();
    live.createMediaElementSource(audio).connect(dest);
    const source = (offline as unknown as {
      createMediaStreamSource(stream: MediaStream): AudioNode;
    }).createMediaStreamSource(dest.stream);
    source.connect(offline.destination);
    audio.currentTime = 0;
    audio.muted = true;
    await audio.play();
    const rendered = await offline.startRendering();
    audio.pause();
    return rendered;
  } finally {
    audio.src = "";
    URL.revokeObjectURL(url);
    void live.close().catch(() => {});
  }
}

export function audioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, "data");
  view.setUint32(40, dataSize, true);

  const channelData: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) channelData.push(buffer.getChannelData(c));

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, channelData[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }
  return out;
}

function writeString(view: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
}