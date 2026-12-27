/**
 * survival.js — Jejak Nusantara: Ekspedisi Gunung
 * Camping tent/stove ('T'), Radio HT ('H'), and Auto-Save to LocalStorage.
 */
window.JN_Survival = (function () {
  const SAVE_KEY = 'jejak_nusantara_save_v1';

  function saveProgress(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        updatedAt: Date.now(),
        questStep: data.questStep,
        ecoScore: data.ecoScore,
        mapId: data.mapId,
        completedAll: data.completedAll
      }));
    } catch (_) {}
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function formatRangerRadio(weatherLabel, mdpl, tempC) {
    if (weatherLabel.includes('Hujan')) {
      return `📻 Ranger: "Posisi ${mdpl} MDPL hujan rintik & licin. Aktifkan Trekking Pole [Q] dan dirikan tenda [T] bila perlu."`;
    }
    if (weatherLabel.includes('Kabut')) {
      return `📻 Ranger: "Waspada kabut tebal di sekitar ${mdpl} MDPL. Pantau Peta Topografi [M] atau gunakan Flare [G]."`;
    }
    if (tempC < 10) {
      return `📻 Ranger: "Suhu puncak sekitar ${Math.round(tempC)}°C. Pastikan minum kopi hangat [2] atau masak di tenda [T]!"`;
    }
    return `📻 Ranger: "Cuaca ${weatherLabel} di ${mdpl} MDPL. Jalur aman terkendali, selamat mendaki!"`;
  }

  return { saveProgress, loadProgress, formatRangerRadio };
})();
