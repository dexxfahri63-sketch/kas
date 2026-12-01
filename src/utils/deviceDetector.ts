import { AdminSecurityDeviceInfo } from '../types/kas';

export interface DeviceDetectorInput {
  userAgent: string;
  platform?: string;
  screen?: string;
  timezone?: string;
  uaModel?: string;
  uaPlatform?: string;
  uaPlatformVersion?: string;
  maxTouchPoints?: number;
}

function detectBrowser(ua: string): string {
  if (!ua) return 'Browser Tidak Diketahui';
  if (/WhatsApp/i.test(ua)) return 'WhatsApp In-App Browser';
  if (/Instagram/i.test(ua)) return 'Instagram In-App Browser';
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook In-App Browser';
  if (/BytedanceWebview|musical_ly|TikTok/i.test(ua)) return 'TikTok In-App Browser';
  if (/SamsungBrowser\/([\d.]+)/i.test(ua)) {
    const match = ua.match(/SamsungBrowser\/([\d.]+)/i);
    return `Samsung Internet ${match?.[1]?.split('.')[0] || ''}`.trim();
  }
  if (/EdgA?\/([\d.]+)/i.test(ua)) {
    const match = ua.match(/EdgA?\/([\d.]+)/i);
    return `Microsoft Edge ${match?.[1]?.split('.')[0] || ''}`.trim();
  }
  if (/OPR\/([\d.]+)/i.test(ua)) {
    const match = ua.match(/OPR\/([\d.]+)/i);
    return `Opera ${match?.[1]?.split('.')[0] || ''}`.trim();
  }
  if (/CriOS\/([\d.]+)/i.test(ua)) {
    const match = ua.match(/CriOS\/([\d.]+)/i);
    return `Chrome iOS ${match?.[1]?.split('.')[0] || ''}`.trim();
  }
  if (/FxiOS\/([\d.]+)/i.test(ua) || /Firefox\/([\d.]+)/i.test(ua)) {
    const match = ua.match(/(?:FxiOS|Firefox)\/([\d.]+)/i);
    return `Firefox ${match?.[1]?.split('.')[0] || ''}`.trim();
  }
  if (/Chrome\/([\d.]+)/i.test(ua) && !/Chromium/i.test(ua)) {
    const match = ua.match(/Chrome\/([\d.]+)/i);
    const isMobile = /Mobile|Android/i.test(ua);
    return `${isMobile ? 'Chrome Mobile' : 'Google Chrome'} ${match?.[1]?.split('.')[0] || ''}`.trim();
  }
  if (/Safari\/([\d.]+)/i.test(ua) && /AppleWebKit/i.test(ua)) {
    return /iPhone|iPad|Mobile/i.test(ua) ? 'Safari Mobile' : 'Safari Desktop';
  }
  return 'Browser Web';
}

function detectOs(ua: string, uaPlatform?: string, uaPlatformVersion?: string): string {
  const androidMatch = ua.match(/Android\s+([\d.]+)/i);
  if (androidMatch) {
    return `Android ${androidMatch[1]}`;
  }
  if (uaPlatform === 'Android') {
    return uaPlatformVersion ? `Android ${uaPlatformVersion}` : 'Android';
  }

  const iosMatch = ua.match(/(?:iPhone|CPU(?:\s+iPhone)?)\s+OS\s+([\d_]+)/i);
  if (iosMatch) {
    return `iOS ${iosMatch[1].replace(/_/g, '.')}`;
  }
  if (/iPad/i.test(ua)) {
    const ipadMatch = ua.match(/OS\s+([\d_]+)/i);
    return ipadMatch ? `iPadOS ${ipadMatch[1].replace(/_/g, '.')}` : 'iPadOS';
  }

  if (/Windows NT 10\.0/i.test(ua) || uaPlatform === 'Windows') {
    if (uaPlatformVersion) {
      const major = Number(uaPlatformVersion.split('.')[0]);
      if (Number.isFinite(major) && major >= 13) return 'Windows 11';
    }
    return 'Windows 10/11';
  }
  if (/Mac OS X/i.test(ua) || uaPlatform === 'macOS') {
    return 'macOS';
  }
  if (/Linux/i.test(ua) || uaPlatform === 'Linux') {
    return 'Linux';
  }
  return uaPlatform || 'OS Tidak Diketahui';
}

function inferBrandFromModelCode(rawModel: string): string {
  const model = rawModel.trim();
  if (!model) return '';
  const upper = model.toUpperCase();

  if (upper.startsWith('SM-') || upper.includes('SAMSUNG') || upper.startsWith('GT-')) {
    return upper.includes('SAMSUNG') ? model : `Samsung Galaxy (${model})`;
  }
  if (upper.startsWith('CPH') || upper.includes('OPPO')) {
    return upper.includes('OPPO') ? model : `OPPO (${model})`;
  }
  if (upper.startsWith('RMX') || upper.includes('REALME')) {
    return upper.includes('REALME') ? model : `realme (${model})`;
  }
  if (upper.startsWith('PIXEL')) {
    return `Google ${model}`;
  }
  if (
    upper.includes('REDMI') ||
    upper.includes('POCO') ||
    upper.includes('XIAOMI') ||
    /^2\d{3,}[A-Z0-9]{4,}/.test(upper)
  ) {
    return upper.includes('REDMI') || upper.includes('POCO') || upper.includes('XIAOMI')
      ? model
      : `Xiaomi / Redmi (${model})`;
  }
  if (upper.includes('VIVO') || /^V2\d{3}/.test(upper)) {
    return upper.includes('VIVO') ? model : `vivo (${model})`;
  }
  if (upper.includes('INFINIX') || upper.startsWith('X6')) {
    return upper.includes('INFINIX') ? model : `Infinix (${model})`;
  }
  if (upper.includes('TECNO')) return model;
  if (upper.includes('ASUS') || upper.startsWith('ASUS_') || upper.includes('ROG')) return model;

  return model;
}

function detectDeviceModelFromUa(ua: string, uaModel?: string, maxTouchPoints = 0): {
  deviceLabel: string;
  isMobile: boolean;
} {
  const cleanModel = (uaModel || '').trim();
  if (cleanModel && cleanModel.toUpperCase() !== 'K') {
    const labeled = inferBrandFromModelCode(cleanModel);
    return {
      deviceLabel: labeled,
      isMobile: /Android|iPhone|iPad|Mobile/i.test(ua) || maxTouchPoints > 0,
    };
  }

  if (/iPhone/i.test(ua)) {
    return { deviceLabel: 'Apple iPhone', isMobile: true };
  }
  if (/iPad/i.test(ua)) {
    return { deviceLabel: 'Apple iPad', isMobile: true };
  }

  // Extract token inside Android parentheses: "Android 13; SM-A546E Build/..." or "Android 10; K)"
  const androidParenMatch = ua.match(/Android[^;]*;\s*([^;)]+?)(?:\s+Build\/|;|\))/i);
  if (androidParenMatch?.[1]) {
    const candidate = androidParenMatch[1].trim();
    if (candidate && candidate.toUpperCase() !== 'K' && !/^wv$/i.test(candidate)) {
      return {
        deviceLabel: inferBrandFromModelCode(candidate),
        isMobile: true,
      };
    }
  }

  if (/Android/i.test(ua)) {
    return {
      deviceLabel: /Mobile/i.test(ua) ? 'HP Android' : 'Tablet Android',
      isMobile: true,
    };
  }

  if (/Macintosh|Mac OS X/i.test(ua)) {
    if (maxTouchPoints > 1) {
      return { deviceLabel: 'Apple iPad (Desktop Mode)', isMobile: true };
    }
    return { deviceLabel: 'MacBook / iMac', isMobile: false };
  }

  if (/Windows/i.test(ua)) {
    return { deviceLabel: 'Laptop / PC Windows', isMobile: false };
  }

  if (/Linux/i.test(ua)) {
    return { deviceLabel: 'Komputer Linux', isMobile: false };
  }

  return {
    deviceLabel: maxTouchPoints > 0 ? 'Perangkat Seluler' : 'Perangkat Web',
    isMobile: maxTouchPoints > 0,
  };
}

export function parseUserAgentDetails(input: DeviceDetectorInput): AdminSecurityDeviceInfo {
  const ua = (input.userAgent || '').trim();
  const { deviceLabel, isMobile } = detectDeviceModelFromUa(
    ua,
    input.uaModel,
    input.maxTouchPoints ?? 0
  );
  const os = detectOs(ua, input.uaPlatform, input.uaPlatformVersion);
  const browser = detectBrowser(ua);

  return {
    deviceLabel,
    os,
    browser,
    screen: input.screen || '-',
    timezone: input.timezone || '-',
    platform: input.uaPlatform || input.platform || '-',
    isMobile,
    userAgent: ua.slice(0, 320),
  };
}

interface NavigatorWithUAData extends Navigator {
  userAgentData?: {
    platform?: string;
    mobile?: boolean;
    getHighEntropyValues?: (hints: string[]) => Promise<{
      model?: string;
      platform?: string;
      platformVersion?: string;
    }>;
  };
}

export async function collectClientDeviceInfo(): Promise<AdminSecurityDeviceInfo> {
  if (typeof navigator === 'undefined') {
    return parseUserAgentDetails({ userAgent: '' });
  }

  const nav = navigator as NavigatorWithUAData;
  const ua = nav.userAgent || '';
  const platform = nav.platform || '';
  const maxTouchPoints = nav.maxTouchPoints || 0;
  const screenStr =
    typeof window !== 'undefined' && window.screen
      ? `${window.screen.width}x${window.screen.height}`
      : '-';

  let timezone = '-';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '-';
  } catch {
    timezone = '-';
  }

  let uaModel = '';
  let uaPlatform = nav.userAgentData?.platform || '';
  let uaPlatformVersion = '';

  if (nav.userAgentData?.getHighEntropyValues) {
    try {
      const hints = await Promise.race([
        nav.userAgentData.getHighEntropyValues(['model', 'platform', 'platformVersion']),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 600)),
      ]);
      if (hints) {
        uaModel = hints.model || '';
        uaPlatform = hints.platform || uaPlatform;
        uaPlatformVersion = hints.platformVersion || '';
      }
    } catch {
      // Ignore if client hints are unavailable
    }
  }

  return parseUserAgentDetails({
    userAgent: ua,
    platform,
    screen: screenStr,
    timezone,
    uaModel,
    uaPlatform,
    uaPlatformVersion,
    maxTouchPoints,
  });
}
