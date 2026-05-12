/* ============================================================
   audioSystem.js  —  Web Audio API sound engine
   Sounds: node-ping, hover, fanfare, countdown
   ============================================================ */

const AudioSystem = (() => {
    let ctx = null, muted = false, masterGain = null;

    function init() {
        if (ctx) return;
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        masterGain = ctx.createGain();
        masterGain.gain.value = 0.25;
        masterGain.connect(ctx.destination);
    }

    function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }

    function ping(freq = 880, duration = 0.06, vol = 0.06) {
        if (muted || !ctx) return;
        resume();
        const osc = ctx.createOscillator();
        const g   = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        g.gain.setValueAtTime(vol, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
        osc.connect(g); g.connect(masterGain);
        osc.start(); osc.stop(ctx.currentTime + duration);
    }

    function hoverBeep() { ping(660, 0.04, 0.04); }

    function nodeLit(algoIndex) {
        const freqs = [440, 520, 660, 780, 880, 600];
        ping(freqs[algoIndex % freqs.length], 0.07, 0.05);
    }

    function countdownBeep(n) {
        // n=3 low, n=2 mid, n=1 higher, n=0 (GO!) fanfare
        if (n > 0) { ping(300 + n*80, 0.18, 0.18); }
        else        { fanfare(); }
    }

    function fanfare() {
        if (muted || !ctx) return;
        resume();
        const notes = [523, 659, 784, 1047];
        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const g   = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.value = freq;
            const start = ctx.currentTime + i * 0.13;
            g.gain.setValueAtTime(0.001, start);
            g.gain.linearRampToValueAtTime(0.20, start + 0.06);
            g.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
            osc.connect(g); g.connect(masterGain);
            osc.start(start); osc.stop(start + 0.4);
        });
    }

    function winnerFanfare() {
        if (muted || !ctx) return;
        resume();
        const melody = [523,659,784,1047,784,1047,1319];
        melody.forEach((freq,i) => {
            const osc=ctx.createOscillator(), g=ctx.createGain();
            osc.type='triangle';
            osc.frequency.value=freq;
            const s=ctx.currentTime+i*0.12;
            g.gain.setValueAtTime(0.001,s);
            g.gain.linearRampToValueAtTime(0.22,s+0.05);
            g.gain.exponentialRampToValueAtTime(0.0001,s+0.3);
            osc.connect(g); g.connect(masterGain);
            osc.start(s); osc.stop(s+0.35);
        });
    }

    function setMuted(v) { muted = v; }
    function isMuted()   { return muted; }
    function toggleMute(){ muted=!muted; return muted; }

    return { init, ping, hoverBeep, nodeLit, countdownBeep, fanfare, winnerFanfare, setMuted, isMuted, toggleMute };
})();

window.AudioSystem = AudioSystem;
