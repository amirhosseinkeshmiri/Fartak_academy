"use server";

import { getUserPhone } from "../user/getUserPhone";

const SPOTPLAYER_KEY = process.env.SPOTPLAYER_KEY!;

export async function getCourseLisence(
  spot_id: string,
  test: boolean = false
): Promise<{ key: string } | false> {
  const phone = await getUserPhone();

  // Diagnostics — remove once licensing is confirmed working.
  console.log("[SpotPlayer] request:", {
    keyLen: SPOTPLAYER_KEY?.length,
    keyTail: SPOTPLAYER_KEY?.slice(-6),
    spot_id,
    phone,
    test,
  });

  if (!spot_id || !spot_id.trim()) {
    console.error("[SpotPlayer] missing spot_id (course has no spot_license set)");
    return false;
  }
  if (!phone) {
    console.error("[SpotPlayer] missing user phone (watermark text required)");
    return false;
  }

  const res = await fetch("https://panel.spotplayer.ir/license/edit/", {
    method: "POST",
    headers: {
      $API: SPOTPLAYER_KEY,
      $LEVEL: "-1",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      test,
      course: [spot_id],
      name: "customer",
      watermark: { texts: [{ text: phone }] },
    }),
  });

  const text = await res.text();
  console.log("[SpotPlayer] response:", res.status, text);

  if (!res.ok) {
    return false;
  }

  return JSON.parse(text);
}
