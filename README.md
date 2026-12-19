# Linux_shadow_signal 5.0 — Fortress (`Linux_Shadow_SI_VM 5.0`)

Klient transmisji na żywo i ufortyfikowane środowisko `Linux_Shadow_SI_VM 5.0` z serwerem WebSocket (`/ws/live-transmission`), mostkiem noVNC / RFB, drzewem integralności **Merkle SHA-512** dla wszystkich baz danych oraz ochroną opartą na standardach OWASP 2025.

## Funkcje
- **Fortress 5.0 (OWASP 2025 + Wszystkie Bazy)**: drzewo integralności Merkle SHA-512 obejmujące 8 logicznych baz federacyjnych oraz pliki JSON na dysku (`GET /api/fortress/v5/status`, `POST /api/fortress/v5/seal`), koperty `AES-256-GCM` z wiązaniem `AAD`, hashowanie `scrypt`, walidacja URL przeciw zapytaniom wewnętrznym, limit głębokości JSON i centralna obsługa błędów.
- **Transmisja na żywo (WebSocket + noVNC/RFB)**: interaktywny podgląd pulpitu `Linux_Shadow_SI_VM`, przekazywanie myszy i klawiatury, profile jakości, kontrola zasilania VM oraz wykres telemetrii w czasie rzeczywistym.
- **Konsola VM**: zsynchronizowana konsola `root@Linux_Shadow_SI_VM` działająca przez WebSocket.
- **Połączenie i obecność operatorów**: konfiguracja węzła docelowego, trybu transportu (`ws-native` lub zewnętrzny `ws://`/`wss://`) oraz lista aktywnych operatorów.
- **Zrzuty ekranu i dziennik zdarzeń**: zapisywanie klatek PNG oraz filtrowalny dziennik synchronizacji i zdarzeń.

## Uruchomienie
```bash
bun install --frozen-lockfile
npm run dev
```

## Testy i budowanie
```bash
npm test
npm run lint
npm run build
```

## Bezpieczeństwo dostępu zdalnego

Przed udostępnieniem aplikacji ustaw silny, losowy `SHADOW_ADMIN_TOKEN` w Secrets środowiska (nie w repozytorium). Zdalne API, sesja operatora oraz WebSocket wymagają uwierzytelnienia. W przeglądarce użyj formularza logowania. Dostęp bez tokena jest ograniczony do bezpośredniego, nieproxy'owanego localhost. Nie umieszczaj tokenów, historii rozmów ani prywatnych danych w publicznym GitHub. Audyt znanych podatności: `bun audit`.

## Czysta konfiguracja Cyberlife (bez resetowania danych)

Na nowej instalacji skopiuj `.env.example` do `.env` i załaduj go poleceniem
`node --env-file=.env --import tsx server.ts`. W istniejącej instalacji porównaj
wartości z szablonem i zmień tylko ustawienia: nie kasuj `data/`, katalogu
`SHADOW_RUNTIME_STATE_DIR`, bieżących sekretów ani historii Git. Starego klucza
`VAULT_MASTER_KEY` nie zmieniaj w ramach resetu konfiguracji.

- Dostęp lokalny: `HOST=127.0.0.1`. Zdalny: silny `SHADOW_ADMIN_TOKEN` w sekretach,
  HTTPS i dokładne `APP_URL`. Inne zaufane adresy przeglądarki wpisz jako pełne
  adresy HTTPS w `SHADOW_TRUSTED_ORIGINS`, oddzielone przecinkami. Jeśli używasz
  kontrolowanego reverse proxy, skonfiguruj jego źródłowy adres lub sieć w
  `SHADOW_TRUSTED_PROXIES`; same nagłówki przekazywania nie nadają zaufania.
- Wbudowany klient WebSocket używa protokołu sesji. Token w parametrze URL
  nie jest obsługiwany. Synchronizacja nie wykonuje poleceń zapisanych w historii.
- Synchronizacja zdalna celuje tylko w `Rush47/Project_cyberlife@main`. Token
  dodaj w sekretach hosta, nie w repozytorium. Tło jest domyślnie wyłączone.
  Nieudana weryfikacja zdalnego HEAD to nieudana synchronizacja, nie potwierdzenie.
- Lokalny MCP odróżnia pomiar hosta od migawki aplikacji. Jeśli zmieniono katalog
  stanu serwera, przekaż tę samą wartość `SHADOW_RUNTIME_STATE_DIR` do procesu MCP.
  Stan z dysku nie jest dowodem połączenia z odległą maszyną.
