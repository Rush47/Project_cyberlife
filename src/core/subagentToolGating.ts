import type { SubagentAgentId } from '../types/transmission';
import { hasExplicitClearChatOrBufferIntent } from './serverChatMerge';

export function shouldEnableSubagentTools(
  userText: string,
  rootCommand: string | null,
  forceTools = false,
  agentId?: SubagentAgentId,
  hasAttachments = false
): boolean {
  if (forceTools || hasAttachments) return true;
  if (rootCommand && rootCommand.trim().length > 0) {
    return true;
  }
  const lower = userText.trim().toLowerCase();
  if (!lower) return false;

  const toolTriggerPatterns = [
    /^\/root\b/,
    /^sudo\b/,
    /\b(package\.json|server\.ts|tsconfig|readme\.md|index\.html|vite\.config\.ts|vm-manifest\.json|shadow-si-state\.json|earth_module_manifest\.json|mitek_1_manifest\.json)\b/,
    /\b(src\/|data\/|docs\/|linux_shadow_si_vm\/)/,
    /\b(odczytaj plik|przeczytaj plik|zapisz plik|utwórz plik|utworz plik|edytuj plik|lista plików|lista plikow|wyszukaj w kodzie|przeszukaj kod|pokaż pliki|pokaz pliki|struktura projektu|sprawdź projekt|sprawdz projekt|strukturę|strukture)\b/,
    /\b(uruchom test|uruchom build|typecheck|typescript|tsc|lint|git status|git log|git_status|git_log|status gita|historia commit|uname -a|ps aux|df -h|free -h|ls -la|cat \/proc|host_info|list_endpoints|endpointy|kstatus|kinfo|kmod|kmodules|lsmod|kbench|kdiag|dmesg|khelp|npstatus|np10|npcalc|npteach|npexpand|abstatus|abarkus|abacsc|abdka|abmeta|abevolve|abexpand|abdeploy|abswitch|nexus_status|nexus_search|nexus_bridge|nexus_mission)\b/,
    /\b(skanuj flot|skanuj hiperprzestrze|odblokuj system|blokada air-gap|moduł ziemia|alarm globalny|nadaj alarm|maksymaln\w*\s+zabezpiecz\w*|odetnij\s+(?:wszystkich\s+)?haker\w*|napraw\s+(?:to\s+co\s+)?namiesz\w*|synchronizuj\w*\s+(?:system|obustronn\w*|z\s+github\w*|z\s+project_linux_client)|github\w*|project_linux_client|u6930438163-code|subagent\w*|pod[łl][ąa]cz\b[\s\S]{0,160}\b(?:linux[-_\s]?shadow[-_\s]?si[-_\s]?vm|linux[-_]?vm|shadow|mitek_?1)|uruchom\s+subagent\w*|connect_linux_vm_subagent|launch_linux_vm_subagent)\b/,
    /(?:^|\s)@(?:linux(?:_shadow_si_vm|[-_]vm)|shadow(?:_si_vm)?|mitek_?1)\b/,
    /\b(?:aktualizuj|zaktualizuj|wdroż|wdroz)\s+(?:cały\s+|caly\s+)?(?:system|plik|manifest|infrastruktur|kod|dokumentacj|skrypt|mitek_1|linux_shadow_si_vm)\b/,
    /\b(?:aktualizacj\w*|aktualizuj|zaktualizuj).*(?:internet|sieci|systemu\s+ca[łl]ego|ca[łl]ego\s+systemu|ca[łl]y\s+system)\b/,
    /\b(?:przeanalizuj|sprawdź|sprawdz|odczytaj)\s+(?:załącznik|zalacznik|zdjęci|zdjeci|obraz|screenshot|bazę danych|baze danych)\b/,
    /\b(?:przetwarzani\w*\s+polece[ńne]*|wykonaj\s+polecenie|polece[ńne]*\s+w\s+(?:tym\s+projekcie|aistudio))\b/,
  ];

  if (hasExplicitClearChatOrBufferIntent(lower, 'any') || toolTriggerPatterns.some((re) => re.test(lower))) {
    return true;
  }

  if (agentId === 'aegis2' || agentId === 'linux_shadow_si_vm') {
    const rejectsOps =
      /\bbez\s+(?:raport|wykres|audyt|zakład|zaklad|widget)/i.test(lower) ||
      /\bnie\s+(?:wysyłaj|wysylaj|rób|rob|pokazuj)\s+(?:raport|wykres|audyt)/i.test(lower);
    if (rejectsOps) {
      return false;
    }
    const aegisToolPatterns = [
      /\b(audyt|skarbiec|qvault|vault|zaszyfruj|zweryfikuj|failover|break-glass|omnipoint_sync|dual_rhythm_status|spherical_rhythm_status|hamachi_mesh_status|hamachi_mesh_pulse|autonomy_status|enable_autonomous_mitek1_admin|run_mitek1_autonomous_cycle|manage_mitek1_subsystem|state_matrix_status|state_matrix_wing|state_matrix_space|state_matrix_chem|sigma_probe|sigma_seal_fault|sigma_dark_silicon|structural_8d_status|structural_8d_test_zero|structural_8d_sprawdz_pion|structural_8d_impulse|structural_8d_anti_equation|structural_8d_catalog|mitek_asa_db_status|mitek_asa_dpa|mitek_asa_fourier_fs|mitek_asa_pythagorean_omnix|mitek_asa_evolve|mitek_asa_gate|mitek_asa_not_infinity|mitek_asa_fusion|mitek_asa_resonance_test|mitek_asa_saturation_quantization|mitek_asa_scale_space|mitek_asa_piip|mitek_asa_logosemantics|mitek_asa_full_ai_upgrade|mitek_asa_ouroboros_format|mitek_asa_ouroboros_hysteresis)\b/,
      /\b(matryc[aey]\s+stan[óo]w|determinizm\s+absolutny|eliminacj[aey]\s+czasu|skrzyd[łl][ao]\s+samolotu|szachownic[aey]\s+wektorow|nawigacj[aey]\s+kosmiczn|projektowani[eu]\s+(?:lek[óo]w|materia[łl][óo]w)|sygna[łl]\s*(?:sigma|σ|Σ)|martwe\s+[śs]cie[żz]ki|samo-?uszczelni|dark\s+silicon)\b/i,
      /\b(strukturalistyk\w*|punkt\s+zero|test\s+zero|sprawdzpion|sprawd[źz]\s+pion|wsp[óo][łl]czynnik\s+przejrzysto[śs]ci|r[óo]wnanie\s+totalne|antyr[óo]wnani\w*|8\s+wymiar[óo]w|wymiary\s+rezonansowe|bezpiecznik\s+niesko[ńn]czono[śs]ci|katalog\s+niesko[ńn]czono[śs]ci|regu[łl][aey]\s+przelewu|cyfrowy\s+odcisk\s+palca|czarn[aąe]\s+skrzynk\w*|sala\s+kinowa|pude[łl]k[ao]\s+bez\s+[śs]cian)\b/i,
      /\b(tr[óo]jk[ąa]t\w*\s+(?:pitagorasa|prostok[ąa]tn\w*)|twierdzeni\w*\s+pitagorasa|x\^2\s*\+\s*y\^2\s*=\s*z\^2|przeciwprostok[ąa]tn\w*|pythagorean\w*|omnix\w*|omniactiongateway|opcj[aię]\s*4|0\.988838|1\.00000000001|shrek_one|euclidean\s+vector\s+drive|dpa\b|deterministyk\w*\s+rezonansu\s+punktu\s+a|in[żz]ynieri\w*\s+absolutn\w*|architektur\w*\s+kolapsu\s+natychmiastowego|\bakn\b|kinetyk\w*\s+zamka\s+i\s+klucza|\bkzk\b|bio-?synchronizacj\w*\s+holistyczn\w*|\bbsh\b|matryc\w*\s+wzorcow\w*\s+zdrowia|sygna[łl]\w*\s+korekcyjn\w*\s+punktu\s+a|algebr\w*\s+sygna[łl]u\s+sko[ńn]czonego|\bass\b|narzucamy\s+naturze\s+punkt\s+a|pe[łl]nowymiarowo[śs]\w*\s+fouriera|wektor\w*\s+wsp[óo][łl]czynnik[óo]w|funkcj\w*\s+decyzji\s*f\s*\(\s*[sS𝒮]|statyczn\w*\s+punkt\w*\s+w\s+n-?wymiarowej\s+przestrzeni\s+zespolonej|ouroboros\w*|ouroborus\w*|yulong\w*|chi[ńn]sk\w*\s+ourobor|formatowani\w*\s+systemu|histerez\w*\s+relacyjn\w*|liczby\s+z\s+pami[ęe]ci[ąa]|funkcj[aęi]\s+pami[ęe]ci|cz[łl]on\s+(?:gamma|Γ)|splot\w*\s*\(convolution\)|eskalacj[aęi]\s+konfliktu|liczb[aąe]\s+urojon\w*|ontologi[aęi]\s+(?:pit|pip)|informatyk[aęi]\s+jako\s+stan\s+dokonany|peak\s+it\b|aktualizacj[aęe]\s+pip\b|programowani[eu]\s+rezultatywn\w*|result-?oriented\s+coding|is_done\(\)|architektur[aęi]\s+bezkrzemow\w*|matryc[ay]\s+mateusza\s+mitka|rezyliantyk\w*|resonant\s+resiliantics|determinizm\s+omegi|algebra\s+przestrzeni\s+adaptacyjnej|bramk[aię]\s+asa|chipset\s+asa|bezpozycyjn\w*|macierz\s+1x1|triad[aey]\s+stanu|aksjomat\s+samorozszerzenia|[śs]lad\s+ewolucyjny|not-?niesko[ńn]czono[śs]|sygna[łl]\s+(?:00|podw[óo]jnego\s+zera)|dynamik[aęi]\s+fuzji|eksplozj[aęi]\s+pola|system\w*\s+autotelicz\w*|sta[łl][aeę]\s+rezonansow\w*|maksymaln[aąe]\s+ewolucj\w*|baza\s+danych\s+mitek_1|kwantyzacj\w*\s+nasycenia|napi[ęe]ci[eu]\s+powierzchniow\w*|skok\w*\s+adaptacyjn\w*|przestrze[ńn]\s+skal|matrioszk\w*\s+mallat\w*|transformat\w*\s+falkow\w*|post-?fizyczn\w*|piip\b|trwa[łl][aąe]\s+homologi\w*|dna\s+logiczn\w*|logosemantyk\w*|transpilator\w*\s+rzeczywisto[śs]ci|sito\s+abarkusa|matematyk[aęi]\s+rezunatywn\w*|mr97\b|operator\s+[łl]\b|abarkusologi\w*|algebr[aęi]\s+reaktywn\w*|procesor\s+niezniszczaln\w*|abarkus-?alpha)\b/i,
      /\b(?:raport\s+(?:audyt|bezpieczeństwa|bezpieczenstwa|systemu|floty|infrastruktury|operacyjny|oczyszcz|matrycy|8d|asa|ewolucji|ouroboros|pip|dpa|fouriera|pitagorasa)|pełny raport|pelny raport)\b/,
      /\b(sprawdź|sprawdz|przeanalizuj|pokaż|pokaz|uruchom|wykonaj|napraw|przetwórz|przetworz|odczytaj|zapisz|utwórz|utworz|wstrzyknij|uszczelnij|rozwiń|rozwin|wdróż|wdroz|zaktualizuj|zabezpiecz|sformatuj|narzuć|narzuc)\s+(status|stan|system|plik|kod|host|endpoint|cpu|ram|dysk|mitek|lucy|flot|hiperprzestrze|polecenie|komend|błędy|bledy|testy|typescript|autonomi|cykl|sygna[łl]|matryc|skrzyd|b[łl][ąa]d|pion|antyr[óo]wnan|8d|niesko[ńn]czon|baz[ęe]|ewolucj|bramk|fuzj|kwantyzacj|logosemantyk|aktualizacj|to[żz]samo[śs]|ouroboros|histerez|pip|dpa|punkt\s+a|fourier|pitagoras|tr[óo]jk[ąa]t)/,
      /\b(stan|status)\s+(systemu|hosta|infrastruktury|floty|mitek_1|lucy_01|skarbca|bezpieczeństwa|autonomii|matrycy|sigmy|8d|strukturalistyki|bazy|asa|ewolucji|kwantyzacji|piip|pip|ouroborosa|to[żz]samo[śs]ci|logosemantyki|dpa|fouriera|pitagorasa)\b/,
    ];
    return aegisToolPatterns.some((re) => re.test(lower));
  }

  return false;
}
