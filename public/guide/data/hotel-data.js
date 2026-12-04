// data/hotel-data.js — 일로와호텔 길찾기 팝업 지도(섹션 1)의 글자와 연락처.
// 여기 글자만 바꾸면 종이 깃발·간판·상단 제목에 반영됩니다. 건물 위치와 모양은 scene.js 에 있습니다.
// 출처: 09_illowa-web/src/data/contact.json (2026-12-04 확인).
// 경로: 카카오맵 도보 길찾기(2026-12-04 조회) — 만안로 353m → 일번가지하로 교차로 횡단보도 2개 → 만안로 102m →
// 오른쪽 안양로268번길 52m, 합계 536m. 카카오는 시속 4km 기준 9분으로 안내합니다(아래 walkFlag 는 호텔 공식 표기).
// '도보 5분' 유지: 홈페이지·OTA 표기와 맞추기 위해 사용자가 결정(2026-12-04). 바꿀 때는 09_illowa-web 문구도 함께.

export const SUPPORTED_LANGS = [
  { code: 'ko', label: '한국어' },
  { code: 'en', label: 'EN' },
  { code: 'zh', label: '中文' },
];

// 객실(섹션 2): 단면도에 쓰는 설정. 요금은 09_illowa-web/src/data/content/ko/rooms.json 의 평일 요금(2026-12-04 확인).
// 4개 탭 · '평일 ○○원부터' 한 줄 표시는 사용자 결정(2026-12-04). 요금이 바뀌면 홈페이지 요금표와 함께 고칠 것.
// bath: 'tub' 욕조+레인샤워 | 'shower' 샤워만 · pcs: 책상의 PC 대수 · massage: 안마의자 · floor: 바닥 나무 색
const ROOMS = [
  { id: 'standard', priceFrom: 50000, bath: 'shower', pcs: 1, massage: false, floor: 'light', wall: '#aaa6b0' },
  { id: 'deluxe', priceFrom: 60000, bath: 'tub', pcs: 1, massage: false, floor: 'dark', wall: '#b1aca4' },
  { id: 'premier', priceFrom: 70000, bath: 'tub', pcs: 1, massage: true, floor: 'dark', wall: '#9d9b9c' },
  { id: 'gaming', priceFrom: 50000, bath: 'shower', pcs: 2, massage: false, floor: 'light', wall: '#8f95a3' },
];

// 이용 안내(섹션 3): 카드 4장. 근거는 09_illowa-web 의 현재 문구(content/ko, 챗봇 안내)만 쓴다(2026-12-04 확인).
// 사용자 결정(2026-12-04): 키오스크·무료 주차는 근거가 없어 쓰지 않는다. 주차는 '차량 방문 가능'만(요금·대수 미확인).
// 옛 파일 src/data/amenities.json 의 '무료 스낵바·웰컴푸드'는 현재 문구(라면 셀프바 유료, 웰컴푸드 미제공)와 달라 쓰지 않는다.
const INFO_ICONS = ['clock', 'bell', 'wifi', 'car'];

// 언어와 무관한 값
const SHARED = {
  phone: '031-464-9661',
  walkMinutes: 5,
  walkMeters: 500,
  mapUrl: 'https://map.naver.com/p/search/%EC%9D%BC%EB%A1%9C%EC%99%80%ED%98%B8%ED%85%94',
  signEnglish: 'ILLOWA HOTEL',   // 건물 간판(실제 간판 표기)
  exitNumber: '1',
  // 예약(섹션 4): 언어별 큰 버튼·작은 링크는 아래 primaryBooking 을 따른다 (한국어 = 직접 예약 + 야놀자, 영어·중국어 = OTA + 직접 예약).
  // 직접 예약 주소는 2026-12-04 에 ko·en·zh 모두 열리는 것 확인. OTA 주소는 09_illowa-web/src/data/bookingLinks.json.
  bookingBase: 'https://www.illowa-hotel.com',
  // 큰 예약 버튼: 한국어는 홈페이지 직접 예약, 영어·중국어는 OTA (사용자 결정 2026-12-04).
  // 이유(홈페이지 관리 세션 확인): 직접 예약 화면이 한국어로만 나오고, 휴대폰은 국내 010 만, 해외 카드는 결제 불가.
  // 직접 예약이 외국어·해외 카드를 지원하게 되면 'direct' 로 바꾼다.
  primaryBooking: { ko: 'direct', en: 'ota', zh: 'ota' },
  ota: {
    ko: { name: '야놀자', href: 'https://nol.yanolja.com/stay/domestic/3013391' },
    en: { name: 'Agoda', href: 'https://www.agoda.com/anyang-illowa-hotel/hotel/anyang-si-kr.html' },   // bookingLinks.json 의 ko-kr 를 뺀 주소(브라우저 언어로 열림, 2026-12-04 확인)
    zh: { name: 'Trip.com', href: 'https://www.trip.com/hotels/anyang-1-hotel-detail-21865049/anyang-illowa-hotel/' },
  },
};

const TEXT = {
  ko: {
    hotel: '일로와호텔',
    tagline: '안양역 1번 출구에서 걸어서 5분',
    address: '경기도 안양시 만안구 안양로268번길 41',
    station: '안양역',
    stationSub: '수도권 1호선',
    exit: '1번 출구',
    walkFlag: '도보 5분',
    walkSub: '약 500m',
    street: '안양일번가',
    streetSub: '이 길 따라 서쪽',
    cross: '횡단보도 2번',
    crossSub: '일번가지하로 교차로',
    turn: '오른쪽 골목',
    turnSub: '안양로268번길',
    store: '편의점',
    parking: '주차',
    hotelSub: '도착',
    shopSigns: ['분식', '카페', '치킨', '국밥', '약국', '빵집'],
    replay: '다시 보기',
    note: '약도 · 화면 위쪽이 서쪽 · 실제 거리와 다를 수 있습니다',
    roomsTitle: '객실 둘러보기',
    roomsNote: '요금은 홈페이지 요금표 기준이며 실제 예약가와 다를 수 있습니다',
    priceFrom: '평일 {p}원부터',
    checkin: '체크인 15:00 · 체크아웃 13:00 (금·토 12:00)',
    rooms: {
      standard: { name: '스탠다드', sub: '퀸 침대 · 샤워부스', features: ['퀸 침대', 'PC', 'OTT', '고급 침구'] },
      deluxe: { name: '디럭스', sub: '퀸 침대 · 욕조', features: ['퀸 침대', '욕조', '레인샤워', 'PC', 'OTT'] },
      premier: { name: '프리미어', sub: '퀸 또는 트윈 · 욕조 · 안마의자', features: ['퀸·트윈 선택', '욕조', '안마의자', '레인샤워', 'PC', 'OTT'] },
      gaming: { name: '게이밍', sub: '2PC · 스탠다드/디럭스', features: ['RTX 3060 PC 2대', '듀얼 모니터', '노하드', '퀸 침대', 'OTT', '디럭스형은 욕조'] },
    },
    nav: { map: '오시는 길', rooms: '객실', info: '이용 안내', contact: '예약·문의' },
    ctaTitle: '예약 · 문의',
    ctaHead: '안양역 1번 출구에서 5분, 일로와호텔에서 쉬어 가세요',
    book: '예약하기',
    call: '전화 문의',
    map: '지도 앱으로 열기',
    otaLine: '{name}에서도 예약할 수 있어요',
    infoTitle: '이용 안내',
    info: [
      { title: '체크인 · 체크아웃', big: '15:00 / 13:00', lines: ['금·토 체크아웃 12:00'] },
      { title: '24시간 프론트', big: '연중무휴', lines: ['한국어 · 中文 응대'] },
      { title: '무료 Wi-Fi', big: '전 객실', lines: ['OTT 넷플릭스·웨이브·티빙', '객실마다 PC'] },
      { title: '차량 방문 가능', big: '차량번호 입력', lines: ['예약할 때 입력해 주세요', '당일특가는 도보 전용'] },
    ],
  },
  en: {
    hotel: 'ILLOWA HOTEL',
    tagline: '5-minute walk from Anyang Station Exit 1',
    address: '41, Anyang-ro 268beon-gil, Manan-gu, Anyang-si, Gyeonggi-do',
    station: 'Anyang Stn.',
    stationSub: 'Seoul Subway Line 1',
    exit: 'Exit 1',
    walkFlag: '5 min walk',
    walkSub: 'about 500 m',
    street: 'Anyang 1beon-ga',
    streetSub: 'this way, west',
    cross: 'Cross twice',
    crossSub: 'Ilbeonga underpass junction',
    turn: 'Turn right',
    turnSub: 'Anyang-ro 268beon-gil',
    store: 'Store',
    parking: 'Parking',
    hotelSub: 'Arrive',
    shopSigns: ['Snack', 'Cafe', 'Chicken', 'Soup', 'Pharmacy', 'Bakery'],
    replay: 'Replay',
    note: 'Sketch map · west is up · not to scale',
    roomsTitle: 'Our rooms',
    roomsNote: 'Rates from our website rate table; booking prices may differ',
    priceFrom: 'Weekdays from ₩{p}',
    checkin: 'Check-in 15:00 · Check-out 13:00 (Fri·Sat 12:00)',
    rooms: {
      standard: { name: 'Standard', sub: 'Queen bed · shower', features: ['Queen bed', 'PC', 'OTT', 'Premium bedding'] },
      deluxe: { name: 'Deluxe', sub: 'Queen bed · bathtub', features: ['Queen bed', 'Bathtub', 'Rain shower', 'PC', 'OTT'] },
      premier: { name: 'Premier', sub: 'Queen or twin · bathtub · massage chair', features: ['Queen or twin', 'Bathtub', 'Massage chair', 'Rain shower', 'PC', 'OTT'] },
      gaming: { name: 'Gaming', sub: '2 PCs · Standard / Deluxe', features: ['2 × RTX 3060 PC', 'Dual monitors', 'Diskless', 'Queen bed', 'OTT', 'Deluxe type: bathtub'] },
    },
    nav: { map: 'Directions', rooms: 'Rooms', info: 'Info', contact: 'Book' },
    ctaTitle: 'Book · Contact',
    ctaHead: 'Stay with us, 5 minutes from Anyang Station Exit 1',
    book: 'Book now',
    bookOta: 'Book on {name}',
    directLine: 'Or book on our website (Korean page; Korean phone and card needed)',
    call: 'Call us',
    map: 'Open in maps',
    otaLine: 'You can also book on {name}',
    infoTitle: 'Good to know',
    info: [
      { title: 'Check-in · Check-out', big: '15:00 / 13:00', lines: ['Fri·Sat check-out 12:00'] },
      { title: '24-hour front desk', big: 'Open all year', lines: ['Korean · Chinese spoken'] },
      { title: 'Free Wi-Fi', big: 'Every room', lines: ['Netflix · Wavve · TVING', 'A PC in every room'] },
      { title: 'Arriving by car', big: 'Car number', lines: ['Enter it when you book', 'Same-day deal: walk-in only'] },
    ],
  },
  zh: {
    hotel: 'ILLOWA 酒店',
    tagline: '安养站1号出口步行5分钟',
    address: '京畿道安养市万安区安养路268番街41',
    station: '安养站',
    stationSub: '首都圈1号线',
    exit: '1号出口',
    walkFlag: '步行5分钟',
    walkSub: '约500米',
    street: '安养一番街',
    streetSub: '沿此路向西',
    cross: '过两次人行横道',
    crossSub: '一番街地下道路口',
    turn: '右转进巷',
    turnSub: '安养路268番街',
    store: '便利店',
    parking: '停车',
    hotelSub: '到达',
    shopSigns: ['小吃', '咖啡', '炸鸡', '汤饭', '药店', '面包'],
    replay: '重播',
    note: '示意图 · 上方为西 · 与实际距离可能不同',
    roomsTitle: '客房一览',
    roomsNote: '价格依据官网价目表，实际预订价格可能不同',
    priceFrom: '平日 {p}韩元起',
    checkin: '入住 15:00 · 退房 13:00（周五·周六 12:00）',
    rooms: {
      standard: { name: '标准房', sub: '大床 · 淋浴', features: ['大床', '电脑', 'OTT影音', '高级寝具'] },
      deluxe: { name: '豪华房', sub: '大床 · 浴缸', features: ['大床', '浴缸', '花洒淋浴', '电脑', 'OTT影音'] },
      premier: { name: '尊享房', sub: '大床或双床 · 浴缸 · 按摩椅', features: ['大床或双床', '浴缸', '按摩椅', '花洒淋浴', '电脑', 'OTT影音'] },
      gaming: { name: '电竞房', sub: '双电脑 · 标准/豪华', features: ['RTX 3060 电脑 2台', '双显示器', '无盘系统', '大床', 'OTT影音', '豪华型含浴缸'] },
    },
    nav: { map: '交通', rooms: '客房', info: '须知', contact: '预订' },
    ctaTitle: '预订 · 咨询',
    ctaHead: '安养站1号出口步行5分钟，欢迎入住',
    book: '立即预订',
    bookOta: '在 {name} 预订',
    directLine: '或在官网直接预订（韩文页面，需韩国手机号和银行卡）',
    call: '电话咨询',
    map: '打开地图',
    otaLine: '也可以在 {name} 预订',
    infoTitle: '入住须知',
    info: [
      { title: '入住 · 退房', big: '15:00 / 13:00', lines: ['周五·周六 12:00 退房'] },
      { title: '24小时前台', big: '全年无休', lines: ['韩语 · 中文服务'] },
      { title: '免费 Wi-Fi', big: '全部客房', lines: ['Netflix · Wavve · TVING', '每间客房配电脑'] },
      { title: '可驾车前来', big: '填写车牌号', lines: ['预订时请填写', '当日特价仅限步行'] },
    ],
  },
};

export function getHotelData(lang = 'ko') {
  const code = TEXT[lang] ? lang : 'ko';
  const t = TEXT[code], won = (n) => n.toLocaleString('ko-KR');
  const rooms = ROOMS.map((r) => ({ ...r, ...t.rooms[r.id], price: t.priceFrom.replace('{p}', won(r.priceFrom)) }));
  const info = t.info.map((c, i) => ({ ...c, icon: INFO_ICONS[i] }));
  const ota = SHARED.ota[code];
  const direct = `${SHARED.bookingBase}/${code}/reserve`;
  const links = SHARED.primaryBooking[code] === 'ota'
    ? { book: ota.href, bookLabel: t.bookOta.replace('{name}', ota.name), call: `tel:${SHARED.phone}`, map: SHARED.mapUrl, ota: direct, otaLine: t.directLine }
    : { book: direct, bookLabel: t.book, call: `tel:${SHARED.phone}`, map: SHARED.mapUrl, ota: ota.href, otaLine: t.otaLine.replace('{name}', ota.name) };
  return { lang: code, ...SHARED, ...t, rooms, info, links };
}
