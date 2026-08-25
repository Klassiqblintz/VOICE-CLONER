"use client";
import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { initPush, useNetworkStatus } from "@/lib/native";

export function NativeInit() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    import("@capacitor/status-bar").then(({ StatusBar, Style }) => { StatusBar.setOverlaysWebView({ overlay: false }).catch(()=>{}); StatusBar.setStyle({ style: Style.Dark }).catch(()=>{}); }).catch(()=>{});
    import("@capacitor/splash-screen").then(({ SplashScreen }) => setTimeout(()=>SplashScreen.hide().catch(()=>{}), 800)).catch(()=>{});
    initPush(
      tok => { try{ localStorage.setItem("push-token", tok); }catch{} },
      n => { try{ const t = (n as {title?:string})?.title || "Klassiq Klones"; if("Notification" in window) new Notification(t); }catch{} }
    ).catch(()=>{});
    import("@capacitor/app").then(({ App }) => {
      App.addListener("backButton", ({ canGoBack }) => { if (!canGoBack) App.exitApp(); else window.history.back(); });
    }).catch(()=>{});
  }, []);
  useEffect(()=> useNetworkStatus(setOffline as never), []);
  if (!offline) return null;
  return (
    <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background shadow-lg">
      You’re offline — cached content only
    </div>
  );
}
