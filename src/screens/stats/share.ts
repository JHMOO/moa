import * as Sharing from 'expo-sharing';
import { captureRef } from 'react-native-view-shot';

type CaptureTarget = Parameters<typeof captureRef>[0];

/** 뷰를 PNG 로 찍는다 (스크롤 뷰는 contentContainer 전체를 찍을 수 있다) */
export function captureView(
  target: CaptureTarget,
  { scrollContent = false }: { scrollContent?: boolean } = {},
): Promise<string> {
  return captureRef(target, {
    format: 'png',
    quality: 1,
    result: 'tmpfile',
    snapshotContentContainer: scrollContent,
  });
}

/** 찍어 둔 이미지를 공유 시트로 연다 (iOS 공유 시트의 '이미지 저장'으로 사진에 저장할 수도 있다) */
export async function shareImage(uri: string, title = '달성 카드 공유'): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) return;
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: title });
}

/** 모달이 닫히는 애니메이션이 끝난 뒤 공유 시트를 띄운다 (모달 위에 겹쳐 띄우면 iOS가 막는다) */
export function afterModalClose(ms = 360): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
