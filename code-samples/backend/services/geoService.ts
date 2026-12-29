// [LOCATION] Shop coordinates: parse them out of Google Maps links / "lat, lng" text and validate them.

export type LatLng = { lat: number; lng: number };

export function isValidLatLng(lat: number, lng: number) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    // 0,0 is what an empty form produces, never a real shop
    !(lat === 0 && lng === 0)
  );
}

function pair(lat: string | undefined, lng: string | undefined): LatLng | null {
  const point = { lat: Number(lat), lng: Number(lng) };
  return isValidLatLng(point.lat, point.lng) ? point : null;
}

const NUM = String.raw`(-?\d{1,3}(?:\.\d+)?)`;

// 18°47'17.9"N 98°59'07.1"E — the format Google Maps shows for a dropped pin
function parseDms(text: string): LatLng | null {
  const m = text.match(
    /(\d{1,3})°\s*(\d{1,2})['′]\s*([\d.]+)["″]?\s*([NS])[\s,]+(\d{1,3})°\s*(\d{1,2})['′]\s*([\d.]+)["″]?\s*([EW])/i,
  );
  if (!m) return null;
  const toDec = (d: string, mi: string, s: string, hemi: string) =>
    (Number(d) + Number(mi) / 60 + Number(s) / 3600) * (/[SW]/i.test(hemi) ? -1 : 1);
  const point = { lat: toDec(m[1]!, m[2]!, m[3]!, m[4]!), lng: toDec(m[5]!, m[6]!, m[7]!, m[8]!) };
  return isValidLatLng(point.lat, point.lng) ? point : null;
}

// Coordinates found in a Google Maps URL or in plain text ("18.7883, 98.9853"). No network calls.
export function parseCoordinates(input: string | null | undefined): LatLng | null {
  if (!input) return null;
  const text = input.trim();
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch {
    // keep the raw text
  }

  // plain "lat, lng"
  const plain = decoded.match(new RegExp(`^${NUM}\\s*[, ]\\s*${NUM}$`));
  if (plain) return pair(plain[1], plain[2]);

  const dms = parseDms(decoded);
  if (dms) return dms;

  // !3d<lat>!4d<lng> is the place pin itself (the last pair wins); prefer it over the viewport
  const pins = [...decoded.matchAll(new RegExp(`!3d${NUM}!4d${NUM}`, "g"))];
  const lastPin = pins[pins.length - 1];
  if (lastPin) {
    const p = pair(lastPin[1], lastPin[2]);
    if (p) return p;
  }

  // ?q= / query= / ll= / center= / destination= / daddr=
  const param = decoded.match(
    new RegExp(`[?&](?:q|query|ll|sll|center|destination|daddr|loc)=(?:loc:)?${NUM}\\s*,\\s*${NUM}`),
  );
  if (param) {
    const p = pair(param[1], param[2]);
    if (p) return p;
  }

  // /@lat,lng,zoom — the map viewport centre
  const at = decoded.match(new RegExp(`@${NUM},${NUM}`));
  if (at) return pair(at[1], at[2]);

  return null;
}

// only Google Maps hosts are fetched, so this cannot be used to reach other servers
const MAP_HOSTS = [
  /^maps\.app\.goo\.gl$/,
  /^goo\.gl$/,
  /^g\.co$/,
  /^(www\.|maps\.)?google\.[a-z.]+$/,
];

function isMapHost(url: URL) {
  return url.protocol === "https:" && MAP_HOSTS.some((re) => re.test(url.hostname));
}

// Follows a Google Maps link (including maps.app.goo.gl short links) and reads its coordinates.
// Best effort: returns null when the link only names a place and has no coordinates.
export async function resolveMapLocation(input: string | null | undefined): Promise<LatLng | null> {
  const direct = parseCoordinates(input);
  if (direct || !input) return direct;

  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (!isMapHost(url)) return null;

  try {
    for (let hop = 0; hop < 5; hop++) {
      const res = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(5000),
        headers: { "User-Agent": "Mozilla/5.0 (shop-locator)" },
      });
      const location = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && location) {
        url = new URL(location, url);
        const found = parseCoordinates(url.toString());
        if (found) return found;
        if (!isMapHost(url)) return null;
        continue;
      }
      if (!res.ok) return null;
      // place pages carry the pin in a static-map preview: ...center=18.78%2C98.98...
      const html = (await res.text()).slice(0, 500_000);
      const center = html.match(new RegExp(`center=${NUM}(?:%2C|,)${NUM}`));
      return center ? pair(center[1], center[2]) : null;
    }
  } catch (error) {
    console.warn("[geo] could not resolve map link:", (error as Error).message);
  }
  return null;
}

// Coordinates to store for a shop: explicit lat/lng win, otherwise read them from the map link.
// Returns an error message when the explicit values are out of range.
export async function shopCoordinates(body: {
  latitude?: unknown;
  longitude?: unknown;
  mapUrl?: unknown;
}): Promise<{ latitude?: string | null; longitude?: string | null; error?: string }> {
  const hasLat = body.latitude !== undefined && body.latitude !== null && body.latitude !== "";
  const hasLng = body.longitude !== undefined && body.longitude !== null && body.longitude !== "";

  if (hasLat || hasLng) {
    const lat = Number(body.latitude);
    const lng = Number(body.longitude);
    if (!hasLat || !hasLng || !isValidLatLng(lat, lng)) {
      return { error: "Latitude must be between -90 and 90 and longitude between -180 and 180" };
    }
    return { latitude: lat.toFixed(7), longitude: lng.toFixed(7) };
  }

  // explicit clear
  if (body.latitude === null && body.longitude === null && body.mapUrl === undefined) {
    return { latitude: null, longitude: null };
  }

  if (typeof body.mapUrl === "string" && body.mapUrl.trim()) {
    const found = await resolveMapLocation(body.mapUrl);
    if (found) return { latitude: found.lat.toFixed(7), longitude: found.lng.toFixed(7) };
  }
  return {};
}
