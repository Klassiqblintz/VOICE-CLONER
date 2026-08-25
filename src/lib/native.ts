"use client";

import { Capacitor } from "@capacitor/core";

export const isNative = Capacitor.isNativePlatform();
export const isAndroid = Capacitor.getPlatform() === "android";

export async function pickCameraPhoto(): Promise<File | null> {
  const { Camera, CameraResultType, CameraSource } = await import("@capacitor/camera");
  const res = await Camera.getPhoto({ quality: 90, allowEditing: false, resultType: CameraResultType.Uri, source: CameraSource.Prompt });
  if (!res.webPath) return null;
  const blob = await (await fetch(res.webPath)).blob();
  return new File([blob], `camera-${Date.now()}.jpg`, { type: blob.type || "image/jpeg" });
}

export async function shareFile(url: string, title: string, text?: string) {
  try {
    const { Share } = await import("@capacitor/share");
    await Share.share({ url, title, text, dialogTitle: title });
    return true;
  } catch {
    if (navigator.share) { await navigator.share({ url, title, text }).catch(()=>{}); return true; }
    window.open(url, "_blank");
    return false;
  }
}

export async function saveToGallery(blob: Blob, fileName: string) {
  if (!isNative) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = fileName; a.click();
    setTimeout(()=>URL.revokeObjectURL(url), 2000);
    return;
  }
  const { Filesystem, Directory } = await import("@capacitor/filesystem");
  const b64 = await blobToBase64(blob);
  await Filesystem.writeFile({ path: fileName, data: b64, directory: Directory.Cache });
  const uri = await Filesystem.getUri({ path: fileName, directory: Directory.Cache });
  await shareFile(uri.uri, fileName);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader(); r.onloadend = () => {
      const s = r.result as string; res(s.includes(",") ? s.split(",")[1] : s);
    }; r.onerror = rej; r.readAsDataURL(blob);
  });
}

export function useNetworkStatus(onChange?: (online: boolean)=>void) {
  if (typeof window === "undefined") return;
  import("@capacitor/network").then(({ Network }) => {
    Network.getStatus().then(s => onChange?.(s.connected));
    Network.addListener("networkStatusChange", s => onChange?.(s.connected));
  }).catch(()=> {
    onChange?.(navigator.onLine);
    window.addEventListener("online", ()=>onChange?.(true));
    window.addEventListener("offline", ()=>onChange?.(false));
  });
}

export async function initPush(onToken?: (t:string)=>void, onNotification?: (n:unknown)=>void) {
  if (!isNative) return;
  const { PushNotifications } = await import("@capacitor/push-notifications");
  const perm = await PushNotifications.requestPermissions();
  if (perm.receive !== "granted") return;
  await PushNotifications.register();
  PushNotifications.addListener("registration", tok => onToken?.(tok.value));
  PushNotifications.addListener("pushNotificationReceived", n => onNotification?.(n));
}

export async function hapticImpact() {
  try { const { Haptics, ImpactStyle } = await import("@capacitor/haptics"); await Haptics.impact({ style: ImpactStyle.Medium }); } catch {}
}
