/* shared mutable game state (was top-level lets in the single-file version) */
const G = {
  state: 'title',
  lane: 1, px: 0, py: 0, vy: 0, slideT: 0, speed: 15, dist: 0, coinCount: 0,
  spawnAcc: 0, nextGap: 1, runPhase: 0, deadT: 0, shake: 0,
  best: 0, bank: 0, runs: 0, gems: 5, gemsRun: 0,
  meter: 0, MAGNET_TIME: 8, BOOST_TIME: 5,
  last: 0, lastD: 0,
};
try { const g = localStorage.getItem('yalla-gems'); if(g !== null) G.gems = +g || 0; } catch(e){}
try { G.best = +localStorage.getItem('duskline-tlv-best') || 0; G.bank = +localStorage.getItem('yalla-bank') || 0; G.runs = +localStorage.getItem('yalla-runs') || 0; } catch(e){}
const GRAV = -30, JUMP_V = 10.2;

export { G, GRAV, JUMP_V };
