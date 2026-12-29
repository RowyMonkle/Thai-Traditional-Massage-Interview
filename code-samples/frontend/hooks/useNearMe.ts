"use client";

import { useCallback, useState } from "react";
import type { LatLng } from "@/lib/geo";

export type NearMeStatus = "idle" | "locating" | "ready" | "denied" | "unsupported";

// The visitor's position for "nearest first" / "near me". The browser asks permission when
// locate() runs and the position stays in this page; nothing is sent to the server.
// stop() forgets the position again (the shop finder's "Near me" switch).
export function useNearMe({ highAccuracy = false }: { highAccuracy?: boolean } = {}) {
  const [position, setPosition] = useState<LatLng | null>(null);
  const [status, setStatus] = useState<NearMeStatus>("idle");

  const locate = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("unsupported");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setStatus("ready");
      },
      () => setStatus("denied"),
      { enableHighAccuracy: highAccuracy, timeout: 10000, maximumAge: 60000 },
    );
  }, [highAccuracy]);

  const stop = useCallback(() => {
    setPosition(null);
    setStatus("idle");
  }, []);

  return { position, status, locate, stop };
}
