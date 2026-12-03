/* tiny Web Audio synth: beeps and a hit thud */
const audio = { actx: null, soundOn: true, out: null };   // out: the master bus (sound.js), once sound is unlocked
function beep(f1, f2, dur, type='sine', vol=.1){
  if(!audio.actx || !audio.soundOn) return;
  const t = audio.actx.currentTime, o = audio.actx.createOscillator(), g = audio.actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t+dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
  o.connect(g).connect(audio.out || audio.actx.destination); o.start(t); o.stop(t+dur+.02);
}
function thud(){
  if(!audio.actx || !audio.soundOn) return;
  const len = audio.actx.sampleRate*0.35, buf = audio.actx.createBuffer(1, len, audio.actx.sampleRate), d = buf.getChannelData(0);
  for(let i=0;i<len;i++) d[i] = (Math.random()*2-1) * Math.pow(1-i/len, 3);
  const s = audio.actx.createBufferSource(), g = audio.actx.createGain(); g.gain.value = .3;
  s.buffer = buf; s.connect(g).connect(audio.out || audio.actx.destination); s.start();
  beep(160, 40, .4, 'square', .1);
}

export { audio, beep, thud };
