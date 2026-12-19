# Project_cyberlife: audyt bezpieczeństwa i konfiguracji

Zakres: kod aplikacji, zależności npm utrwalone w `bun.lock`, konfiguracja GitHub
Actions i izolowane sprawdzenie lokalnego procesu. Stan wyjściowy: `f312992`.

## CVE i zależności

| Źródło | Zakres | Wynik |
| --- | --- | --- |
| Bun audit / npm Advisory API | 390 nazw pakietów, także pośrednie | 0 wykrytych podatności |
| OSV API | 393 unikalne pary pakiet–wersja z lockfile | 0 dopasowań |
| Zablokowana instalacja | Bun 1.5.0, `bun install --frozen-lockfile` | przeszła |

Nie zmieniono wersji aplikacyjnych bez potwierdzonego powodu bezpieczeństwa.
CI ma audyt zależności przy każdym uruchomieniu, przypiętą wersję Bun i akcje
przypięte do pełnych identyfikatorów commitów. Skan zależności nie obejmuje CVE
systemu operacyjnego, przeglądarki, obrazów VM ani usług zewnętrznych. Lokalne
ustalenia konfiguracji nie mają nadanych numerów CVE.

## Zmiany

- Bezpieczny szablon czystej instalacji; wskazówki do konfiguracji bez resetowania
  danych. Nie zmieniono GUI, zasobów graficznych ani algorytmów.
- API i WebSocket: kontrola dokładnych pochodzeń, jawne zaufanie reverse proxy,
  token sesji poza URL i brak jego odbijania w uzgodnionym protokole WebSocket.
- Osobno autoryzowany terminal pozostaje. Synchronizacja nie wykonuje zapisanych
  poleceń, także przy starcie procesu.
- Zdalna synchronizacja ma jeden stały cel: `Rush47/Project_cyberlife@main`.
  Webhook ignoruje zdarzenia spoza tej gałęzi/projektu. Brak potwierdzenia HEAD
  lub niekompletne drzewo oznaczają błąd. Brak automatycznego zakładania gałęzi
  lub repozytorium i brak syntetycznej historii „udanej synchronizacji”.
- Ograniczono podążanie za dowiązaniami przy kompletowaniu plików do synchronizacji.
  Lokalny plik stanu nie jest przeznaczony do wymiany ze zdalnym GitHubem.
- MCP stdio zostaje lokalny i tylko do odczytu. Ma limit rozmiaru wejścia,
  ograniczony odczyt migawki i jawnie odróżnia pomiar hosta od stanu z dysku.

## Cztery wcześniejsze commity

| Commit | Potwierdzona zmiana | Wynik przeglądu |
| --- | --- | --- |
| `7b3b7ab` | Domyślny cel Cyberlife, auto-sync wyłączony przy inicjalizacji | Ujednolicono rzeczywisty cel operacji i migrację ustawień. |
| `c3e78f0` | Filtrowanie środowiska procesu terminala i stały PATH | Zachowano; sprawdzenie izolacji na prawdziwym hoście pozostaje otwarte. |
| `8e9815f` | Odrzucenie części niepowiązanych źródeł WebSocket | Dodano ścisłe wiązanie źródła i poprawiono testy. |
| `f312992` | Cotygodniowe sprawdzanie aktualizacji przez Dependabot | Zachowano i dodano niezależny etap audytu CI. |

## Weryfikacja i pozostałe blokery

- TypeScript i build produkcyjny przeszły. Smoke test produkcyjnego wejścia WWW,
  autoryzacji API i WebSocket, odrzucenia obcego zdarzenia webhooka oraz realnego
  lokalnego pomiaru MCP przeszedł na odizolowanych danych testowych.
- Przed zmianami 343/353 testy przeszły; po zmianach 352/354. Dwa wcześniejsze
  błędy są nadal obecne: test uruchomienia polecenia przez subagenta oraz
  test ścieżki integracji VM z historycznym oczekiwaniem właściciela GitHub.
  Nie zmieniono ochrony wykonania poleceń, żeby uzyskać zielony wynik.
- Nie sprawdzono prawdziwego hosta/VM, AI Studio, produkcyjnego reverse proxy
  ani dwukierunkowej synchronizacji z danymi użytkownika. Nie resetowano
  działającego wdrożenia ani nie zmieniano jego sekretów. Przed wystawieniem
  aplikacji sprawdź konfigurację na docelowym hoście; `.env.example` i README
  opisują niezbędne ustawienia.
