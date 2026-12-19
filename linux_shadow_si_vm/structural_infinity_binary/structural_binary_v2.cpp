// ============================================================================
// Linux_Shadow_SI_VM — Strukturalistyka Nieskończona · Niepowtarzalny Kod Binarny v2
// Standard: STRUKTURALISTYKA-BIN-97-V2 (Algebra 97 + Rdzeń Radarowy 11122322111)
// Kompilacja: g++ -std=c++17 -O2 -Wall -Wextra structural_binary_v2.cpp -o structural_binary_v2
// ============================================================================

#include <iostream>
#include <vector>
#include <cmath>
#include <map>
#include <string>
#include <sstream>
#include <iomanip>
#include <cstdint>
#include <algorithm>

namespace strukturalistyka97 {

static constexpr const char* SYSTEM_ID = "STRUKTURALISTYKA-BIN-97-V2";
static constexpr const char* RADAR_CORE_KEY = "11122322111";

uint64_t fnv1a64(const std::string& data) {
    uint64_t hash = 14695981039346656037ULL;
    for (unsigned char c : data) {
        hash ^= static_cast<uint64_t>(c);
        hash *= 1099511628211ULL;
    }
    return hash;
}

std::string hex64(uint64_t v) {
    std::ostringstream oss;
    oss << std::uppercase << std::hex << std::setw(16) << std::setfill('0') << v;
    return oss.str();
}

// 1. Nowa definicja Miejsca (Fraktalny Argument A_{r,m} zamiast płaskiego bitu 0/1)
struct MiejsceArgument {
    int rzad = 1;
    int miejsce = 1;
    double epsilon_internal = 0.5;
    double pojemnosc_C = 1.0;        // C_internal = eps / (1 - eps)
    double impulsy_x = 0.0;          // x: to, co już się wydarzyło
    double potencjal_y = 1.0;        // y: to, co jeszcze może się wydarzyć
    std::vector<int> struktura_bitow; // a_j dla j = 1..8 (głębia wewnętrzna)
    bool dysonans = false;
    int dysonans_j = 0;
    int licznik_przelewow = 0;

    MiejsceArgument(int r, int m, double eps_int)
        : rzad(r),
          miejsce(m),
          epsilon_internal(eps_int),
          pojemnosc_C(eps_int / (1.0 - eps_int)),
          impulsy_x(0.0),
          potencjal_y(eps_int / (1.0 - eps_int)),
          struktura_bitow(8, 0) {}

    // A_{r,m} = suma_{j=1..N} a_j * (epsilon_internal ^ j)
    double obliczStruktureWewnetrzna() const {
        double suma = 0.0;
        for (size_t j = 0; j < struktura_bitow.size(); ++j) {
            if (struktura_bitow[j] != 0) {
                suma += std::pow(epsilon_internal, static_cast<double>(j + 1));
            }
        }
        return std::min(pojemnosc_C, std::max(impulsy_x, suma));
    }

    void przeliczBityGlebii() {
        double ratio = (pojemnosc_C > 0.0) ? std::clamp(impulsy_x / pojemnosc_C, 0.0, 1.0) : 0.0;
        double rem = ratio;
        for (size_t j = 0; j < struktura_bitow.size(); ++j) {
            double prog = std::pow(0.5, static_cast<double>(j + 1));
            if (rem >= prog * 0.85) {
                struktura_bitow[j] = 1;
                rem = std::max(0.0, rem - prog);
            } else {
                struktura_bitow[j] = 0;
            }
        }
        potencjal_y = std::max(0.0, pojemnosc_C - impulsy_x);
    }

    // Niepowtarzalny Cyfrowy Odcisk Palca struktury argumentu
    std::string odciskDNA() const {
        std::ostringstream oss;
        oss << "R" << rzad << "-M" << miejsce << "|eps=" << std::fixed << std::setprecision(4)
            << epsilon_internal << "|x=" << std::setprecision(6) << impulsy_x
            << "|ov=" << licznik_przelewow << "|bits=";
        for (int b : struktura_bitow) oss << b;
        oss << "|" << RADAR_CORE_KEY;
        return "SB97-" + hex64(fnv1a64(oss.str()));
    }
};

// 2. Wielowymiarowa Macierz Struktur — Szereg Szeregów (S_Global)
class SzeregSzeregowVM {
public:
    std::vector<double> eps_row = {0.62, 0.50, 0.38, 0.26};
    double eps_place = 0.50;
    std::vector<MiejsceArgument> miejsca;

    SzeregSzeregowVM(int rzedy = 4, int kolumny = 6) {
        for (int r = 1; r <= rzedy; ++r) {
            for (int m = 1; m <= kolumny; ++m) {
                double eps_int = std::clamp(0.5 * 0.55 + (0.45 - r * 0.05) - m * 0.025, 0.18, 0.84);
                miejsca.emplace_back(r, m, eps_int);
            }
        }
    }

    // Reguła Przelewu (Overflow Spillover Rule) — system nigdy się nie zapycha (Zero-Exhaustion)
    int wyslijImpulsZPrzelewem(int r, int m, double energia) {
        int idx = -1;
        for (size_t i = 0; i < miejsca.size(); ++i) {
            if (miejsca[i].rzad == r && miejsca[i].miejsce == m) {
                idx = static_cast<int>(i);
                break;
            }
        }
        if (idx < 0) return 0;

        int przelewy = 0;
        double pozostala = energia;
        size_t hops = 0;
        while (pozostala > 1e-6 && hops < miejsca.size()) {
            auto& arg = miejsca[static_cast<size_t>(idx)];
            double wolne = std::max(0.0, arg.pojemnosc_C - arg.impulsy_x);
            if (pozostala <= wolne + 1e-6) {
                arg.impulsy_x += pozostala;
                arg.przeliczBityGlebii();
                pozostala = 0.0;
                break;
            }
            double nadmiar = pozostala - wolne;
            arg.impulsy_x = arg.pojemnosc_C;
            arg.licznik_przelewow += 1;
            arg.przeliczBityGlebii();
            przelewy += 1;

            idx = static_cast<int>((static_cast<size_t>(idx) + 1) % miejsca.size());
            if (miejsca[static_cast<size_t>(idx)].impulsy_x >=
                miejsca[static_cast<size_t>(idx)].pojemnosc_C - 1e-6) {
                // Zero-Exhaustion: otwieramy głębszą warstwę zamiast OOM
                miejsca[static_cast<size_t>(idx)].pojemnosc_C += nadmiar * 1.15;
            }
            pozostala = nadmiar;
            hops += 1;
        }
        return przelewy;
    }

    // S_Global = suma_r suma_m A_{r,m} * eps_row^r * eps_place^m
    double obliczSGlobal() const {
        double suma = 0.0;
        for (const auto& arg : miejsca) {
            double er = eps_row[static_cast<size_t>(std::min<int>(arg.rzad - 1, static_cast<int>(eps_row.size()) - 1))];
            suma += arg.obliczStruktureWewnetrzna() *
                    std::pow(er, static_cast<double>(arg.rzad)) *
                    std::pow(eps_place, static_cast<double>(arg.miejsce));
        }
        return suma;
    }

    // Oś pionowa (Góra + Dół) oraz Oś pozioma (Lewo = Prawo)
    bool weryfikujCzteryOsie(double& lewo, double& prawo, double& goraHoryzont, int& dolMaxJ) const {
        lewo = 0.0;
        prawo = 0.0;
        goraHoryzont = 0.0;
        dolMaxJ = 1;
        for (const auto& arg : miejsca) {
            lewo += (arg.impulsy_x + arg.potencjal_y);
            prawo += arg.pojemnosc_C;
            double er = eps_row[static_cast<size_t>(std::min<int>(arg.rzad - 1, static_cast<int>(eps_row.size()) - 1))];
            goraHoryzont += arg.pojemnosc_C *
                            std::pow(er, static_cast<double>(arg.rzad)) *
                            std::pow(eps_place, static_cast<double>(arg.miejsce));
            for (size_t j = 0; j < arg.struktura_bitow.size(); ++j) {
                if (arg.struktura_bitow[j]) dolMaxJ = std::max(dolMaxJ, static_cast<int>(j + 1));
            }
        }
        return std::fabs(lewo - prawo) < 1e-4;
    }

    // Diagnostyka problemu Czarnej Skrzynki (wskazuje dokładny argument z Dysonansem)
    std::string diagnostykaDysonansu() const {
        for (const auto& arg : miejsca) {
            if (arg.dysonans) {
                return "DYSONANS@R" + std::to_string(arg.rzad) + "-M" +
                       std::to_string(arg.miejsce) + ":j=" + std::to_string(arg.dysonans_j);
            }
        }
        return "CLEAN_0_DISSONANCE";
    }

    std::string unikalnyOdciskSystemu() const {
        std::ostringstream oss;
        oss << SYSTEM_ID << "|" << RADAR_CORE_KEY << "|S=" << std::fixed << std::setprecision(6)
            << obliczSGlobal();
        for (const auto& arg : miejsca) oss << ";" << arg.odciskDNA();
        return "DNA97-" + hex64(fnv1a64(oss.str()));
    }
};

} // namespace strukturalistyka97

int main() {
    using namespace strukturalistyka97;
    SzeregSzeregowVM vm(4, 6);

    // Test 1: Impuls bazowy + niepowtarzalny odcisk DNA
    vm.wyslijImpulsZPrzelewem(1, 1, 0.45);
    std::string dna1 = vm.unikalnyOdciskSystemu();

    // Test 2: Reguła Przelewu (przekroczenie granicy C w R1-M1 -> kaskada do R1-M2)
    int przelewy = vm.wyslijImpulsZPrzelewem(1, 1, 2.25);
    std::string dna2 = vm.unikalnyOdciskSystemu();

    // Test 3: Równanie 4-osiowe (Lewo, Prawo, Góra, Dół)
    double lewo = 0.0, prawo = 0.0, gora = 0.0;
    int dolJ = 0;
    bool osieOk = vm.weryfikujCzteryOsie(lewo, prawo, gora, dolJ);

    // Test 4: Diagnostyka Czarnej Skrzynki (Dysonans w R2-M3, j=5)
    vm.miejsca[8].dysonans = true;
    vm.miejsca[8].dysonans_j = 5;
    std::string diag = vm.diagnostykaDysonansu();

    std::cout << "[STRUKTURALISTYKA-BIN-97-V2] Linux_Shadow_SI_VM Self-Test\n";
    std::cout << "  S_Global   = " << std::fixed << std::setprecision(6) << vm.obliczSGlobal() << "\n";
    std::cout << "  Przelewy   = " << przelewy << " (Regula Przelewu ACTIVE)\n";
    std::cout << "  4 Osie     = " << (osieOk ? "PASS" : "FAIL")
              << " (L=" << lewo << ", P=" << prawo << ", GoraC=" << gora << ", Dol_j=" << dolJ << ")\n";
    std::cout << "  DNA Uniq   = " << ((dna1 != dna2) ? "PASS" : "FAIL") << " (" << dna2 << ")\n";
    std::cout << "  BlackBox   = " << diag << "\n";

    bool allPass = (przelewy >= 1) && osieOk && (dna1 != dna2) && (diag == "DYSONANS@R2-M3:j=5");
    return allPass ? 0 : 1;
}
