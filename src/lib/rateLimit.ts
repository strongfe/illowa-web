// 같은 IP 의 요청 횟수 제한 (서버 1대 기준 메모리 카운터). 예약번호·전화번호 대입 시도를 막는다.
const buckets = new Map<string, number[]>();

export function rateLimited(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const recent = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  buckets.set(key, recent);
  if (buckets.size > 5000) for (const [k, v] of buckets) if (v.every((t) => now - t >= windowMs)) buckets.delete(k);
  return recent.length > limit;
}

export const clientIp = (h: Headers) => h.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
