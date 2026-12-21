// Everyone's answers, for the host page. Needs the HOST_KEY as a bearer token.
import { timingSafeEqual } from "node:crypto";
import { allRsvps, StoreUnavailable } from "../lib/store.js";

function hostKey() {
  if (process.env.HOST_KEY) return process.env.HOST_KEY;
  return process.env.VERCEL ? null : "letmein";                   // local development only
}
function same(a, b) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function GET(request) {
  const key = hostKey();
  if (!key) return Response.json({ error: "Set HOST_KEY in the Vercel project settings first." }, { status: 503 });
  const given = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!given || !same(given, key)) return Response.json({ error: "Wrong password." }, { status: 401 });
  try {
    const rows = await allRsvps();
    rows.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    return Response.json({ rsvps: rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof StoreUnavailable) return Response.json({ error: err.message }, { status: 503 });
    console.error("rsvp list failed", err);
    return Response.json({ error: "Could not read RSVPs" }, { status: 500 });
  }
}
