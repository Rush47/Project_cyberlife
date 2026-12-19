import type {
  AlexandriaArchiveState,
  AlexandriaScrollRecord,
  ChatRichWidget,
  VmTransmissionState,
} from '../types/transmission';

export const ALEXANDRIA_HISTORICAL_DOCUMENTS: AlexandriaScrollRecord[] = [
  {
    id: 'alex-pinakes',
    catalogCode: 'PINAKES-001',
    title: 'Pinakes (Tablice wszystkich, którzy zasłynęli w każdej gałęzi wiedzy)',
    author: 'Kallimach z Cyreny',
    era: 'ok. 260–240 p.n.e.',
    category: 'catalog',
    historicalStatus: 'Poświadczone historycznie (zaginione)',
    scrollCount: 120,
    checksumSha256: 'a94d1e2b8f7044c2e19a7c3f01b4209e',
    summary:
      'Pierwszy w historii systematyczny katalog biblioteczny i bibliografia krytyczna w 120 zwojach, porządkująca działy retoryki, prawa, epiki, tragedii, komedii, historii, medycyny, matematyki i nauk przyrodniczych.',
    excerpt:
      'Dział: Katalog główny Mouseionu · Struktura wpisu: biogram autora, incipit dzieła, liczba wersów (stichometria) oraz weryfikacja autentyczności egzemplarza na podstawie zwojów królewskich.',
  },
  {
    id: 'alex-eratosthenes',
    catalogCode: 'GEO-002',
    title: 'O pomiarze Ziemi & Geographika',
    author: 'Eratostenes z Cyreny (III bibliotekarz Aleksandrii)',
    era: 'ok. 240 p.n.e.',
    category: 'geography',
    historicalStatus: 'Zachowane we fragmentach / palimpseście',
    scrollCount: 3,
    checksumSha256: '7c2e9f04b18d52aa60319fe4b8c321d0',
    summary:
      'Geometryczny pomiar obwodu Ziemi z dokładnością ok. 1–2% przy użyciu różnicy kąta padania promieni słonecznych w Syene i Aleksandrii podczas przesilenia letniego (1/50 pełnego okręgu = 7,2°).',
    excerpt:
      'W dniu przesilenia letniego w Syene słońce oświetla dno głębokiej studni (0°), podczas gdy w Aleksandrii gnomon rzuca cień o kącie 1/50 okręgu. Przy odległości 5000 stadiów obwód globu wynosi 250 000–252 000 stadiów.',
  },
  {
    id: 'alex-euclid',
    catalogCode: 'MATH-003',
    title: 'Elementy (Stoicheia · Księgi I–XIII)',
    author: 'Euklides z Aleksandrii',
    era: 'ok. 300 p.n.e.',
    category: 'mathematics',
    historicalStatus: 'Zachowane w całości',
    scrollCount: 13,
    checksumSha256: '3f10b7d8e44c2109fa5e88c271b94e61',
    summary:
      'Aksjomatyczny fundament geometrii płaskiej, teorii liczb (w tym dowód nieskończoności liczb pierwszych i algorytm Euklidesa) oraz geometrii brył platońskich.',
    excerpt:
      'Twierdzenie IX.20: Liczb pierwszych jest więcej niż jakikolwiek zadany skończony zbiór liczb pierwszych. Dowód nie wprost przez iloczyn zbioru powiększony o jedność.',
  },
  {
    id: 'alex-archimedes',
    catalogCode: 'MECH-004',
    title: 'Metoda twierdzeń mechanicznych (list do Eratostenesa)',
    author: 'Archimedes z Syrakuz (korespondencja z Aleksandrią)',
    era: 'ok. 225 p.n.e.',
    category: 'mathematics',
    historicalStatus: 'Zachowane we fragmentach / palimpseście',
    scrollCount: 1,
    checksumSha256: '8b61f2d9c04e7715a93d4c20f88e12b7',
    summary:
      'Przełomowa metoda wykorzystująca pojęcie nieskończenie cienkich przekrojów i równowagi dźwigni — bezpośredni prekursor rachunku całkowego o 1800 lat przed Newtonem i Leibnizem.',
    excerpt:
      'Archimedes pozdrawia Eratostenesa: przesyłam Ci opis pewnej metody, za pomocą której można badać zagadnienia matematyczne za pomocą mechaniki, zanim przedstawi się ścisły dowód geometryczny.',
  },
  {
    id: 'alex-aristarchus',
    catalogCode: 'ASTRO-005',
    title: 'O rozmiarach i odległościach Słońca i Księżyca (+ hipoteza heliocentryczna)',
    author: 'Arystarch z Samos',
    era: 'ok. 280–250 p.n.e.',
    category: 'astronomy',
    historicalStatus: 'Zachowane we fragmentach / palimpseście',
    scrollCount: 2,
    checksumSha256: '5d84a91e3b20f6c17e9a2b4401c8e73a',
    summary:
      'Pierwszy znany w historii matematycznie sformułowany model heliocentryczny (poświadczony przez Archimedesa w „Liczeniu piasku”) oraz trygonometryczne oszacowanie proporcji Układu Słonecznego.',
    excerpt:
      'Gwiazdy stałe i Słońce pozostają nieruchome, Ziemia zaś krąży wokół Słońca po okręgu, przy czym Słońce znajduje się w środku jej orbity — relacja Archimedesa o traktacie Arystarcha.',
  },
  {
    id: 'alex-hero',
    catalogCode: 'ENG-006',
    title: 'Pneumatica & Automata (Bania Herona / eolipila)',
    author: 'Heron z Aleksandrii',
    era: 'ok. I w. n.e. (tradycja szkoły aleksandryjskiej)',
    category: 'engineering',
    historicalStatus: 'Zachowane w całości',
    scrollCount: 2,
    checksumSha256: 'c420e9b71a6f338d5b10f4c2a87e91d4',
    summary:
      'Katalog ponad 70 urządzeń pneumatycznych, hydraulicznych i mechanicznych: pierwsza udokumentowana turbina parowa (eolipila), automatyczne drzwi świątynne, wiatrak organowy i programowalne automaty sznurkowe.',
    excerpt:
      'Konstrukcja eolipili: kocioł ogrzewany od spodu dostarcza parę przez dwa wygięte przewody do obrotowej kuli z przeciwnie skierowanymi dyszami, wywołując ciągły ruch obrotowy.',
  },
  {
    id: 'alex-hypatia',
    catalogCode: 'PHIL-007',
    title: 'Komentarze do Arytmetyki Diofantosa i Stożkowych Apoloniusza',
    author: 'Hypatia z Aleksandrii',
    era: 'ok. 390–415 n.e.',
    category: 'philosophy',
    historicalStatus: 'Poświadczone historycznie (zaginione)',
    scrollCount: 13,
    checksumSha256: 'f193d4c8b20e61a57c8d30f4e1a2b96c',
    summary:
      'Późnoantyczna tradycja szkoły aleksandryjskiej: komentarze algebraiczne do równań diofantycznych, krzywych stożkowych oraz budowa astrolabium płaskiego i areometru (poświadczone w listach Synezjusza z Cyreny).',
    excerpt:
      'Zachowane świadectwa listów Synezjusza opisują precyzyjne przyrządy astronomiczne i hydroskop skonstruowane w aleksandryjskim warsztacie Hypatii.',
  },
];

export function createInitialAlexandriaArchiveState(
  _nowIso = new Date().toISOString()
): AlexandriaArchiveState {
  return {
    simulationLabel:
      'Symulacja Sci-Fi Transmisji Czasoprzestrzennej · Zweryfikowana Rekonstrukcja Historyczna',
    targetEpoch: '48 p.n.e. · Mouseion i Wielka Biblioteka Aleksandryjska (przed pożarem w porcie)',
    spacetimeCarrier: 'Symulowany tunel chronometryczny 1280.00 THz · Moduł Ziemia (EARTH-MOD-01)',
    downloaded: false,
    lastTransmissionAt: null,
    totalScrollsIndexed: 0,
    manifestPath: 'data/alexandria_archive_bundle.json',
    transmissionLog: [],
    documents: [],
  };
}

export function buildAlexandriaArchiveWidget(
  archive: AlexandriaArchiveState
): ChatRichWidget {
  return {
    id: `w-alexandria-${Date.now().toString(36)}`,
    kind: 'archive-reader',
    title: 'Archiwum Biblioteki Aleksandryjskiej (7 udokumentowanych dzieł)',
    subtitle: `${archive.targetEpoch} · ${archive.totalScrollsIndexed} zwojów skatalogowanych`,
    provenanceNotice:
      'Tryb kreatywny sci-fi: transmisja czasoprzestrzenna jest elementem symulacji aplikacji; opisy dzieł i uczonych opierają się na rzeczywistych, udokumentowanych źródłach historycznych.',
    documents: archive.documents.map((doc) => ({
      id: doc.id,
      catalogCode: doc.catalogCode,
      title: doc.title,
      author: doc.author,
      era: doc.era,
      category: doc.category,
      historicalStatus: doc.historicalStatus,
      excerpt: doc.excerpt,
      summary: doc.summary,
    })),
  };
}

export function executeAlexandriaSpacetimeDownload(
  state: VmTransmissionState,
  nowIso = new Date().toISOString()
): { state: VmTransmissionState; archive: AlexandriaArchiveState; widget: ChatRichWidget } {
  const totalScrolls = ALEXANDRIA_HISTORICAL_DOCUMENTS.reduce(
    (sum, doc) => sum + doc.scrollCount,
    0
  );

  const archive: AlexandriaArchiveState = {
    simulationLabel:
      'Symulacja Sci-Fi Transmisji Czasoprzestrzennej · Zweryfikowana Rekonstrukcja Historyczna',
    targetEpoch: '48 p.n.e. · Mouseion i Wielka Biblioteka Aleksandryjska (przed pożarem w porcie)',
    spacetimeCarrier: 'Symulowany tunel chronometryczny 1280.00 THz · Moduł Ziemia (EARTH-MOD-01)',
    downloaded: true,
    lastTransmissionAt: nowIso,
    totalScrollsIndexed: totalScrolls,
    manifestPath: 'data/alexandria_archive_bundle.json',
    transmissionLog: [
      `[${nowIso}] [SYMULACJA SCI-FI] Otwarto kanał czasoprzestrzenny z Modułu Ziemia (EARTH-MOD-01) -> koordynaty 31.2001°N, 29.9187°E (48 p.n.e.).`,
      `[${nowIso}] Zindeksowano 7 kluczowych dzieł szkoły aleksandryjskiej (${totalScrolls} zwojów historycznych) z jawnym oznaczeniem statusu zachowania.`,
      `[${nowIso}] Zapisano zweryfikowany pakiet archiwalny w data/alexandria_archive_bundle.json i udostępniono w interaktywnym czytniku Czatu Nikoli.`,
    ],
    documents: ALEXANDRIA_HISTORICAL_DOCUMENTS,
  };

  const widget = buildAlexandriaArchiveWidget(archive);

  const nextState: VmTransmissionState = {
    ...state,
    lastSyncedAt: nowIso,
    alexandriaArchive: archive,
    eventLog: [
      {
        id: `log-alex-${Date.now().toString(36)}`,
        ts: nowIso,
        level: 'info' as const,
        category: 'sync' as const,
        message: `[Symulacja Czasoprzestrzenna · Aleksandria 48 p.n.e.] Pobrano i skatalogowano 7 udokumentowanych dzieł (${totalScrolls} zwojów) -> data/alexandria_archive_bundle.json.`,
      },
      ...state.eventLog,
    ].slice(0, 100),
  };

  return { state: nextState, archive, widget };
}
