-- 홈페이지 직접 예약 전용 DB (Railway Postgres)
-- 배포 때마다 scripts/migrate.mjs 가 실행한다. 몇 번 실행해도 안전해야 한다.

CREATE TABLE IF NOT EXISTS web_reservations (
  id            BIGSERIAL PRIMARY KEY,
  code          TEXT NOT NULL UNIQUE,                 -- 예약번호 IW261113-1234
  mode          TEXT NOT NULL CHECK (mode IN ('stay', 'daesil')),
  room_key      TEXT NOT NULL,                        -- rooms.json 키 (std, gdlx …)
  room_name     TEXT NOT NULL,
  check_in      DATE NOT NULL,
  check_out     DATE NOT NULL,                        -- 대실은 check_in + 1일
  daesil_time   TEXT,                                 -- 대실 입실 시각 '14:00'
  daesil_hours  INT,
  guest_name    TEXT NOT NULL,
  phone         TEXT NOT NULL,                        -- 숫자만 01012345678
  visit         TEXT NOT NULL CHECK (visit IN ('walk', 'car')),
  car_no        TEXT NOT NULL DEFAULT '',
  request       TEXT NOT NULL DEFAULT '',
  pay_method    TEXT NOT NULL CHECK (pay_method IN ('onsite', 'transfer')),
  amount        INT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending', 'confirmed', 'cancelled', 'no_show')),
  admin_memo    TEXT NOT NULL DEFAULT '',
  ip            TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS web_reservations_check_in_idx ON web_reservations (check_in);
CREATE INDEX IF NOT EXISTS web_reservations_status_idx ON web_reservations (status);
CREATE INDEX IF NOT EXISTS web_reservations_phone_idx ON web_reservations (phone);

-- 배정량: 날짜·타입·판매방식별 홈페이지 판매 객실 수.
-- 행이 없으면 reserveConfig.ts 의 기본 배정량을 쓴다. 0 = 그날 마감.
CREATE TABLE IF NOT EXISTS web_allotments (
  stay_date   DATE NOT NULL,
  room_key    TEXT NOT NULL,
  mode        TEXT NOT NULL CHECK (mode IN ('stay', 'daesil')),
  qty         INT NOT NULL CHECK (qty >= 0),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (stay_date, room_key, mode)
);

-- 문자 발송 기록 (문제 추적용)
CREATE TABLE IF NOT EXISTS sms_log (
  id          BIGSERIAL PRIMARY KEY,
  kind        TEXT NOT NULL,                          -- request_guest / request_hotel / confirmed / cancelled
  to_phone    TEXT NOT NULL,
  text        TEXT NOT NULL,
  ok          BOOLEAN NOT NULL,
  result      TEXT NOT NULL DEFAULT '',
  reservation_id BIGINT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2026-10-30: 대실 퇴실 시각 (입실 시각 + 이용 시간, 퇴실 마감 넘지 않음)
ALTER TABLE web_reservations ADD COLUMN IF NOT EXISTS daesil_end TEXT;

-- 2026-10-30: 온라인 결제(토스페이먼츠). 결제창을 연 동안은 'awaiting_payment' 로 객실을 잡아 둔다.
ALTER TABLE web_reservations DROP CONSTRAINT IF EXISTS web_reservations_pay_method_check;
ALTER TABLE web_reservations ADD CONSTRAINT web_reservations_pay_method_check
  CHECK (pay_method IN ('onsite', 'transfer', 'card'));
ALTER TABLE web_reservations DROP CONSTRAINT IF EXISTS web_reservations_status_check;
ALTER TABLE web_reservations ADD CONSTRAINT web_reservations_status_check
  CHECK (status IN ('awaiting_payment', 'pending', 'confirmed', 'cancelled', 'no_show'));
ALTER TABLE web_reservations ADD COLUMN IF NOT EXISTS payment_key TEXT;          -- 토스 paymentKey
ALTER TABLE web_reservations ADD COLUMN IF NOT EXISTS payment_method TEXT;       -- 카드 / 간편결제 / 계좌이체 …
ALTER TABLE web_reservations ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;
ALTER TABLE web_reservations ADD COLUMN IF NOT EXISTS refunded_at TIMESTAMPTZ;
-- 토스에 넘기는 주문번호. 예약번호(추측 가능)와 별개로 무작위 꼬리를 붙여 남이 결제를 건드리지 못하게 한다.
ALTER TABLE web_reservations ADD COLUMN IF NOT EXISTS toss_order_id TEXT UNIQUE;

-- 2026-12-03: 판매 캘린더 (야놀자 파트너센터식). 날짜·타입별로 바꾼 값만 저장하고, 비어 있으면 기본값을 쓴다.
ALTER TABLE web_allotments ALTER COLUMN qty DROP NOT NULL;                       -- NULL = 기본 배정량
ALTER TABLE web_allotments ADD COLUMN IF NOT EXISTS closed    BOOLEAN NOT NULL DEFAULT false; -- 마감 (재고와 별개)
ALTER TABLE web_allotments ADD COLUMN IF NOT EXISTS price     INT;              -- NULL = 기본 요금 (1,000원 이상은 API에서 검사)
ALTER TABLE web_allotments ADD COLUMN IF NOT EXISTS time_in   TEXT;             -- 숙박 입실 / 대실 입실 가능 시작 'HH:MM'
ALTER TABLE web_allotments ADD COLUMN IF NOT EXISTS time_out  TEXT;             -- 숙박 퇴실 / 대실 퇴실 마감 'HH:MM'
ALTER TABLE web_allotments ADD COLUMN IF NOT EXISTS max_hours INT;              -- 대실 최대 이용 시간

-- 판매 캘린더 변경 이력
CREATE TABLE IF NOT EXISTS web_allotment_log (
  id          BIGSERIAL PRIMARY KEY,
  mode        TEXT NOT NULL,
  dates       TEXT[] NOT NULL,
  room_keys   TEXT[] NOT NULL,
  changes     JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2026-12-03: 예약내역 검색 (야놀자 "예약내역 통합검색"식) — 입실 처리, 예약 당시 숙박 입실·퇴실 시각
ALTER TABLE web_reservations ADD COLUMN IF NOT EXISTS stay_in       TEXT;                    -- 숙박 입실 시각 'HH:MM' (예약 당시)
ALTER TABLE web_reservations ADD COLUMN IF NOT EXISTS stay_out      TEXT;                    -- 숙박 퇴실 시각
ALTER TABLE web_reservations ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ;             -- 입실 완료 처리 시각
ALTER TABLE web_reservations ADD COLUMN IF NOT EXISTS room_no       TEXT NOT NULL DEFAULT '';-- 입실 호수
ALTER TABLE web_reservations ADD COLUMN IF NOT EXISTS guest_count   INT;                     -- 실제 입실 인원
CREATE INDEX IF NOT EXISTS web_reservations_created_idx ON web_reservations (created_at);
