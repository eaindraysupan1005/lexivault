"use client";
import { useEffect } from "react";
import { setTimezone } from "@/actions/profile";

/** Sends the browser's time zone once per session when it differs from the stored one. */
export function TimezoneSync({ current }: { current: string }) {
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && tz !== current && sessionStorage.getItem("lv-tz") !== tz) {
      sessionStorage.setItem("lv-tz", tz);
      setTimezone(tz).catch(() => sessionStorage.removeItem("lv-tz"));
    }
  }, [current]);
  return null;
}
