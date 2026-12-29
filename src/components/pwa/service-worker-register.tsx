"use client";

import { useEffect } from "react";

import { shouldRegisterServiceWorker } from "@/lib/pwa/should-register-sw";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!shouldRegisterServiceWorker(process.env.NODE_ENV)) {
      return;
    }
    if (!("serviceWorker" in navigator)) {
      return;
    }

    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => {
      console.error("[PWA] Service worker registration failed", error);
    });
  }, []);

  return null;
}