"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** On a phone the board shows one column at a time, so a plain visit opens the list instead. */
export function PhoneList() {
  const router = useRouter();
  useEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches) router.replace("/admin/projects?view=list");
  }, [router]);
  return null;
}
