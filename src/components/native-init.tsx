"use client";
import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";
import { initPush } from "@/lib/native";

export function NativeInit() {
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
  return null;
}