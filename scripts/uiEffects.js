/* ============================================================
   uiEffects.js — Shared UI helpers: particles, transitions,
                  navbar logic, mute button, confetti
   ============================================================ */

/* ── Neon particle canvas ──────────────────────────────────── */
function initParticles(canvasId = 'particleCanvas') {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 55 }, () => createParticle());

    function createParticle() {
        return {
            x: Math.random() * window.innerWidth,
            y: Math.random() * window.innerHeight,
            vx: (Math.random() - 0.5) * 0.4,
            vy: (Math.random() - 0.5) * 0.4,
            r: Math.random() * 2 + 0.5,
            alpha: Math.random() * 0.5 + 0.1,
            color: ['#8b5cf6','#4fc3f7','#5eead4','#a78bfa','#c4b5fd'][Math.floor(Math.random()*5)]
        };
    }

    function draw() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach(p => {
            p.x += p.vx; p.y += p.vy;
            if (p.x < 0) p.x = canvas.width;
            if (p.x > canvas.width) p.x = 0;
            if (p.y < 0) p.y = canvas.height;
            if (p.y > canvas.height) p.y = 0;

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = p.alpha;
            ctx.fill();
            ctx.globalAlpha = 1;
        });

        // Connect nearby particles
        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const dist = Math.sqrt(dx*dx + dy*dy);
                if (dist < 100) {
                    ctx.beginPath();
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.strokeStyle = '#8b5cf6';
                    ctx.globalAlpha = (1 - dist/100) * 0.12;
                    ctx.lineWidth = 0.5;
                    ctx.stroke();
                    ctx.globalAlpha = 1;
                }
            }
        }
        requestAnimationFrame(draw);
    }
    draw();
}

/* ── Page transition fade ──────────────────────────────────── */
function navigateTo(url) {
    document.body.style.opacity = '0';
    document.body.style.transform = 'scale(0.98)';
    setTimeout(() => { window.location.href = url; }, 280);
}

function fadeInPage() {
    document.body.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
    document.body.style.opacity = '0';
    document.body.style.transform = 'scale(0.98)';
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            document.body.style.opacity = '1';
            document.body.style.transform = 'scale(1)';
        });
    });
}

/* ── Navigation active state ───────────────────────────────── */
function initNav() {
    const current = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav-link').forEach(link => {
        const href = link.getAttribute('href').split('/').pop();
        if (href === current || (current === '' && href === 'index.html')) {
            link.classList.add('active');
        }
        link.addEventListener('click', e => {
            e.preventDefault();
            const dest = link.getAttribute('href');
            navigateTo(dest);
        });
    });
    fadeInPage();
}

/* ── Mute button ───────────────────────────────────────────── */
function initMuteBtn() {
    const btn = document.getElementById('muteBtn');
    if (!btn) return;
    btn.addEventListener('click', () => {
        const muted = AudioSystem.toggleMute();
        btn.innerHTML = muted ? '🔇' : '🔊';
        btn.title = muted ? 'Unmute' : 'Mute';
    });
    btn.addEventListener('mouseenter', () => AudioSystem.hoverBeep());
}

/* ── Confetti burst ────────────────────────────────────────── */
function confettiBurst(cx, cy, count = 60) {
    const container = document.getElementById('confettiContainer') || document.body;
    const colors = ['#8b5cf6','#4fc3f7','#5eead4','#fbbf24','#f87171','#a3e635','#c4b5fd'];
    for (let i = 0; i < count; i++) {
        const el = document.createElement('div');
        el.style.cssText = `
            position:fixed; width:8px; height:8px; border-radius:2px;
            background:${colors[i%colors.length]};
            left:${cx}px; top:${cy}px; z-index:9999;
            pointer-events:none;
            animation: confettiFall ${0.8+Math.random()*1.2}s ease forwards;
            --dx:${(Math.random()-0.5)*300}px;
            --dy:${-(50+Math.random()*250)}px;
            --rot:${Math.random()*720}deg;
        `;
        container.appendChild(el);
        setTimeout(() => el.remove(), 2200);
    }
}

/* ── Countdown overlay ─────────────────────────────────────── */
function showCountdown(container, onGo) {
    const overlay = document.createElement('div');
    overlay.className = 'countdown-overlay';
    overlay.innerHTML = '<div class="countdown-number">3</div>';
    container.appendChild(overlay);

    let count = 3;
    AudioSystem.init();
    AudioSystem.countdownBeep(count);

    const iv = setInterval(() => {
        count--;
        const numEl = overlay.querySelector('.countdown-number');
        if (count > 0) {
            numEl.textContent = count;
            numEl.style.animation = 'none';
            void numEl.offsetWidth;
            numEl.style.animation = 'countdownPop 0.5s ease';
            AudioSystem.countdownBeep(count);
        } else {
            numEl.textContent = 'GO!';
            numEl.style.color = '#5eead4';
            numEl.style.animation = 'none';
            void numEl.offsetWidth;
            numEl.style.animation = 'countdownPop 0.4s ease';
            AudioSystem.countdownBeep(0);
            clearInterval(iv);
            setTimeout(() => {
                overlay.style.opacity = '0';
                overlay.style.transition = 'opacity 0.4s';
                setTimeout(() => { overlay.remove(); onGo(); }, 400);
            }, 600);
        }
    }, 900);
}

/* ── Camera shake ──────────────────────────────────────────── */
function cameraShake(el, intensity = 6, duration = 400) {
    const start = Date.now();
    const orig = el.style.transform || '';
    const iv = setInterval(() => {
        const elapsed = Date.now() - start;
        if (elapsed > duration) { el.style.transform = orig; clearInterval(iv); return; }
        const decay = 1 - elapsed / duration;
        const dx = (Math.random()-0.5) * intensity * decay * 2;
        const dy = (Math.random()-0.5) * intensity * decay * 2;
        el.style.transform = `translate(${dx}px,${dy}px)`;
    }, 16);
}

window.UIEffects = { initParticles, navigateTo, fadeInPage, initNav, initMuteBtn, confettiBurst, showCountdown, cameraShake };
