/**
 * npcs.js — Jejak Nusantara: Ekspedisi Gunung
 * Shared greetings & dynamic trail event text library.
 */
window.JN_NPCs = (function () {
  const GREETINGS = [
    'Semangat bang, puncak dikit lagi!',
    'Hati-hati jalur pasir licin!',
    'Aktifkan Trekking Pole [Q] kalau nanjak curam.',
    'Pemandangan Nusantara keren banget!',
    'Salam lestari! Jangan tinggalkan sampah ya.',
    'Kalau capek, pasang tenda [T] buat istirahat!'
  ];

  function randomGreeting() {
    return GREETINGS[Math.floor(Math.random() * GREETINGS.length)];
  }

  return { GREETINGS, randomGreeting };
})();
