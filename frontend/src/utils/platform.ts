/**
 * Platform detection utility to distinguish Desktop/Mobile Website browsers
 * from packaged Android APK / Native Capacitor / Standalone mobile app shells.
 */

interface WindowWithCapacitor extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
  };
  cordova?: unknown;
  ReactNativeWebView?: unknown;
  __CAREFLOW_APK__?: boolean;
}

export function isNativeApkApp(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as WindowWithCapacitor;

  try {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('app') === 'apk' || searchParams.get('mode') === 'apk') {
      return true;
    }
    if (localStorage.getItem('careflow_app_mode') === 'apk') {
      return true;
    }
  } catch {
    // ignore storage/URL query failures in sandboxed frames
  }

  if (w.__CAREFLOW_APK__) return true;
  if (w.Capacitor?.isNativePlatform?.()) return true;
  if (w.cordova || w.ReactNativeWebView) return true;

  // Capacitor & Android WebView origins/protocols inside APK packages
  const proto = window.location?.protocol || '';
  if (proto === 'capacitor:' || proto === 'ionic:' || proto === 'app:') {
    return true;
  }

  // Android WebView user-agent marker inside WebView-wrapped APKs (does NOT match Chrome Mobile)
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/;\s*wv\)/i.test(ua) && /Android/i.test(ua)) {
    return true;
  }

  // Installed standalone mobile PWA launch
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (isStandalone && /Android|iPhone|iPad|iPod/i.test(ua)) {
    return true;
  }

  return false;
}
