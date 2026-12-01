import { useEffect, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { APP_LINK_HOST, isNativeApp } from '@/common/lib/platform';
import {
  buildAndroidIntentUrl,
  buildAppSchemeUrl,
  dismissStorePrompt,
  getMobileStore,
  resolveOpenInAppTarget,
  type MobileStore,
  shouldShowStorePrompt,
  STORE_URLS,
} from '@/common/lib/store-redirect';

import { Modal } from '../modal';
import { Button } from '../ui';

/** 앱 열기를 시도한 뒤 페이지가 그대로 보이면 앱이 열리지 않은 것으로 보고 설치 안내를 띄우기까지 기다리는 시간 */
const OPEN_APP_FALLBACK_MS = 1500;

type OpenInApp = { pathname: string; search: string };

/** 앱을 연다. iOS는 커스텀 스킴, Android는 intent 링크를 쓴다 */
function openApp(store: MobileStore, { pathname, search }: OpenInApp) {
  window.location.href =
    store === 'ios'
      ? buildAppSchemeUrl(pathname, search)
      : buildAndroidIntentUrl(APP_LINK_HOST, pathname, search);
}

/**
 * 모바일 브라우저에서 접속하면 앱 스토어 설치를 안내한다.
 * QR 단축 링크(기기 등록 화면)로 들어온 경우에는 로그인 여부와 무관하게 앱을 먼저 열어 보고,
 * 앱이 열리지 않아 페이지가 그대로 보이면 스토어 설치 안내를 띄운다.
 * 네이티브 앱 안에서는 보여주지 않으며, 일반 설치 안내는 닫으면 다시 보지 않는다.
 */
export function StoreDownloadModal() {
  const { t } = useTranslation('common');
  // 마운트 시 한 번만 판별한다. 로그인 리다이렉트로 URL이 바뀌어도 처음 들어온 경로로 연다.
  const [state] = useState(() => {
    if (isNativeApp()) return { store: null, openInApp: null };

    const mobileStore = getMobileStore(navigator.userAgent, navigator.maxTouchPoints);
    const { pathname, search } = window.location;
    const openInApp = mobileStore ? resolveOpenInAppTarget(pathname, search) : null;
    if (openInApp) return { store: null, openInApp };

    return { store: shouldShowStorePrompt() ? mobileStore : null, openInApp: null };
  });
  const [store, setStore] = useState<MobileStore | null>(state.store);
  const { openInApp } = state;

  // 앱 열기를 먼저 시도하고, 열리지 않으면(페이지가 계속 보이면) 설치 안내를 띄운다
  useEffect(() => {
    if (!openInApp) return;

    const mobileStore = getMobileStore(navigator.userAgent, navigator.maxTouchPoints);
    if (!mobileStore) return;

    openApp(mobileStore, openInApp);
    const timer = window.setTimeout(() => {
      if (document.visibilityState === 'visible') setStore(mobileStore);
    }, OPEN_APP_FALLBACK_MS);
    // 앱이 열려 페이지가 숨겨졌다면 곧바로 돌아와도 설치 안내를 띄우지 않는다
    const cancelOnHidden = () => {
      if (document.visibilityState === 'hidden') window.clearTimeout(timer);
    };
    document.addEventListener('visibilitychange', cancelOnHidden);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', cancelOnHidden);
    };
  }, [openInApp]);

  if (!store) return null;

  const close = () => {
    // 앱 열기 실패 후의 안내는 일회성이므로 일반 설치 안내의 다시 보지 않기 기록에 영향을 주지 않는다
    if (!openInApp) dismissStorePrompt();
    setStore(null);
  };

  const install = () => {
    window.open(STORE_URLS[store], '_blank', 'noopener');
    close();
  };

  return (
    <Modal
      title={t('storeDownload.title')}
      description={t('storeDownload.description')}
      confirmText={t('storeDownload.install')}
      cancelText={t('storeDownload.later')}
      onConfirm={install}
      onClose={close}
    >
      {/* 자동 실행이 차단됐을 수 있으므로 사용자 탭으로 앱 열기를 다시 시도할 수 있게 한다 */}
      {openInApp && (
        <Button type="button" variant="secondary" wide onClick={() => openApp(store, openInApp)}>
          {t('storeDownload.open')}
        </Button>
      )}
    </Modal>
  );
}
