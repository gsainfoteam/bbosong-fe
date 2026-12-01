/** 앱스토어 앱 ID (App Store Connect의 숫자 Apple ID) */
const APP_STORE_ID = '6835932246';

/** Google Play 패키지명 (android/app/build.gradle의 applicationId와 동일 값 유지) */
const PLAY_PACKAGE_ID = 'me.gistory.bbosong';

/** 스토어 안내를 다시 보지 않기 위한 기록 키 */
export const STORE_PROMPT_DISMISSED_KEY = 'store-prompt-dismissed';

export type MobileStore = 'ios' | 'android';

export const STORE_URLS: Record<MobileStore, string> = {
  ios: `https://apps.apple.com/app/id${APP_STORE_ID}`,
  android: `https://play.google.com/store/apps/details?id=${PLAY_PACKAGE_ID}`,
};

/**
 * User-Agent와 터치 포인트 수로 모바일 스토어 종류를 판별한다.
 * iPadOS 13+ 데스크톱 모드는 UA가 Macintosh로 오므로 터치 포인트로 iPad를 구분한다.
 * 모바일이 아니면 null을 반환한다.
 */
export function getMobileStore(userAgent: string, maxTouchPoints = 0): MobileStore | null {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';

  return null;
}

/** 안내 다이얼로그를 보여줘야 하는지 여부. 저장소를 읽을 수 없으면 보여준다 */
export function shouldShowStorePrompt(): boolean {
  try {
    return window.localStorage.getItem(STORE_PROMPT_DISMISSED_KEY) === null;
  } catch {
    return true;
  }
}

/** 다시 보지 않기를 기록한다. 저장에 실패해도 무시한다 */
export function dismissStorePrompt(): void {
  try {
    window.localStorage.setItem(STORE_PROMPT_DISMISSED_KEY, '1');
  } catch {
    // 저장할 수 없으면 다음 방문에 다시 보일 뿐이므로 무시한다
  }
}

/** 웹에서 앱으로 넘겨 열 수 있는 경로인지 여부 (QR 단축 링크가 도착하는 기기 등록 화면) */
export function isOpenInAppPath(pathname: string): boolean {
  return /^\/machine-register\/[^/]+\/?$/.test(pathname);
}

/**
 * 현재 위치에서 앱으로 넘겨 열 대상을 찾는다.
 * 기기 등록 경로로 직접 들어온 경우뿐 아니라, 비로그인 상태에서 로그인 화면으로 보내진
 * `/auth?redirect=/machine-register/<uuid>` 형태에서도 복귀 경로를 대상으로 삼는다.
 */
export function resolveOpenInAppTarget(
  pathname: string,
  search = '',
): { pathname: string; search: string } | null {
  if (isOpenInAppPath(pathname)) return { pathname, search };
  if (!/^\/auth\/?$/.test(pathname)) return null;

  const params = new URLSearchParams(search);
  for (const key of ['redirect', 'redirectUr']) {
    const target = params.get(key);
    if (!target?.startsWith('/') || target.startsWith('//')) continue;

    // 파싱할 수 없는 값은 이 후보만 건너뛴다
    try {
      const url = new URL(target, 'https://placeholder.invalid');
      if (isOpenInAppPath(url.pathname)) return { pathname: url.pathname, search: url.search };
    } catch {
      continue;
    }
  }

  return null;
}

/** 커스텀 URL 스킴 링크. 앱은 `me.gistory.bbosong://<첫 경로 조각>/<나머지>`를 `/<첫 경로 조각>/<나머지>`로 해석한다 */
export function buildAppSchemeUrl(pathname: string, search = ''): string {
  return `me.gistory.bbosong:/${pathname}${search}`;
}

/**
 * Android Chrome의 intent 링크. 앱이 있으면 앱 링크 호스트로 앱을 열고, 없으면 Play 스토어로 보낸다.
 * (AndroidManifest.xml의 https 인텐트 필터 호스트와 동일해야 한다)
 */
export function buildAndroidIntentUrl(host: string, pathname: string, search = ''): string {
  const fallback = encodeURIComponent(STORE_URLS.android);

  return `intent://${host}${pathname}${search}#Intent;scheme=https;package=${PLAY_PACKAGE_ID};S.browser_fallback_url=${fallback};end`;
}
