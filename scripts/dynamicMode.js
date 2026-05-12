/* ============================================================
   dynamicMode.js  —  Dynamic AI Mode logic
   Moving end-node, continuous recalculation, live path update
   ============================================================ */

// DIRS4 reference (prefer AlgoEngine if available, else fallback)
var DYN_DIRS4 = (typeof AlgoEngine !== 'undefined') ? AlgoEngine.DIRS4 : [[0,1],[1,0],[0,-1],[-1,0]];

let dynGrid     = [];
let dynRunning  = false;
let dynPaused   = false;
let dynER = 13, dynEC = 13;   // current end position
let dynMoveInterval  = null;
let dynAlgoId   = 'astar';
let dynMoveSpeed     = 1800;  // ms between target moves
let dynCalcSpeed     = 12;    // ms per animation frame
let dynRecalcCount   = 0;
let dynPathLen       = 0;
let dynNodesExplored = 0;
let trailCells = [];          // cells to fade from trail

/* ─── Init maze ─────────────────────────────────────────── */
function dynInit() {
    dynER = 13; dynEC = 13;
    dynGrid = AlgoEngine.generateMazeData(14, 14, 0.22);
    trailCells = [];
    renderDynGrid();
    dynUpdateHUD();
    setDynStatus('Ready — press START');
}

/* ─── Render grid ───────────────────────────────────────── */
function renderDynGrid() {
    const gridEl = document.getElementById('dynGrid');
    gridEl.innerHTML = '';
    for (let r = 0; r < 14; r++) {
        for (let c = 0; c < 14; c++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.id = `dyn-${r}-${c}`;
            if (dynGrid[r][c] === 1) cell.classList.add('wall');
            gridEl.appendChild(cell);
        }
    }
    getCell(0,0).classList.add('start');
    getCell(dynER,dynEC).classList.add('end');
}

function getCell(r,c) { return document.getElementById(`dyn-${r}-${c}`); }

/* ─── Start ─────────────────────────────────────────────── */
function dynStart() {
    if (dynRunning) return;
    dynRunning = true;
    dynPaused  = false;
    dynRecalcCount   = 0;
    AudioSystem.init();
    setDynStatus('Tracking target…');
    document.getElementById('btn-ai-pause').textContent = '⏸ PAUSE';
    scheduleMove();
    dynRecalcPath();
}

/* ─── Pause / Resume ────────────────────────────────────── */
function dynPauseResume() {
    if (!dynRunning) return;
    dynPaused = !dynPaused;
    const btn = document.getElementById('btn-ai-pause');
    if (dynPaused) {
        btn.textContent = '▶ RESUME';
        setDynStatus('Paused');
        clearInterval(dynMoveInterval);
        dynMoveInterval = null;
    } else {
        btn.textContent = '⏸ PAUSE';
        setDynStatus('Tracking target…');
        scheduleMove();
    }
}

/* ─── Stop ──────────────────────────────────────────────── */
function dynStop() {
    dynRunning = false;
    dynPaused  = false;
    clearInterval(dynMoveInterval);
    dynMoveInterval = null;
    clearDynPath();
    dynInit();
    document.getElementById('btn-ai-pause').textContent = '⏸ PAUSE';
    setDynStatus('Stopped — press START');
}

/* ─── Schedule target move ──────────────────────────────── */
function scheduleMove() {
    if (dynMoveInterval) clearInterval(dynMoveInterval);
    dynMoveInterval = setInterval(() => {
        if (!dynPaused) moveTarget();
    }, dynMoveSpeed);
}

/* ─── Move target to random adjacent cell ───────────────── */
function moveTarget() {
    const old = getCell(dynER, dynEC);
    if (old) { old.classList.remove('end'); old.classList.add('target-trail'); }
    // fade trail after a bit
    trailCells.push({ r:dynER, c:dynEC, ts: Date.now() });
    if (trailCells.length > 8) {
        const old = trailCells.shift();
        const el = getCell(old.r, old.c);
        if (el && !el.classList.contains('start') && !el.classList.contains('wall')) {
            el.classList.remove('target-trail');
        }
    }

    const candidates = [];
    for (const [dr,dc] of [...DYN_DIRS4, [1,1],[1,-1],[-1,1],[-1,-1]]) {
        const nr = dynER+dr, nc = dynEC+dc;
        if (nr>=0&&nr<14&&nc>=0&&nc<14&&dynGrid[nr][nc]===0&&!(nr===0&&nc===0))
            candidates.push([nr,nc]);
    }

    if (candidates.length === 0) return;
    const [nr,nc] = candidates[Math.floor(Math.random()*candidates.length)];
    dynER = nr; dynEC = nc;

    const newEnd = getCell(dynER, dynEC);
    if (newEnd) {
        newEnd.classList.remove('target-trail','visited-astar','visited-bfs','visited-dfs','visited-dijkstra','visited-greedy','path-astar','path-bfs','path-dfs','path-dijkstra','path-greedy');
        newEnd.classList.add('end');
    }

    dynRecalcCount++;
    dynUpdateHUD();
    dynRecalcPath();
}

/* ─── Recalculate path ──────────────────────────────────── */
async function dynRecalcPath() {
    if (!dynRunning || dynPaused) return;
    clearDynPath();

    const outer = document.querySelector('.dynamic-grid-outer');
    if (outer) outer.classList.add('recalcing');
    setTimeout(() => { if (outer) outer.classList.remove('recalcing'); }, 300);

    let result;
    switch (dynAlgoId) {
        case 'bfs':      result = AlgoEngine.algoBFS(dynGrid, 0, 0, dynER, dynEC); break;
        case 'dfs':      result = AlgoEngine.algoDFS(dynGrid, 0, 0, dynER, dynEC); break;
        case 'dijkstra': result = AlgoEngine.algoDijkstra(dynGrid, 0, 0, dynER, dynEC); break;
        case 'greedy':   result = AlgoEngine.algoGreedy(dynGrid, 0, 0, dynER, dynEC); break;
        default:         result = AlgoEngine.algoAStar(dynGrid, 0, 0, dynER, dynEC);
    }

    dynNodesExplored = result.nodes;
    dynPathLen = result.path.length;
    dynUpdateHUD();

    // Animate visited
    const visited = result.visited;
    for (let i = 0; i < visited.length; i++) {
        const [r,c] = visited[i];
        const cell = getCell(r,c);
        if (cell && !cell.classList.contains('start') && !cell.classList.contains('end') && !cell.classList.contains('wall')) {
            cell.classList.add(`visited-${dynAlgoId}`);
        }
        if (i % 3 === 0) await delay(dynCalcSpeed);
    }

    // Draw path
    result.path.forEach(([r,c]) => {
        const cell = getCell(r,c);
        if (cell && !cell.classList.contains('start') && !cell.classList.contains('end') && !cell.classList.contains('wall')) {
            cell.classList.add(`path-${dynAlgoId}`);
        }
    });

    // Update float panel
    updateFloatPanel(result);

    if (result.found) {
        AudioSystem.ping(660, 0.08, 0.06);
    }
}

/* ─── Clear path/visited ────────────────────────────────── */
function clearDynPath() {
    const VISIT_CLASSES = ['visited-bfs','visited-dfs','visited-astar','visited-dijkstra','visited-greedy',
                           'path-bfs','path-dfs','path-astar','path-dijkstra','path-greedy'];
    document.querySelectorAll('#dynGrid .cell').forEach(cell => {
        VISIT_CLASSES.forEach(c => cell.classList.remove(c));
    });
}

/* ─── HUD update ────────────────────────────────────────── */
function dynUpdateHUD() {
    document.getElementById('hud-recalc').textContent  = dynRecalcCount;
    document.getElementById('hud-nodes').textContent   = dynNodesExplored;
    document.getElementById('hud-path').textContent    = dynPathLen > 0 ? dynPathLen - 1 : '—';
    document.getElementById('hud-target').textContent  = `[${dynER},${dynEC}]`;
    // Complexity values - injected synchronously
    if (typeof ComplexityEngine !== 'undefined') {
        const cplx = ComplexityEngine.getComplexity(dynAlgoId);
        const tcEl = document.getElementById('hud-tc');
        const scEl = document.getElementById('hud-sc');
        if (tcEl) { tcEl.textContent = cplx.tc; tcEl.title = 'Theoretical Time Complexity: ' + cplx.tcFull; }
        if (scEl) { scEl.textContent = cplx.sc; scEl.title = 'Theoretical Space Complexity: ' + cplx.scFull; }
    }
}

/* ─── Status bar ────────────────────────────────────────── */
function setDynStatus(msg) {
    const el = document.getElementById('aiStatusText');
    if (el) el.textContent = msg;
}

/* ─── Float panel ────────────────────────────────────────── */
function updateFloatPanel(result) {
    const fp = document.getElementById('floatPanel');
    if (!fp) return;
    const cplx = (typeof ComplexityEngine !== 'undefined')
        ? ComplexityEngine.getComplexity(dynAlgoId)
        : { tc: '—', sc: '—' };
    fp.innerHTML = 'ALGO: ' + dynAlgoId.toUpperCase() + '<br>'
        + 'TARGET: [' + dynER + ',' + dynEC + ']<br>'
        + 'PATH: ' + (result.path.length > 0 ? result.path.length - 1 : 'NONE') + ' steps<br>'
        + 'NODES: ' + result.nodes + '<br>'
        + 'RECALCS: ' + dynRecalcCount + '<br>'
        + 'TC: ' + cplx.tc + '<br>'
        + 'SC: ' + cplx.sc;
}

/* ─── Controls binding ──────────────────────────────────── */
function dynBindControls() {
    // Algorithm select
    const algoSel = document.getElementById('dynAlgoSelect');
    if (algoSel) algoSel.addEventListener('change', e => {
        dynAlgoId = e.target.value;
        if (dynRunning && !dynPaused) dynRecalcPath();
    });

    // Move speed
    const moveSpeedEl = document.getElementById('dynMoveSpeed');
    const moveSpeedLabel = document.getElementById('dynMoveSpeedVal');
    if (moveSpeedEl) moveSpeedEl.addEventListener('input', e => {
        dynMoveSpeed = parseInt(e.target.value);
        if (moveSpeedLabel) moveSpeedLabel.textContent = `${dynMoveSpeed}ms`;
        if (dynRunning && !dynPaused) scheduleMove();
    });

    // Calc speed
    const calcSpeedEl = document.getElementById('dynCalcSpeed');
    const calcSpeedLabel = document.getElementById('dynCalcSpeedVal');
    if (calcSpeedEl) calcSpeedEl.addEventListener('input', e => {
        dynCalcSpeed = parseInt(e.target.value);
        if (calcSpeedLabel) calcSpeedLabel.textContent = `${dynCalcSpeed}ms`;
    });

    // Obstacle density regenerate
    const densityEl = document.getElementById('dynDensity');
    const densityLabel = document.getElementById('dynDensityVal');
    if (densityEl) densityEl.addEventListener('change', e => {
        const density = parseFloat(e.target.value);
        if (densityLabel) densityLabel.textContent = Math.round(density*100)+'%';
        if (!dynRunning) {
            dynGrid = AlgoEngine.generateMazeData(14, 14, density);
            renderDynGrid();
        }
    });
}

function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

window.DynamicMode = { dynInit, dynStart, dynPauseResume, dynStop, dynBindControls };
