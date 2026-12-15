// ═══════════════════════════════════════════════════════════════
// 토스페이먼츠 서버 API (결제 승인·취소)
// https://docs.tosspayments.com/guides/v2/payment-widget/integration
//
// • 시크릿 키(TOSS_SECRET_KEY)는 서버에서만 쓴다. 결제위젯 키는 test_gsk_/live_gsk_.
// • 인증: Basic base64("{시크릿 키}:") — 끝의 콜론을 빠뜨리면 안 된다.
// • 테스트 모드(NEXT_PUBLIC_TOSS_USE_TEST=true): 라이브 키는 그대로 두고 TOSS_TEST_SECRET_KEY 를 쓴다.
//   계약 전 PG 심사용 결제경로 캡처에 쓴다. 이 모드의 결제는 예약을 만들지 않고 바로 취소한다.
// ═══════════════════════════════════════════════════════════════

const API = 'https://api.tosspayments.com/v1/payments';

export const tossTestMode = () => process.env.NEXT_PUBLIC_TOSS_USE_TEST === 'true';
const secretKey = () => (tossTestMode() ? process.env.TOSS_TEST_SECRET_KEY : process.env.TOSS_SECRET_KEY);

export const tossEnabled = () => !!secretKey();

function authHeader() {
  const key = secretKey();
  if (!key) throw new Error('토스 시크릿 키가 설정되지 않았습니다');
  return `Basic ${Buffer.from(`${key}:`).toString('base64')}`;
}

export interface TossResult {
  ok: boolean;
  status: number;
  data: { method?: string; status?: string; code?: string; message?: string; [k: string]: unknown };
}

async function call(path: string, body: unknown, idempotencyKey?: string): Promise<TossResult> {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

/** 결제 승인. amount 는 반드시 서버에 저장된 예약 금액을 넣는다. */
export const confirmPayment = (paymentKey: string, orderId: string, amount: number) =>
  call('/confirm', { paymentKey, orderId, amount });

/**
 * 결제 전액 취소(환불).
 * 멱등키는 시도마다 새로 만든다: 토스는 같은 키의 응답(실패 포함)을 15일간 그대로 돌려주기 때문에,
 * 고정 키를 쓰면 한 번 실패(예: EXCEED_CANCEL_LIMIT)한 뒤 원인이 풀려도 계속 같은 실패가 온다.
 * 전액 취소는 두 번 해도 두 번째가 ALREADY_CANCELED_PAYMENT 로 끝나 이중 환불이 되지 않는다.
 */
export const cancelPayment = (paymentKey: string, cancelReason: string) =>
  call(`/${encodeURIComponent(paymentKey)}/cancel`, { cancelReason }, `cancel-${paymentKey}-${Date.now()}`);
