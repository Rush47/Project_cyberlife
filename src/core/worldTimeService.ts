export interface WorldTimeResult {
  cityName: string;
  countryOrState: string;
  timeZone: string;
  timeStr: string;
  dateStr: string;
  zoneAbbr: string;
  rawDate: Date;
}

interface WorldZoneRule {
  pattern: RegExp;
  timeZone: string;
  cityName: string;
  countryOrState: string;
  defaultAbbr: string;
  requiresExplicitTimeCue?: boolean;
}

const WORLD_ZONE_RULES: WorldZoneRule[] = [
  // USA — Specific cities & states first (before generic USA)
  {
    pattern: /\blangley\b/i,
    timeZone: 'America/New_York',
    cityName: 'Langley (Wirginia)',
    countryOrState: 'USA (strefa wschodnia EST/EDT)',
    defaultAbbr: 'EST',
  },
  {
    pattern: /\b(?:waszyngton\w*|washington(?:\s*d\.?c\.?)?)\b/i,
    timeZone: 'America/New_York',
    cityName: 'Waszyngtonie (D.C.)',
    countryOrState: 'USA (strefa wschodnia EST/EDT)',
    defaultAbbr: 'EST',
  },
  {
    pattern: /\b(?:wirgini\w*|virginia)\b/i,
    timeZone: 'America/New_York',
    cityName: 'Wirginii',
    countryOrState: 'USA (strefa wschodnia EST/EDT)',
    defaultAbbr: 'EST',
  },
  {
    pattern: /\b(?:nowy|nowym|nowego)\s+(?:jork\w*|york\w*)\b|\bnew\s+york\b|\bnyc\b/i,
    timeZone: 'America/New_York',
    cityName: 'Nowym Jorku',
    countryOrState: 'USA (strefa wschodnia EST/EDT)',
    defaultAbbr: 'EST',
  },
  {
    pattern: /\b(?:miami|floryd\w*|florida|orlando)\b/i,
    timeZone: 'America/New_York',
    cityName: 'Miami (Floryda)',
    countryOrState: 'USA (strefa wschodnia EST/EDT)',
    defaultAbbr: 'EST',
  },
  {
    pattern: /\b(?:boston\w*|filadelfi\w*|philadelphia|atlant\w*|detroit|maryland)\b/i,
    timeZone: 'America/New_York',
    cityName: 'strefie wschodniej USA',
    countryOrState: 'USA (EST/EDT)',
    defaultAbbr: 'EST',
  },
  {
    pattern: /\b(?:chicago|illinois)\b/i,
    timeZone: 'America/Chicago',
    cityName: 'Chicago',
    countryOrState: 'USA (strefa centralna CST/CDT)',
    defaultAbbr: 'CST',
  },
  {
    pattern: /\b(?:teksas\w*|texas\w*|dallas|houston|austin|san\s+antonio)\b/i,
    timeZone: 'America/Chicago',
    cityName: 'Teksasie (Austin / Dallas / Houston)',
    countryOrState: 'USA (strefa centralna CST/CDT)',
    defaultAbbr: 'CST',
  },
  {
    pattern: /\b(?:denver\w*|kolorado|colorado|salt\s+lake\s+city|utah)\b/i,
    timeZone: 'America/Denver',
    cityName: 'Denver (Kolorado)',
    countryOrState: 'USA (strefa górska MST/MDT)',
    defaultAbbr: 'MST',
  },
  {
    pattern: /\b(?:phoenix|arizon\w*)\b/i,
    timeZone: 'America/Phoenix',
    cityName: 'Phoenix (Arizona)',
    countryOrState: 'USA (strefa górska MST bez czasu letniego)',
    defaultAbbr: 'MST',
  },
  {
    pattern: /\b(?:los\s+angeles|kaliforni\w*|california|san\s+francisco|san\s+diego|las\s+vegas|nevad\w*|seattle|portland)\b/i,
    timeZone: 'America/Los_Angeles',
    cityName: 'Los Angeles / Kalifornii',
    countryOrState: 'USA (strefa pacyficzna PST/PDT)',
    defaultAbbr: 'PST',
  },
  {
    pattern: /\b(?:anchorage|alask\w*)\b/i,
    timeZone: 'America/Anchorage',
    cityName: 'Anchorage (Alaska)',
    countryOrState: 'USA (strefa Alaski AKST/AKDT)',
    defaultAbbr: 'AKST',
  },
  {
    pattern: /\b(?:honolulu|hawaj\w*|hawaii)\b/i,
    timeZone: 'Pacific/Honolulu',
    cityName: 'Honolulu (Hawaje)',
    countryOrState: 'USA (strefa hawajska HST)',
    defaultAbbr: 'HST',
  },
  // Canada & Americas
  {
    pattern: /\b(?:toronto|ottaw\w*|montreal\w*)\b/i,
    timeZone: 'America/Toronto',
    cityName: 'Toronto',
    countryOrState: 'Kanada (strefa wschodnia EST/EDT)',
    defaultAbbr: 'EST',
  },
  {
    pattern: /\b(?:vancouver)\b/i,
    timeZone: 'America/Vancouver',
    cityName: 'Vancouver',
    countryOrState: 'Kanada (strefa pacyficzna PST/PDT)',
    defaultAbbr: 'PST',
  },
  {
    pattern: /\b(?:meksyk\w*|mexico\s+city)\b/i,
    timeZone: 'America/Mexico_City',
    cityName: 'Meksyku',
    countryOrState: 'Meksyk (strefa CST)',
    defaultAbbr: 'CST',
  },
  {
    pattern: /\b(?:s[aã]o\s+paulo|rio\s+de\s+janeiro|brazyli\w*)\b/i,
    timeZone: 'America/Sao_Paulo',
    cityName: 'São Paulo / Rio de Janeiro',
    countryOrState: 'Brazylia (strefa BRT)',
    defaultAbbr: 'BRT',
  },
  {
    pattern: /\b(?:buenos\s+aires|argentyn\w*)\b/i,
    timeZone: 'America/Argentina/Buenos_Aires',
    cityName: 'Buenos Aires',
    countryOrState: 'Argentyna (strefa ART)',
    defaultAbbr: 'ART',
  },
  // Europe
  {
    pattern: /\b(?:londyn\w*|london|wielk(?:a|iej)\s+brytani\w*|angli\w*|szkocj\w*)\b/i,
    timeZone: 'Europe/London',
    cityName: 'Londynie',
    countryOrState: 'Wielka Brytania (strefa GMT/BST)',
    defaultAbbr: 'GMT',
  },
  {
    pattern: /\b(?:dublin\w*|irlandi\w*)\b/i,
    timeZone: 'Europe/Dublin',
    cityName: 'Dublinie',
    countryOrState: 'Irlandia (strefa GMT/IST)',
    defaultAbbr: 'GMT',
  },
  {
    pattern: /\b(?:lizbon\w*|lisbon|portugali\w*)\b/i,
    timeZone: 'Europe/Lisbon',
    cityName: 'Lizbonie',
    countryOrState: 'Portugalia (strefa WET/WEST)',
    defaultAbbr: 'WET',
  },
  {
    pattern: /\b(?:warszaw\w*|krak[oó]w\w*|gda[nń]sk\w*|wroc[lł]aw\w*|pozna[nń]\w*|[lł][oó]d[zź]\w*|szczecin\w*|katowic\w*|lublin\w*|polsc\w*|polsk\w*)\b/i,
    timeZone: 'Europe/Warsaw',
    cityName: 'Warszawie',
    countryOrState: 'Polska (strefa CET/CEST)',
    defaultAbbr: 'CET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:berlin\w*|monachi\w*|munich|frankfur\w*|hamburg\w*|niemcz\w*|niemiec\w*)\b/i,
    timeZone: 'Europe/Berlin',
    cityName: 'Berlinie',
    countryOrState: 'Niemcy (strefa CET/CEST)',
    defaultAbbr: 'CET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:pary[zż]\w*|paris|francj\w*)\b/i,
    timeZone: 'Europe/Paris',
    cityName: 'Paryżu',
    countryOrState: 'Francja (strefa CET/CEST)',
    defaultAbbr: 'CET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:madryt\w*|madrid|barcelon\w*|hiszpani\w*)\b/i,
    timeZone: 'Europe/Madrid',
    cityName: 'Madrycie',
    countryOrState: 'Hiszpania (strefa CET/CEST)',
    defaultAbbr: 'CET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:rzym\w*|rome|mediolan\w*|milan\w*|w[lł]oszech|w[lł]och\w*)\b/i,
    timeZone: 'Europe/Rome',
    cityName: 'Rzymie',
    countryOrState: 'Włochy (strefa CET/CEST)',
    defaultAbbr: 'CET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:amsterdam\w*|holandi\w*|niderland\w*)\b/i,
    timeZone: 'Europe/Amsterdam',
    cityName: 'Amsterdamie',
    countryOrState: 'Holandia (strefa CET/CEST)',
    defaultAbbr: 'CET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:bruksel\w*|brussels|belgi\w*)\b/i,
    timeZone: 'Europe/Brussels',
    cityName: 'Brukseli',
    countryOrState: 'Belgia (strefa CET/CEST)',
    defaultAbbr: 'CET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:zurych\w*|zurich|genew\w*|szwajcari\w*)\b/i,
    timeZone: 'Europe/Zurich',
    cityName: 'Zurychu',
    countryOrState: 'Szwajcaria (strefa CET/CEST)',
    defaultAbbr: 'CET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:wiede[nń]\w*|wiedniu|vienna|austri\w*)\b/i,
    timeZone: 'Europe/Vienna',
    cityName: 'Wiedniu',
    countryOrState: 'Austria (strefa CET/CEST)',
    defaultAbbr: 'CET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:prag\w*|prague|czech\w*)\b/i,
    timeZone: 'Europe/Prague',
    cityName: 'Pradze',
    countryOrState: 'Czechy (strefa CET/CEST)',
    defaultAbbr: 'CET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:sztokholm\w*|stockholm|szwecj\w*)\b/i,
    timeZone: 'Europe/Stockholm',
    cityName: 'Sztokholmie',
    countryOrState: 'Szwecja (strefa CET/CEST)',
    defaultAbbr: 'CET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:oslo|norwegi\w*)\b/i,
    timeZone: 'Europe/Oslo',
    cityName: 'Oslo',
    countryOrState: 'Norwegia (strefa CET/CEST)',
    defaultAbbr: 'CET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:helsink\w*|finlandi\w*)\b/i,
    timeZone: 'Europe/Helsinki',
    cityName: 'Helsinkach',
    countryOrState: 'Finlandia (strefa EET/EEST)',
    defaultAbbr: 'EET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:kij[oó]w\w*|kijowie|kyiv|ukrain\w*)\b/i,
    timeZone: 'Europe/Kyiv',
    cityName: 'Kijowie',
    countryOrState: 'Ukraina (strefa EET/EEST)',
    defaultAbbr: 'EET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:aten\w*|athens|grecj\w*)\b/i,
    timeZone: 'Europe/Athens',
    cityName: 'Atenach',
    countryOrState: 'Grecja (strefa EET/EEST)',
    defaultAbbr: 'EET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:stambu[lł]\w*|istanbul|turcj\w*)\b/i,
    timeZone: 'Europe/Istanbul',
    cityName: 'Stambule',
    countryOrState: 'Turcja (strefa TRT)',
    defaultAbbr: 'TRT',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:moskw\w*|moscow)\b/i,
    timeZone: 'Europe/Moscow',
    cityName: 'Moskwie',
    countryOrState: 'Rosja (strefa MSK)',
    defaultAbbr: 'MSK',
    requiresExplicitTimeCue: true,
  },
  // Middle East, Africa, Asia, Oceania
  {
    pattern: /\b(?:dubaj\w*|dubai|abu\s+zabi|abu\s+dhabi|emirata\w*)\b/i,
    timeZone: 'Asia/Dubai',
    cityName: 'Dubaju',
    countryOrState: 'Zjednoczone Emiraty Arabskie (strefa GST)',
    defaultAbbr: 'GST',
  },
  {
    pattern: /\b(?:rijad\w*|riyadh|arabi\w*\s+saudyj\w*)\b/i,
    timeZone: 'Asia/Riyadh',
    cityName: 'Rijadzie',
    countryOrState: 'Arabia Saudyjska (strefa AST)',
    defaultAbbr: 'AST',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:kair\w*|cairo|egip\w*)\b/i,
    timeZone: 'Africa/Cairo',
    cityName: 'Kairze',
    countryOrState: 'Egipt (strefa EET)',
    defaultAbbr: 'EET',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:johannesburg\w*|kapsztad\w*|cape\s+town)\b/i,
    timeZone: 'Africa/Johannesburg',
    cityName: 'Johannesburgu',
    countryOrState: 'RPA (strefa SAST)',
    defaultAbbr: 'SAST',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:bombaj\w*|mumbaj\w*|mumbai|delhi|indi\w*)\b/i,
    timeZone: 'Asia/Kolkata',
    cityName: 'Delhi / Mumbaju',
    countryOrState: 'Indie (strefa IST)',
    defaultAbbr: 'IST',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:bangkok\w*|tajlandi\w*)\b/i,
    timeZone: 'Asia/Bangkok',
    cityName: 'Bangkoku',
    countryOrState: 'Tajlandia (strefa ICT)',
    defaultAbbr: 'ICT',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:singapur\w*|singapore)\b/i,
    timeZone: 'Asia/Singapore',
    cityName: 'Singapurze',
    countryOrState: 'Singapur (strefa SGT)',
    defaultAbbr: 'SGT',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:hongkong\w*|hong\s+kong)\b/i,
    timeZone: 'Asia/Hong_Kong',
    cityName: 'Hongkongu',
    countryOrState: 'Hongkong (strefa HKT)',
    defaultAbbr: 'HKT',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:pekin\w*|beijing|szanghaj\w*|shanghai|chin\w*)\b/i,
    timeZone: 'Asia/Shanghai',
    cityName: 'Pekinie / Szanghaju',
    countryOrState: 'Chiny (strefa CST)',
    defaultAbbr: 'CST',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:seul\w*|seoul|kore\w*)\b/i,
    timeZone: 'Asia/Seoul',
    cityName: 'Seulu',
    countryOrState: 'Korea Południowa (strefa KST)',
    defaultAbbr: 'KST',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:tokio|tokyo|japoni\w*)\b/i,
    timeZone: 'Asia/Tokyo',
    cityName: 'Tokio',
    countryOrState: 'Japonia (strefa JST)',
    defaultAbbr: 'JST',
  },
  {
    pattern: /\b(?:sydney|melbourne|australi\w*)\b/i,
    timeZone: 'Australia/Sydney',
    cityName: 'Sydney',
    countryOrState: 'Australia (strefa AEST/AEDT)',
    defaultAbbr: 'AEST',
    requiresExplicitTimeCue: true,
  },
  {
    pattern: /\b(?:auckland|now(?:a|ej)\s+zelandi\w*)\b/i,
    timeZone: 'Pacific/Auckland',
    cityName: 'Auckland',
    countryOrState: 'Nowa Zelandia (strefa NZST/NZDT)',
    defaultAbbr: 'NZST',
    requiresExplicitTimeCue: true,
  },
  // Generic USA fallback (only after all specific US cities/states above)
  {
    pattern: /\b(?:usa|stanach\s+zjednoczonych|stany\s+zjednoczone|ameryc\w*)\b/i,
    timeZone: 'America/New_York',
    cityName: 'USA (Wschodnie Wybrzeże — Waszyngton / Nowy Jork)',
    countryOrState: 'USA (strefa wschodnia EST/EDT)',
    defaultAbbr: 'EST',
    requiresExplicitTimeCue: true,
  },
  // UTC / GMT
  {
    pattern: /\b(?:utc|gmt)\b/i,
    timeZone: 'UTC',
    cityName: 'czasie uniwersalnym UTC',
    countryOrState: 'UTC / GMT',
    defaultAbbr: 'UTC',
    requiresExplicitTimeCue: true,
  },
];

function resolveZoneAbbreviation(dt: Date, timeZone: string, fallbackAbbr: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short',
    }).formatToParts(dt);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value?.trim();
    return tzPart || fallbackAbbr;
  } catch {
    return fallbackAbbr;
  }
}

export function detectRequestedWorldTime(
  text: string,
  nowIso = new Date().toISOString()
): WorldTimeResult | null {
  const lower = text.toLowerCase().trim();
  const dt = new Date(nowIso);

  const hasExplicitTimeCue =
    lower.includes('godzin') ||
    lower.includes('czas') ||
    lower.includes('zegar') ||
    lower.includes('stref') ||
    /\bkt[oó]ra\b/i.test(lower) ||
    lower.startsWith('a w ') ||
    lower.startsWith('a jak w ');

  const asksTimeOrTimezone =
    hasExplicitTimeCue ||
    lower.startsWith('w nowym') ||
    lower.startsWith('w texas') ||
    lower.startsWith('w teksas') ||
    /\b(?:nowy|nowym)\s+(?:jork|jorku|york|yorku)\b/i.test(lower) ||
    /\b(?:teksas|teksasie|texas|texasie)\b/i.test(lower) ||
    /\b(?:londyn|londynie|london)\b/i.test(lower) ||
    /\b(?:tokio|tokyo)\b/i.test(lower);

  if (!asksTimeOrTimezone) {
    return null;
  }

  const matched = WORLD_ZONE_RULES.find((rule) => {
    if (rule.requiresExplicitTimeCue && !hasExplicitTimeCue) {
      return false;
    }
    return rule.pattern.test(lower);
  });

  const genericLocalTimeCue =
    hasExplicitTimeCue &&
    /\b(?:kt[oó]ra(?:\s+jest)?\s+godzin\w*|jaka(?:\s+jest)?\s+godzin\w*|napisz\s+godzin\w*|podaj\s+(?:aktualn[ąa]\s+)?godzin\w*|podaj\s+czas|jaki(?:\s+jest)?\s+czas|aktualn[ąay]\s+(?:godzin\w*|czas)|teraz\s+godzin\w*|godzin[ęea])\b/i.test(
      lower
    );

  const effectiveRule =
    matched ??
    (genericLocalTimeCue
      ? {
          timeZone: 'Europe/Warsaw',
          cityName: 'Warszawie',
          countryOrState: 'Polska (czas lokalny CET/CEST)',
          defaultAbbr: 'CET',
        }
      : null);

  if (!effectiveRule) return null;

  try {
    const timeStr = dt.toLocaleTimeString('pl-PL', {
      timeZone: effectiveRule.timeZone,
      hour: '2-digit',
      minute: '2-digit',
    });
    const dateStr = dt.toLocaleDateString('pl-PL', {
      timeZone: effectiveRule.timeZone,
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const zoneAbbr = resolveZoneAbbreviation(dt, effectiveRule.timeZone, effectiveRule.defaultAbbr);

    return {
      cityName: effectiveRule.cityName,
      countryOrState: effectiveRule.countryOrState,
      timeZone: effectiveRule.timeZone,
      timeStr,
      dateStr,
      zoneAbbr,
      rawDate: dt,
    };
  } catch {
    return null;
  }
}

export function formatWorldTimeReply(
  prompt: string,
  nowIso = new Date().toISOString(),
  stationName = 'Mitek_1'
): string | null {
  const result = detectRequestedWorldTime(prompt, nowIso);
  if (!result) return null;

  const lower = prompt.toLowerCase();
  const usesKochanie = lower.includes('kochanie') || lower.includes('skarbie') || lower.includes('słoneczko');
  const greeting = usesKochanie ? 'Kochanie, w' : 'W';

  return (
    `${greeting} **${result.cityName}** (${result.countryOrState}, \`${result.zoneAbbr}\`) jest teraz dokładnie **${result.timeStr}** (${result.dateStr}).\n\n` +
    `Zegar jądra na pokładzie statku **${stationName}** jest zsynchronizowany ze strefami czasowymi Ziemi co do milisekundy. Czy potrzebujesz sprawdzić czas dla innej bazy lub sektora?`
  );
}
