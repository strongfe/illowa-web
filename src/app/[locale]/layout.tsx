import type { Metadata } from 'next';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import ChatWidget from '@/components/ChatWidget';
import TouristGuideModal from '@/components/TouristGuideModal';
import StickyBookingBar from '@/components/StickyBookingBar';
import HideOnPath from '@/components/HideOnPath';

type Locale = (typeof routing.locales)[number];

type LocaleMeta = {
  title: string;
  description: string;
  keywords: string;
  openGraphTitle: string;
  openGraphDescription: string;
  openGraphLocale: string;
  twitterTitle: string;
  twitterDescription: string;
};

const localeMetadata: Record<Locale, LocaleMeta> = {
  ko: {
    title: '일로와 호텔 | ILLOWA HOTEL — 안양역 5분 거리 프리미엄 숙소',
    description:
      '안양역 1호선 도보 5분 거리의 프리미엄 부티크 호텔. 전 객실 OTT 무료, 13개의 고사양 게이밍 스위트룸, B1 라면 셀프바·로비 무료 원두커피.',
    keywords: '안양역 호텔, 안양 숙소, 안양역 모텔, 안양 컴퓨터 2대 모텔, 안양 게이밍 숙소, 일로와 호텔',
    openGraphTitle: '일로와 호텔 | 안양역 프리미엄 숙소',
    openGraphDescription:
      '전 객실 OTT 무료, 고사양 게이밍 스위트룸, B1 라면 셀프바·로비 무료 원두커피. 일로와 호텔에서 특별한 휴식을 경험하세요.',
    openGraphLocale: 'ko_KR',
    twitterTitle: '일로와 호텔 | 안양역 5분 프리미엄 숙소',
    twitterDescription: '무료 OTT, 게이밍 스위트, B1 라면 셀프바를 갖춘 안양역 도보 5분 숙소',
  },
  en: {
    title: 'ILLOWA HOTEL | Premium stay 5 minutes from Anyang Station',
    description:
      'A premium boutique hotel 5 minutes on foot from Anyang Station (Line 1). Free OTT in all rooms, high-spec gaming suites, a B1 ramen self bar and free brewed coffee in the lobby.',
    keywords:
      'Anyang hotel, Anyang station hotel, boutique hotel Anyang, gaming hotel Anyang, ILLOWA HOTEL',
    openGraphTitle: 'ILLOWA HOTEL | Premium stay near Anyang Station',
    openGraphDescription:
      'Free OTT in all rooms, high-spec gaming suites, a B1 ramen self bar and free lobby coffee at ILLOWA HOTEL.',
    openGraphLocale: 'en_US',
    twitterTitle: 'ILLOWA HOTEL | Premium Stay in Anyang',
    twitterDescription: '5 minutes from Anyang Station with free OTT, gaming suites and a B1 ramen self bar.',
  },
  ja: {
    title: 'ILLOWA HOTEL | 安養駅から徒歩5分のプレミアムステイ',
    description:
      '安養駅（1号線）から徒歩5分。全室無料OTT、ハイスペックゲーミングスイート、B1ラーメンセルフバー、ロビーの無料コーヒーを備えたプレミアムホテル。',
    keywords:
      '安養 ホテル, 安養駅 ホテル, 韓国 ブティックホテル, ゲーミングホテル, ILLOWA HOTEL',
    openGraphTitle: 'ILLOWA HOTEL | 安養駅近くのプレミアムホテル',
    openGraphDescription:
      '全室無料OTT、ハイスペックゲーミングスイート、B1ラーメンセルフバーとロビー無料コーヒーを完備したILLOWA HOTEL。',
    openGraphLocale: 'ja_JP',
    twitterTitle: 'ILLOWA HOTEL | 安養駅5分のプレミアムステイ',
    twitterDescription: '無料OTT、ゲーミングスイート、ラーメンセルフバーを備えた滞在。',
  },
  zh: {
    title: 'ILLOWA HOTEL | 距离安养站步行5分钟的高端酒店',
    description:
      '位于安养站（1号线）步行5分钟处。全客房免费OTT，配备高性能电竞套房、B1拉面自助吧与大堂免费现磨咖啡。',
    keywords:
      '安养酒店, 安养站酒店, 韩国精品酒店, 电竞酒店, ILLOWA HOTEL',
    openGraphTitle: 'ILLOWA HOTEL | 安养站附近高端住宿',
    openGraphDescription:
      '全客房免费OTT、高性能电竞套房、B1拉面自助吧与大堂免费咖啡，尽在ILLOWA HOTEL。',
    openGraphLocale: 'zh_CN',
    twitterTitle: 'ILLOWA HOTEL | 安养站5分钟高端住宿',
    twitterDescription: '免费OTT、高性能电竞套房、拉面自助吧，步行即达安养站。',
  },
  ru: {
    title: 'ILLOWA HOTEL | Премиальный отдых в 5 минутах от станции Anyang',
    description:
      'Премиальный бутик-отель в 5 минутах пешком от станции Anyang (линия 1). Бесплатный OTT (онлайн-стриминг) во всех номерах, игровые сьюты, рамен-бар самообслуживания на B1 и бесплатный кофе в лобби.',
    keywords:
      'отель Anyang, отель у станции Anyang, бутик-отель Корея, игровой отель, ILLOWA HOTEL',
    openGraphTitle: 'ILLOWA HOTEL | Премиальный отель рядом со станцией Anyang',
    openGraphDescription:
      'Бесплатный OTT (онлайн-стриминг), игровые сьюты высокой производительности, рамен-бар на B1 и бесплатный кофе в лобби в ILLOWA HOTEL.',
    openGraphLocale: 'ru_RU',
    twitterTitle: 'ILLOWA HOTEL | Премиальный отдых в Anyang',
    twitterDescription: '5 минут от станции Anyang: OTT бесплатно, игровые сьюты и рамен-бар самообслуживания.',
  },
  es: {
    title: 'ILLOWA HOTEL | Estancia premium a 5 minutos de Anyang Station',
    description:
      'Hotel boutique premium a 5 minutos a pie de Anyang Station (Línea 1). OTT gratis en todas las habitaciones, suites gaming de alto rendimiento, ramen self bar en B1 y café recién hecho gratis en el lobby.',
    keywords:
      'hotel Anyang, hotel cerca de Anyang Station, hotel boutique Corea, hotel gaming, ILLOWA HOTEL',
    openGraphTitle: 'ILLOWA HOTEL | Estancia premium cerca de Anyang Station',
    openGraphDescription:
      'OTT gratis en todas las habitaciones, suites gaming de alto rendimiento, ramen self bar en B1 y café gratis en el lobby en ILLOWA HOTEL.',
    openGraphLocale: 'es_ES',
    twitterTitle: 'ILLOWA HOTEL | Estancia premium en Anyang',
    twitterDescription: 'A 5 minutos de Anyang Station con OTT gratis, suites gaming y ramen self bar.',
  },
  fr: {
    title: 'ILLOWA HOTEL | Séjour premium à 5 minutes de la gare d’Anyang',
    description:
      'Hôtel boutique premium à 5 minutes à pied de la gare d’Anyang (ligne 1). OTT gratuit dans toutes les chambres, suites gaming hautes performances, ramen self-bar au B1 et café filtre gratuit au lobby.',
    keywords:
      'hôtel Anyang, hôtel gare Anyang, hôtel boutique Corée, hôtel gaming, ILLOWA HOTEL',
    openGraphTitle: 'ILLOWA HOTEL | Séjour premium près de la gare d’Anyang',
    openGraphDescription:
      'OTT gratuit dans toutes les chambres, suites gaming hautes performances, ramen self-bar au B1 et café gratuit au lobby à ILLOWA HOTEL.',
    openGraphLocale: 'fr_FR',
    twitterTitle: 'ILLOWA HOTEL | Séjour premium à Anyang',
    twitterDescription: 'À 5 minutes de la gare d’Anyang avec OTT gratuit, suites gaming et ramen self-bar.',
  },
  pt: {
    title: 'ILLOWA HOTEL | Estadia premium a 5 minutos da estação Anyang',
    description:
      'Hotel boutique premium a 5 minutos a pé da estação Anyang (Linha 1). OTT grátis em todos os quartos, suítes gaming de alto desempenho, ramen self bar no B1 e café coado grátis no lobby.',
    keywords:
      'hotel Anyang, hotel perto da estação Anyang, hotel boutique Coreia, hotel gaming, ILLOWA HOTEL',
    openGraphTitle: 'ILLOWA HOTEL | Estadia premium perto da estação Anyang',
    openGraphDescription:
      'OTT grátis em todos os quartos, suítes gaming de alto desempenho, ramen self bar no B1 e café grátis no lobby no ILLOWA HOTEL.',
    openGraphLocale: 'pt_PT',
    twitterTitle: 'ILLOWA HOTEL | Estadia premium em Anyang',
    twitterDescription: 'A 5 minutos da estação Anyang com OTT grátis, suítes gaming e ramen self bar.',
  },
  id: {
    title: 'ILLOWA HOTEL | Penginapan premium 5 menit dari Stasiun Anyang',
    description:
      'Hotel butik premium 5 menit berjalan kaki dari Stasiun Anyang (Jalur 1). OTT (layanan streaming online) gratis di semua kamar, suite gaming berspesifikasi tinggi, ramen self bar di B1, dan kopi seduh gratis di lobi.',
    keywords:
      'hotel Anyang, hotel dekat Stasiun Anyang, hotel butik Korea, hotel gaming, ILLOWA HOTEL',
    openGraphTitle: 'ILLOWA HOTEL | Penginapan premium dekat Stasiun Anyang',
    openGraphDescription:
      'OTT (layanan streaming online) gratis di semua kamar, suite gaming high-spec, ramen self bar B1, dan kopi gratis di lobi di ILLOWA HOTEL.',
    openGraphLocale: 'id_ID',
    twitterTitle: 'ILLOWA HOTEL | Penginapan premium di Anyang',
    twitterDescription: '5 menit dari Stasiun Anyang dengan OTT gratis, suite gaming, dan ramen self bar.',
  },
  hi: {
    title: 'ILLOWA HOTEL | अनयांग स्टेशन से 5 मिनट की प्रीमियम स्टे',
    description:
      'अनयांग स्टेशन (लाइन 1) से 5 मिनट पैदल दूरी पर प्रीमियम बुटीक होटल। सभी कमरों में मुफ्त OTT (ऑनलाइन स्ट्रीमिंग सेवा), हाई-स्पेक गेमिंग सुइट्स, B1 रेमन सेल्फ बार और लॉबी में मुफ्त ब्रूड कॉफी।',
    keywords:
      'Anyang hotel, Anyang station hotel, Korea boutique hotel, gaming hotel, ILLOWA HOTEL',
    openGraphTitle: 'ILLOWA HOTEL | अनयांग स्टेशन के पास प्रीमियम होटल',
    openGraphDescription:
      'सभी कमरों में मुफ्त OTT (ऑनलाइन स्ट्रीमिंग सेवा), हाई-स्पेक गेमिंग सुइट्स, B1 रेमन सेल्फ बार और लॉबी में मुफ्त कॉफी के साथ ILLOWA HOTEL।',
    openGraphLocale: 'hi_IN',
    twitterTitle: 'ILLOWA HOTEL | अनयांग में प्रीमियम स्टे',
    twitterDescription: 'अनयांग स्टेशन से 5 मिनट, मुफ्त OTT, गेमिंग सुइट्स और रेमन सेल्फ बार के साथ।',
  },
};

const localeTags: Record<Locale, string> = {
  ko: 'ko-KR',
  en: 'en-US',
  ja: 'ja-JP',
  zh: 'zh-CN',
  ru: 'ru-RU',
  es: 'es-ES',
  fr: 'fr-FR',
  pt: 'pt-PT',
  id: 'id-ID',
  hi: 'hi-IN',
};

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

function resolveLocale(input: string): Locale | null {
  const candidate = input.toLowerCase().split('-')[0];
  return hasLocale(routing.locales, candidate) ? (candidate as Locale) : null;
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
  const { locale } = await params;
  const resolvedLocale = resolveLocale(locale) ?? routing.defaultLocale;
  const meta = localeMetadata[resolvedLocale] ?? localeMetadata[routing.defaultLocale];
  const languages = Object.fromEntries(
    routing.locales.map((l) => [localeTags[l], `/${l}`])
  );

  return {
    title: meta.title,
    description: meta.description,
    keywords: meta.keywords,
    alternates: {
      canonical: `/${resolvedLocale}`,
      languages: {
        ...languages,
        'x-default': '/ko',
      },
    },
    openGraph: {
      title: meta.openGraphTitle,
      description: meta.openGraphDescription,
      url: `https://illowa-hotel.com/${resolvedLocale}`,
      siteName: 'ILLOWA HOTEL',
      locale: meta.openGraphLocale,
      type: 'website',
    },
    twitter: {
      card: 'summary',
      title: meta.twitterTitle,
      description: meta.twitterDescription,
    },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;
  const resolvedLocale = resolveLocale(locale);

  if (!resolvedLocale) {
    notFound();
  }

  setRequestLocale(resolvedLocale);
  const messages = await getMessages();

  return (
    <NextIntlClientProvider locale={resolvedLocale} messages={messages}>
      {children}
      <HideOnPath segment="reserve">
        <StickyBookingBar />
        <TouristGuideModal />
        <ChatWidget />
      </HideOnPath>
    </NextIntlClientProvider>
  );
}
