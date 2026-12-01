import { AdminSecurityLocationInfo } from '../types/kas';

export function buildGoogleMapsUrl(latitude: number, longitude: number): string {
  const lat = Number(latitude.toFixed(6));
  const lng = Number(longitude.toFixed(6));
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

export function formatCoordinatesLabel(latitude: number, longitude: number): string {
  return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
}

export function formatLocationSummary(location?: AdminSecurityLocationInfo | null): string {
  if (!location) return 'Lokasi tidak tersedia';
  if (location.status === 'gps_captured' && typeof location.latitude === 'number' && typeof location.longitude === 'number') {
    if (location.addressLabel && location.addressLabel.trim().length > 0) {
      return location.addressLabel;
    }
    return `GPS: ${formatCoordinatesLabel(location.latitude, location.longitude)}`;
  }
  if (location.status === 'permission_denied') {
    return `Izin GPS ditolak (${location.timezone || '-'})`;
  }
  return `GPS tidak aktif (${location.timezone || '-'})`;
}

async function reverseGeocodeNominatim(
  latitude: number,
  longitude: number
): Promise<string | undefined> {
  if (typeof fetch === 'undefined') return undefined;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2800);
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      latitude.toFixed(6)
    )}&lon=${encodeURIComponent(longitude.toFixed(6))}&zoom=14&accept-language=id`;

    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return undefined;

    const json = (await res.json()) as {
      address?: {
        suburb?: string;
        village?: string;
        city_district?: string;
        city?: string;
        town?: string;
        county?: string;
        state?: string;
      };
      display_name?: string;
    };

    const addr = json.address;
    if (addr) {
      const parts = [
        addr.suburb || addr.village || addr.city_district,
        addr.city || addr.town || addr.county,
        addr.state,
      ].filter((v): v is string => Boolean(v && v.trim().length > 0));
      if (parts.length > 0) {
        return parts.slice(0, 3).join(', ');
      }
    }

    if (json.display_name) {
      return json.display_name.split(',').slice(0, 3).join(',').trim();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export async function collectClientLocationInfo(): Promise<AdminSecurityLocationInfo> {
  let timezone = '-';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '-';
  } catch {
    timezone = '-';
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return { status: 'unavailable', timezone };
  }

  return new Promise<AdminSecurityLocationInfo>((resolve) => {
    let settled = false;
    const guardTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({ status: 'unavailable', timezone });
      }
    }, 6500);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (settled) return;
        settled = true;
        clearTimeout(guardTimer);

        const latitude = Number(pos.coords.latitude.toFixed(6));
        const longitude = Number(pos.coords.longitude.toFixed(6));
        const accuracyMeters = Number.isFinite(pos.coords.accuracy)
          ? Math.round(pos.coords.accuracy)
          : undefined;
        const mapsUrl = buildGoogleMapsUrl(latitude, longitude);
        const addressLabel = await reverseGeocodeNominatim(latitude, longitude);

        resolve({
          status: 'gps_captured',
          latitude,
          longitude,
          ...(typeof accuracyMeters === 'number' ? { accuracyMeters } : {}),
          ...(addressLabel ? { addressLabel } : {}),
          timezone,
          mapsUrl,
        });
      },
      (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(guardTimer);
        resolve({
          status: err.code === 1 ? 'permission_denied' : 'unavailable',
          timezone,
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 6000,
        maximumAge: 15000,
      }
    );
  });
}
