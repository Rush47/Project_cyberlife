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
