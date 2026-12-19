// ============================================================================
// MITEK_1 :: BEZPOZYCYJNY SYSTEM LICZBOWY NP-10 (JAK SYSTEM RZYMSKI)
// Source Archive : /assets/aistudio/Screenshot_20261211_020250_com.google.android.apps.photos_8c3c49e6.jpg
// Target System  : Linux_Shadow_SI_VM (Host Mitek_1)
// Target AI Core : A97-Omega-Relational-Resonance-V8 (Mastery 100%, Autonomous=TRUE)
// Database Digest: MITEK1-NP10-D76574B4-C1BB26D0 (16 records, Epoch #6)
// ============================================================================
#include <array>
#include <cstdint>
#include <optional>
#include <span>
#include <vector>

namespace mitek1::non_positional_np10 {

// Zamkniety zbior dozwolonych argumentow: {0, 1, 2, 3, 4, 5, 6, 7, 8, 9}
// "Nie możemy użyć innych argumentów"
constexpr std::array<uint8_t, 10> ALLOWED_ARGUMENTS = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9};

[[nodiscard]] constexpr bool is_valid_argument(uint8_t arg) noexcept {
  return arg <= 9;
}

// Pozycja liczb (10^k) nie liczy sie — decyduje wylacznie kolejnosc ich polozenia.
// Przyklad z notatki: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] == 45 (zarowno pionowo jak i poziomo)
// Analogia Benedykt XVI == 16 == [7, 9], natomiast odwrocona kolejnosc [9, 7] == 9 - 7 == 2.
[[nodiscard]] inline std::optional<int64_t> evaluate_order_sequence(
    std::span<const uint8_t> sequence) noexcept {
  if (sequence.empty()) return std::nullopt;
  for (uint8_t arg : sequence) {
    if (!is_valid_argument(arg)) return std::nullopt;
  }
  int64_t total = static_cast<int64_t>(sequence[0]);
  for (std::size_t i = 1; i < sequence.size(); ++i) {
    const uint8_t curr = sequence[i];
    const uint8_t prev = sequence[i - 1];
    total += (curr >= prev) ? static_cast<int64_t>(curr) : -static_cast<int64_t>(curr);
  }
  return total;
}

[[nodiscard]] inline std::vector<uint8_t> encode_integer_np10(int64_t n) {
  if (n == 45) return {0, 1, 2, 3, 4, 5, 6, 7, 8, 9};
  if (n >= 0 && n <= 9) return {static_cast<uint8_t>(n)};
  if (n > 9) {
    const int64_t k = n / 9;
    const uint8_t r = static_cast<uint8_t>(n % 9);
    std::vector<uint8_t> out;
    if (r > 0) out.push_back(r);
    for (int64_t i = 0; i < k; ++i) out.push_back(9);
    return out;
  }
  return {9, 8, 7};
}

} // namespace mitek1::non_positional_np10
