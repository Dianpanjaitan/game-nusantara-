/**
 * player.js — Jejak Nusantara: Ekspedisi Gunung
 * Pack weight physics, stealth crouch, trekking pole ('Q'), and safe reset ('R').
 */
window.JN_Player = (function () {
  function calculatePackWeightKg(inv) {
    const baseGear = 6.0; // tent, sleeping bag, clothes, camera
    const waterKg = (inv.water || 0) * 1.0;
    const coffeeKg = (inv.coffee || 0) * 0.5;
    const flareKg = (inv.flare || 0) * 0.4;
    return Number((baseGear + waterKg + coffeeKg + flareKg).toFixed(1));
  }

  function getWeightModifiers(weightKg) {
    const overload = Math.max(0, weightKg - 7.5);
    return {
      speedMul: Math.max(0.72, 1.0 - overload * 0.025),
      staminaDrainMul: 1.0 + overload * 0.06
    };
  }

  function getSafeResetPosition(currentMap, activeTrailSamples, getTerrainHeight) {
    if (activeTrailSamples && activeTrailSamples.length > 0) {
      const s = activeTrailSamples[0];
      return { x: s.x, y: getTerrainHeight(s.x, s.z), z: s.z };
    }
    return {
      x: currentMap.spawn.x,
      y: getTerrainHeight(currentMap.spawn.x, currentMap.spawn.z),
      z: currentMap.spawn.z
    };
  }

  return { calculatePackWeightKg, getWeightModifiers, getSafeResetPosition };
})();
