import { describe, expect, it } from 'vitest';

import {
  buildAndroidIntentUrl,
  buildAppSchemeUrl,
  getMobileStore,
  isOpenInAppPath,
  resolveOpenInAppTarget,
  STORE_URLS,
} from './store-redirect';

describe('getMobileStore', () => {
  it('iPhone과 iPad를 ios로 판별한다', () => {
    expect(getMobileStore('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('ios');
    expect(getMobileStore('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)')).toBe('ios');
  });

  it('터치 포인트가 있는 iPadOS 데스크톱 모드를 ios로 판별한다', () => {
    const ua = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';
    expect(getMobileStore(ua, 5)).toBe('ios');
    expect(getMobileStore(ua, 0)).toBeNull();
  });

  it('Android를 android로 판별한다', () => {
    expect(getMobileStore('Mozilla/5.0 (Linux; Android 14) Chrome/120.0.0.0 Mobile')).toBe(
      'android',
    );
  });

  it('데스크톱 브라우저는 null을 반환한다', () => {
    expect(getMobileStore('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBeNull();
  });
});

describe('open in app helpers', () => {
  it('기기 등록 경로만 앱 열기 대상으로 판단한다', () => {
    expect(isOpenInAppPath('/machine-register/abc-123')).toBe(true);
    expect(isOpenInAppPath('/machine-register/abc-123/')).toBe(true);
    expect(isOpenInAppPath('/machine-register')).toBe(false);
    expect(isOpenInAppPath('/')).toBe(false);
  });

  it('로그인 화면으로 보내진 경우 복귀 경로를 앱 열기 대상으로 삼는다', () => {
    const redirect = encodeURIComponent('/machine-register/abc?a=1');

    expect(resolveOpenInAppTarget('/auth', `?redirect=${redirect}`)).toEqual({
      pathname: '/machine-register/abc',
      search: '?a=1',
    });
    expect(resolveOpenInAppTarget('/auth', '?redirect=%2F')).toBeNull();
    expect(resolveOpenInAppTarget('/auth', '?redirect=//evil.test/machine-register/a')).toBeNull();
    // 파싱할 수 없는 값은 건너뛰고 다음 후보를 확인한다
    expect(resolveOpenInAppTarget('/auth', `?redirect=${encodeURIComponent('/\\[')}`)).toBeNull();
    expect(
      resolveOpenInAppTarget(
        '/auth',
        `?redirect=${encodeURIComponent('/\\[')}&redirectUr=${redirect}`,
      ),
    ).toEqual({ pathname: '/machine-register/abc', search: '?a=1' });
    expect(resolveOpenInAppTarget('/machine-register/abc', '')).toEqual({
      pathname: '/machine-register/abc',
      search: '',
    });
  });

  it('커스텀 스킴 URL을 만든다', () => {
    expect(buildAppSchemeUrl('/machine-register/abc', '?a=1')).toBe(
      'me.gistory.bbosong://machine-register/abc?a=1',
    );
  });

  it('Android intent URL에 스토어 폴백을 포함한다', () => {
    const url = buildAndroidIntentUrl('example.test', '/machine-register/abc');

    expect(url).toMatch(/^intent:\/\/example\.test\/machine-register\/abc#Intent;scheme=https;/);
    expect(url).toContain('package=me.gistory.bbosong');
    expect(url).toContain(`S.browser_fallback_url=${encodeURIComponent(STORE_URLS.android)}`);
  });
});
