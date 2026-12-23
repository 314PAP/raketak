// Career statistics, unlockable pilot badges, mobile haptics & touch preferences.
const CAREER_KEY = 'raketak_career_v1';

export const BADGE_DEFS = [
  { id: 'first_boss', title: 'První skalp', desc: 'Poraz prvního bosse' },
  { id: 'boss_3', title: 'Lovec titanů', desc: 'Poraz 3 bossy v jedné hře' },
  { id: 'wave_5', title: 'Hluboký průzkum', desc: 'Dosáhni 5. vlny' },
  { id: 'combo_6', title: 'Nezastavitelný', desc: 'Dosáhni komba ×6' },
  { id: 'near_5', title: 'Tanečník', desc: '5 těsných průletů v jedné hře' },
  { id: 'kills_100', title: 'Veterán sektoru', desc: 'Znič celkem 100 cílů' },
  { id: 'score_15k', title: 'Eso flotily', desc: 'Získej 15 000 bodů v jedné hře' },
  { id: 'level_5', title: 'Plná výzbroj', desc: 'Získej 5. úroveň zbraně' },
  { id: 'wave_10', title: 'Průkopník', desc: 'Dosáhni 10. vlny' },
  { id: 'wave_16', title: 'Dobyvatel sektorů', desc: 'Dosáhni 16. vlny' },
  { id: 'boss_6', title: 'Zabiják obrů', desc: 'Poraz 6 bossů v jedné hře' },
  { id: 'score_50k', title: 'Legenda orbity', desc: 'Získej 50 000 bodů v jedné hře' },
];

export function createCareerStore(storage, win = typeof window !== 'undefined' ? window : null) {
  let data = {
    runs: 0,
    totalScore: 0,
    badges: [],
    haptics: true,
    touchOffset: true,
  };

  try {
    const raw = storage && storage.getItem(CAREER_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      data = {
        runs: Number(p.runs) || 0,
        totalScore: Number(p.totalScore) || 0,
        badges: Array.isArray(p.badges) ? p.badges.filter((x) => typeof x === 'string') : [],
        haptics: p.haptics !== false,
        touchOffset: p.touchOffset !== false,
      };
    }
  } catch { /* ignore */ }

  function save() {
    try {
      if (storage) storage.setItem(CAREER_KEY, JSON.stringify(data));
    } catch { /* ignore */ }
  }

  function vibrate(pattern) {
    if (!data.haptics) return;
    try {
      if (win && win.navigator && typeof win.navigator.vibrate === 'function') {
        win.navigator.vibrate(pattern);
      }
    } catch { /* ignore */ }
  }

  function evaluate(state, onUnlock) {
    const have = new Set(data.badges);
    const checks = [
      ['first_boss', state.bossesKilled >= 1],
      ['boss_3', state.bossesKilled >= 3],
      ['wave_5', state.wave >= 5],
      ['combo_6', state.maxCombo >= 6],
      ['near_5', state.nearMisses >= 5],
      ['kills_100', (state.totalKills + state.kills) >= 100],
      ['score_15k', state.score >= 15000],
      ['level_5', Boolean(state.ship && state.ship.weaponLevel >= 5)],
      ['wave_10', state.wave >= 10],
      ['wave_16', state.wave >= 16],
      ['boss_6', state.bossesKilled >= 6],
      ['score_50k', state.score >= 50000],
    ];
    let changed = false;
    for (const [id, ok] of checks) {
      if (ok && !have.has(id)) {
        data.badges.push(id);
        have.add(id);
        changed = true;
        const meta = BADGE_DEFS.find((b) => b.id === id);
        if (meta && onUnlock) onUnlock(meta);
      }
    }
    if (changed) save();
  }

  function recordGameEnd(state) {
    data.runs++;
    data.totalScore += Math.max(0, Math.round(state.score || 0));
    evaluate(state);
    save();
  }

  return {
    getData: () => data,
    isHapticsOn: () => data.haptics,
    isTouchOffsetOn: () => data.touchOffset,
    toggleHaptics() { data.haptics = !data.haptics; save(); return data.haptics; },
    toggleTouchOffset() { data.touchOffset = !data.touchOffset; save(); return data.touchOffset; },
    vibrate,
    evaluate,
    recordGameEnd,
  };
}
