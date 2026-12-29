// [LOCATION] Map helpers shared by the shop finder, the admin shop map and the location picker.
// Shop coordinates always come from the API (DB table `locations`); nothing here is mock data.
// Search the code for "[LOCATION]" to find every file that reads or writes shop locations.

export type LatLng = { lat: number; lng: number };

// Chiang Mai old city — the default map view
export const CHIANG_MAI: LatLng = { lat: 18.7883, lng: 98.9853 };

// Free OpenStreetMap tiles by default (no key). Set NEXT_PUBLIC_MAP_TILE_URL to switch provider,
// e.g. MapTiler / Stadia / Thunderforest with their API key in the URL.
export const MAP_TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
export const MAP_TILE_ATTRIBUTION =
  process.env.NEXT_PUBLIC_MAP_TILE_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export function isValidLatLng(lat: number, lng: number) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
}

// API decimals come back as strings ("18.7883000"); null when missing or invalid
export function toLatLng(lat: unknown, lng: unknown): LatLng | null {
  if (lat === null || lat === undefined || lat === "" || lng === null || lng === undefined || lng === "") return null;
  const point = { lat: Number(lat), lng: Number(lng) };
  return isValidLatLng(point.lat, point.lng) ? point : null;
}

const NUM = String.raw`(-?\d{1,3}(?:\.\d+)?)`;

// Coordinates from "18.78, 98.98", 18°47'17.9"N 98°59'07.1"E, or a full Google Maps URL.
// Short links (maps.app.goo.gl) need the backend: shopsApi.resolveMapLink.
export function parseCoordinates(input: string): LatLng | null {
  let text = input.trim();
  try {
    text = decodeURIComponent(text);
  } catch {
    // keep the raw text
  }
  const plain = text.match(new RegExp(`^${NUM}\\s*[, ]\\s*${NUM}$`));
  if (plain) return toLatLng(plain[1], plain[2]);

  const dms = text.match(/(\d{1,3})°\s*(\d{1,2})['′]\s*([\d.]+)["″]?\s*([NS])[\s,]+(\d{1,3})°\s*(\d{1,2})['′]\s*([\d.]+)["″]?\s*([EW])/i);
  if (dms) {
    const dec = (d: string, m: string, s: string, h: string) => (Number(d) + Number(m) / 60 + Number(s) / 3600) * (/[SW]/i.test(h) ? -1 : 1);
    return toLatLng(dec(dms[1], dms[2], dms[3], dms[4]), dec(dms[5], dms[6], dms[7], dms[8]));
  }

  // !3d!4d is the place pin; @lat,lng is only the viewport centre
  const pins = [...text.matchAll(new RegExp(`!3d${NUM}!4d${NUM}`, "g"))];
  const pin = pins[pins.length - 1];
  if (pin) return toLatLng(pin[1], pin[2]);

  const param = text.match(new RegExp(`[?&](?:q|query|ll|sll|center|destination|daddr|loc)=(?:loc:)?${NUM}\\s*,\\s*${NUM}`));
  if (param) return toLatLng(param[1], param[2]);

  const at = text.match(new RegExp(`@${NUM},${NUM}`));
  if (at) return toLatLng(at[1], at[2]);
  return null;
}

// great-circle distance in km
export function distanceKm(a: LatLng, b: LatLng) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

export function formatDistance(km: number, lang: string) {
  if (km < 1) return lang === "th" ? `${Math.round(km * 1000)} ม.` : `${Math.round(km * 1000)} m`;
  return lang === "th" ? `${km.toFixed(1)} กม.` : `${km.toFixed(1)} km`;
}

// opens Google Maps at the shop pin (works on desktop and in the mobile app)
export function googleMapsPlaceUrl(p: LatLng) {
  return `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
}

export function googleMapsDirectionsUrl(p: LatLng) {
  return `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
}

export type ResolvedAddress = {
  address?: string;
  subDistrict?: string;
  district?: string;
  province?: string;
  postalCode?: string;
  area?: string;
};

// Reverse geocodes coordinates to Thai address components using OpenStreetMap Nominatim
export async function reverseGeocode(lat: number, lng: number): Promise<ResolvedAddress | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=th`,
      {
        headers: {
          "Accept-Language": "th,en",
        },
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const addr = data.address || {};

    const clean = (s: string | undefined, prefixRegex: RegExp) =>
      s ? s.replace(prefixRegex, "").trim() : "";

    const rawSub = addr.city_district || addr.suburb || addr.quarter || "";
    const subDistrict = clean(rawSub, /^(ตำบล|แขวง)/);

    const rawDistrict = addr.county || addr.city || addr.district || "";
    const district = clean(rawDistrict, /^(อำเภอ|เขต)/);

    const rawProvince = addr.province || addr.state || "เชียงใหม่";
    const province = clean(rawProvince, /^จังหวัด/) || "เชียงใหม่";

    const postalCode = addr.postcode || "";

    const streetParts = [addr.house_number, addr.road].filter(Boolean);
    const address = streetParts.length > 0 ? streetParts.join(" ") : addr.road || "";

    const rawArea = addr.neighbourhood || addr.suburb || rawSub || "";
    const area = clean(rawArea, /^(ตำบล|แขวง)/);

    return {
      address,
      subDistrict,
      district,
      province,
      postalCode,
      area,
    };
  } catch (err) {
    console.warn("Reverse geocode failed:", err);
    return null;
  }
}

