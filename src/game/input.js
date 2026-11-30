import { renderer } from '../core/scene.js';
import { G, JUMP_V } from './state.js';
import { audio, beep } from '../audio.js';
import { $ } from '../ui/dom.js';
import { start, setPause, showMenu } from './flow.js';

/* ================= input ================= */
function act(a){
  if(G.state !== 'run') return;
  if(a === 'left' && G.lane > 0){ G.lane--; beep(420, 520, .06, 'triangle', .04); }
  if(a === 'right' && G.lane < 2){ G.lane++; beep(420, 520, .06, 'triangle', .04); }
  if(a === 'up' && G.py <= 0.001){ G.vy = JUMP_V; G.slideT = 0; beep(300, 700, .16, 'triangle', .08); }
  if(a === 'down'){
    if(G.py > 0.001){ G.vy = -22; G.slideT = 0.75; }
    else if(G.slideT <= 0){ G.slideT = 0.75; beep(500, 200, .14, 'sawtooth', .035); }
  }
}
addEventListener('keydown', e => {
  const k = e.key;
  if(k === 'ArrowLeft' || k === 'a' || k === 'A') act('left');
  else if(k === 'ArrowRight' || k === 'd' || k === 'D') act('right');
  else if(k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' '){ act('up'); e.preventDefault(); }
  else if(k === 'ArrowDown' || k === 's' || k === 'S') act('down');
  else if(k === 'Escape' || k === 'p' || k === 'P') setPause(G.state === 'run');
  else if(k === 'Enter' && (G.state === 'title' || G.state === 'dead') && !window.__loading) start();
});
let sx = 0, sy = 0, swiped = false, tracking = false;
renderer.domElement.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; swiped = false; tracking = true; });
addEventListener('pointermove', e => {
  if(!tracking || swiped) return;
  const dx = e.clientX - sx, dy = e.clientY - sy;
  if(Math.hypot(dx, dy) < 28) return;
  swiped = true;
  if(Math.abs(dx) > Math.abs(dy)) act(dx > 0 ? 'right' : 'left'); else act(dy < 0 ? 'up' : 'down');
});
addEventListener('pointerup', () => { tracking = false; });
addEventListener('pointercancel', () => { tracking = false; });
$('startBtn').onclick = start; $('againBtn').onclick = start;
$('menuBtn').onclick = showMenu; $('menuBtn2').onclick = showMenu;
$('pauseBtn').onclick = () => setPause(true); $('resumeBtn').onclick = () => setPause(false);
$('soundBtn').onclick = () => { audio.soundOn = !audio.soundOn; $('soundBtn').classList.toggle('off', !audio.soundOn); $('soundBtn').setAttribute('aria-pressed', audio.soundOn); $('soundLbl').textContent = audio.soundOn ? 'SOUND ON' : 'SOUND OFF'; };
document.addEventListener('visibilitychange', () => { if(document.hidden) setPause(true); });
