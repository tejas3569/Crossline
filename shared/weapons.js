export const WEAPONS = {
  rifle: {
    id: 'rifle',
    slot: 1,
    name: 'VEX-47',
    type: 'auto',
    damage: 24,
    headshotMult: 2.25, // 54 headshot dmg
    fireInterval: 0.105, // ~9.5 RPS
    magSize: 30,
    reserveAmmo: 150,
    reloadTime: 1.45,
    range: 180,
    hipSpread: 0.018,
    adsSpread: 0.004,
    moveSpreadBonus: 0.022,
    recoilPitch: 0.024,
    recoilYaw: 0.011,
    recoilRecover: 9.5,
    adsFov: 54,
    adsSpeed: 12,
    tracerColor: 0xffd27a,
    tracerWidth: 0.04,
    moveSpeedMult: 1.0,
    muzzleOffset: { x: 0.24, y: -0.18, z: -0.92 },
  },
  sniper: {
    id: 'sniper',
    slot: 2,
    name: 'KESTREL-9',
    type: 'semi',
    damage: 85,
    headshotMult: 2.3, // 195 headshot dmg (instant kill)
    fireInterval: 0.92,
    magSize: 5,
    reserveAmmo: 30,
    reloadTime: 2.0,
    range: 260,
    hipSpread: 0.048,
    adsSpread: 0.0008,
    moveSpreadBonus: 0.032,
    recoilPitch: 0.072,
    recoilYaw: 0.014,
    recoilRecover: 6.2,
    adsFov: 20,
    adsSpeed: 10,
    tracerColor: 0xffe9b0,
    tracerWidth: 0.065,
    moveSpeedMult: 0.93,
    isScope: true,
    muzzleOffset: { x: 0.22, y: -0.16, z: -1.18 },
  },
};

export const WEAPON_ORDER = ['rifle', 'sniper'];

export function getWeapon(id) {
  return WEAPONS[id] || WEAPONS.rifle;
}
