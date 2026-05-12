/* ============================================================
   A-MAZE ALGORITHMS — JavaScript Logic (Classic Mode)
   Algorithms: BFS · DFS · A* · Dijkstra · Greedy Best-First · Bidirectional
   Features  : 8-dir movement · live animation · audio · verdict
   Grid      : 14 × 14
   ============================================================ */

// ROWS, COLS, DIRS8, DIRS4 are provided by scripts/algorithms.js (loaded first)
// Fallback for standalone usage (file:// without algorithms.js)
if (typeof ROWS === 'undefined') { var ROWS = 14; var COLS = 14; }
if (typeof DIRS8 === 'undefined') { var DIRS8 = [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]; }
if (typeof DIRS4 === 'undefined') { var DIRS4 = [[0,1],[1,0],[0,-1],[-1,0]]; }
const SERVER = 'http://localhost:18080';

let gridData = [];

// Per-algorithm stats store
const ALGOS = ['bfs', 'dfs', 'astar', 'dijkstra', 'greedy', 'bidir'];
function emptyStats() {
    return { steps: null, nodes: null, time: null, memory: null, done: false };
}
let stats = {};
ALGOS.forEach(a => stats[a] = emptyStats());

// DIRS8 and DIRS4 already defined above as fallbacks

// ─── Colour palette per algorithm ────────────────────────────────
// Each entry: { visited: css-class, path: css-class }
const ALGO_STYLE = {
    bfs:      { visited: 'visited-bfs',      path: 'path-bfs'      },
    dfs:      { visited: 'visited-dfs',      path: 'path-dfs'      },
    astar:    { visited: 'visited-astar',     path: 'path-astar'    },
    dijkstra: { visited: 'visited-dijkstra',  path: 'path-dijkstra' },
    greedy:   { visited: 'visited-greedy',    path: 'path-greedy'   },
    bidir:    { visitedFwd: 'visited-bidir-fwd', visitedBwd: 'visited-bidir-bwd', path: 'path-bidir' },
};

// ─── Generate Maze ───────────────────────────────────────────────
function generateMaze() {
    gridData = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    ALGOS.forEach(a => stats[a] = emptyStats());

    document.getElementById('resultsSection').style.display = 'none';
    document.getElementById('finalVerdict').innerHTML = '';

    const grid = document.getElementById('grid');
    grid.innerHTML = '';

    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.id = `cell-${r}-${c}`;

            if (Math.random() < 0.25 && !(r === 0 && c === 0) && !(r === 13 && c === 13)) {
                gridData[r][c] = 1;
                cell.classList.add('wall');
            }
            grid.appendChild(cell);
        }
    }
    document.getElementById('cell-0-0').classList.add('start');
    document.getElementById('cell-13-13').classList.add('end');

    // Reset table cells
    ALGOS.forEach(a => {
        ['steps','nodes','time','memory','tc','sc'].forEach(m => {
            const el = document.getElementById(`${a}-${m}`);
            if (el) el.innerText = '—';
        });
    });
}

// ─── Shared fetch helper ─────────────────────────────────────────
async function fetchAlgo(route, mazePayload) {
    const res = await fetch(`${SERVER}/${route}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mazePayload)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
}

// ─── Build maze payload ──────────────────────────────────────────
function buildPayload() {
    return {
        maze:  gridData,
        start: { x: 0, y: 0 },
        end:   { x: 13, y: 13 }
    };
}

// ─── Guard: maze must exist ──────────────────────────────────────
function requireMaze() {
    if (gridData.length === 0) { alert('Please generate a maze first!'); return false; }
    return true;
}

// ─── Generic client-side BFS visualiser ─────────────────────────
// Used by BFS (and server results overlay optional)
async function runBFS() {
    if (!requireMaze()) return;
    clearAlgoClasses('bfs');

    const t0 = performance.now();
    const style = ALGO_STYLE.bfs;

    let visited = new Set(['0-0']);
    let queue   = [{ r: 0, c: 0, path: [] }];
    let nodes   = 0, peakQ = 0;

    while (queue.length > 0) {
        if (queue.length > peakQ) peakQ = queue.length;
        let { r, c, path } = queue.shift();
        nodes++;

        if (r === 13 && c === 13) {
            stats.bfs = { steps: path.length, nodes, time: +(performance.now()-t0).toFixed(2), memory: peakQ, done: true };
            drawPath(path, style.path);
            if (typeof AudioSystem !== 'undefined') AudioSystem.fanfare();
            updateTable(); renderVerdict();
            return;
        }

        for (let [dr, dc] of DIRS8) {
            let nr = r+dr, nc = c+dc;
            let key = `${nr}-${nc}`;
            if (nr>=0&&nr<ROWS&&nc>=0&&nc<COLS&&gridData[nr][nc]===0&&!visited.has(key)) {
                visited.add(key);
                const cell = document.getElementById(`cell-${nr}-${nc}`);
                if (!cell.classList.contains('end')) cell.classList.add(style.visited);
                queue.push({ r: nr, c: nc, path: [...path, [nr, nc]] });
                if (typeof AudioSystem !== 'undefined') AudioSystem.nodeLit(0);
                await delay(12);
            }
        }
    }
    stats.bfs = { steps: 'Unreachable', nodes, time: 'N/A', memory: peakQ, done: true };
    updateTable(); renderVerdict();
}

// ─── Generic client-side DFS visualiser ─────────────────────────
async function runDFS() {
    if (!requireMaze()) return;
    clearAlgoClasses('dfs');

    const t0    = performance.now();
    const style = ALGO_STYLE.dfs;
    let visited = new Set();
    let nodes   = 0, peakDepth = 0;

    async function dfs(r, c, path, depth) {
        nodes++;
        if (depth > peakDepth) peakDepth = depth;
        if (r===13&&c===13) return path;
        visited.add(`${r}-${c}`);
        const cell = document.getElementById(`cell-${r}-${c}`);
        if (!cell.classList.contains('start')&&!cell.classList.contains('end'))
            cell.classList.add(style.visited);

        for (let [dr,dc] of DIRS4) {
            let nr=r+dr, nc=c+dc;
            if (nr>=0&&nr<ROWS&&nc>=0&&nc<COLS&&gridData[nr][nc]===0&&!visited.has(`${nr}-${nc}`)) {
                await delay(18);
                let res = await dfs(nr, nc, [...path,[nr,nc]], depth+1);
                if (res) return res;
            }
        }
        return null;
    }

    let path = await dfs(0, 0, [], 0);
    stats.dfs = {
        steps:  path ? path.length : 'Unreachable',
        nodes, time: +(performance.now()-t0).toFixed(2),
        memory: peakDepth, done: true
    };
    if (path) drawPath(path, style.path);
    updateTable(); renderVerdict();
}

// ─── A* client-side visualiser ───────────────────────────────────
async function runAStar() {
    if (!requireMaze()) return;
    clearAlgoClasses('astar');

    const t0    = performance.now();
    const style = ALGO_STYLE.astar;
    const h     = (r,c) => Math.abs(r-13)+Math.abs(c-13);

    let gScore  = Array.from({length:ROWS},()=>Array(COLS).fill(Infinity));
    let pathMap = Array.from({length:ROWS},()=>Array(COLS).fill(null));
    gScore[0][0] = 0;

    // Simple sorted array as open set (fine for 10×10)
    let open = [{ r:0, c:0, g:0, f:h(0,0) }];
    let nodes=0, peakOpen=0;

    while (open.length > 0) {
        open.sort((a,b)=>a.f-b.f);
        if (open.length > peakOpen) peakOpen = open.length;

        let { r, c, g } = open.shift();
        nodes++;

        if (g > gScore[r][c]) continue; // stale

        const cell = document.getElementById(`cell-${r}-${c}`);
        if (!cell.classList.contains('start')&&!cell.classList.contains('end'))
            cell.classList.add(style.visited);

        if (r===13&&c===13) {
            // Reconstruct path
            let path=[], cur=[r,c];
            while(cur) { path.push(cur); cur=pathMap[cur[0]][cur[1]]; }
            path.reverse(); path.shift(); // remove start
            stats.astar = { steps:path.length, nodes, time:+(performance.now()-t0).toFixed(2), memory:peakOpen, done:true };
            drawPath(path, style.path);
            if (typeof AudioSystem !== 'undefined') AudioSystem.fanfare();
            updateTable(); renderVerdict();
            return;
        }

        for (let [dr,dc] of DIRS8) {
            let nr=r+dr, nc=c+dc;
            if (nr<0||nr>=ROWS||nc<0||nc>=COLS||gridData[nr][nc]===1) continue;
            let ng = g+1;
            if (ng < gScore[nr][nc]) {
                gScore[nr][nc]=ng;
                pathMap[nr][nc]=[r,c];
                open.push({r:nr,c:nc,g:ng,f:ng+h(nr,nc)});
            }
        }
        await delay(12);
    }
    stats.astar = { steps:'Unreachable', nodes, time:'N/A', memory:peakOpen, done:true };
    updateTable(); renderVerdict();
}

// ─── Dijkstra client-side visualiser ─────────────────────────────
async function runDijkstra() {
    if (!requireMaze()) return;
    clearAlgoClasses('dijkstra');

    const t0    = performance.now();
    const style = ALGO_STYLE.dijkstra;

    let dist    = Array.from({length:ROWS},()=>Array(COLS).fill(Infinity));
    let pathMap = Array.from({length:ROWS},()=>Array(COLS).fill(null));
    dist[0][0]  = 0;

    let open   = [{ r:0, c:0, d:0 }];
    let nodes=0, peakOpen=0;

    while (open.length > 0) {
        open.sort((a,b)=>a.d-b.d);
        if (open.length > peakOpen) peakOpen = open.length;

        let { r, c, d } = open.shift();
        nodes++;

        if (d > dist[r][c]) continue;

        const cell = document.getElementById(`cell-${r}-${c}`);
        if (!cell.classList.contains('start')&&!cell.classList.contains('end'))
            cell.classList.add(style.visited);

        if (r===13&&c===13) {
            let path=[], cur=[r,c];
            while(cur) { path.push(cur); cur=pathMap[cur[0]][cur[1]]; }
            path.reverse(); path.shift();
            stats.dijkstra = { steps:path.length, nodes, time:+(performance.now()-t0).toFixed(2), memory:peakOpen, done:true };
            drawPath(path, style.path);
            if (typeof AudioSystem !== 'undefined') AudioSystem.fanfare();
            updateTable(); renderVerdict();
            return;
        }

        for (let [dr,dc] of DIRS8) {
            let nr=r+dr, nc=c+dc;
            if (nr<0||nr>=ROWS||nc<0||nc>=COLS||gridData[nr][nc]===1) continue;
            let nd=d+1;
            if (nd<dist[nr][nc]) {
                dist[nr][nc]=nd;
                pathMap[nr][nc]=[r,c];
                open.push({r:nr,c:nc,d:nd});
            }
        }
        await delay(12);
    }
    stats.dijkstra = { steps:'Unreachable', nodes, time:'N/A', memory:peakOpen, done:true };
    updateTable(); renderVerdict();
}

// ─── Greedy Best-First visualiser ────────────────────────────────
async function runGreedy() {
    if (!requireMaze()) return;
    clearAlgoClasses('greedy');

    const t0    = performance.now();
    const style = ALGO_STYLE.greedy;
    const h     = (r,c) => Math.abs(r-13)+Math.abs(c-13);

    let visited = new Set(['0-0']);
    let pathMap = Array.from({length:ROWS},()=>Array(COLS).fill(null));
    let costMap = Array.from({length:ROWS},()=>Array(COLS).fill(0));

    let open   = [{ r:0, c:0, h:h(0,0) }];
    let nodes=0, peakOpen=0;

    while (open.length > 0) {
        open.sort((a,b)=>a.h-b.h);
        if (open.length > peakOpen) peakOpen = open.length;

        let { r, c } = open.shift();
        nodes++;

        const cell = document.getElementById(`cell-${r}-${c}`);
        if (!cell.classList.contains('start')&&!cell.classList.contains('end'))
            cell.classList.add(style.visited);

        if (r===13&&c===13) {
            let path=[], cur=[r,c];
            while(cur) { path.push(cur); cur=pathMap[cur[0]][cur[1]]; }
            path.reverse(); path.shift();
            stats.greedy = { steps:path.length, nodes, time:+(performance.now()-t0).toFixed(2), memory:peakOpen, done:true };
            drawPath(path, style.path);
            if (typeof AudioSystem !== 'undefined') AudioSystem.fanfare();
            updateTable(); renderVerdict();
            return;
        }

        for (let [dr,dc] of DIRS8) {
            let nr=r+dr, nc=c+dc;
            let key=`${nr}-${nc}`;
            if (nr<0||nr>=ROWS||nc<0||nc>=COLS||gridData[nr][nc]===1||visited.has(key)) continue;
            visited.add(key);
            pathMap[nr][nc]=[r,c];
            costMap[nr][nc]=costMap[r][c]+1;
            open.push({r:nr,c:nc,h:h(nr,nc)});
        }
        await delay(14);
    }
    stats.greedy = { steps:'Unreachable', nodes, time:'N/A', memory:peakOpen, done:true };
    updateTable(); renderVerdict();
}

// ─── Run ALL algorithms sequentially ────────────────────────────
async function runAll() {
    if (!requireMaze()) return;
    resetVisualization();
    await runBFS();
    await runDFS();
    await runAStar();
    await runDijkstra();
    await runGreedy();
    await runBidirectional();
}

// ─── Bidirectional BFS visualiser ────────────────────────────────
// Two simultaneous BFS fronts (forward from S, backward from E).
// Each tick advances BOTH queues by one full level, then checks for
// intersection — giving the "two waves colliding" visual effect.
async function runBidirectional() {
    if (!requireMaze()) return;
    clearAlgoClasses('bidir');

    const t0    = performance.now();
    const style = ALGO_STYLE.bidir;
    const ER = ROWS - 1, EC = COLS - 1;   // end coordinates

    // Forward BFS: from (0,0) — stores key → parentKey
    const fwdVisited = new Map();
    fwdVisited.set('0-0', null);
    let fwdQueue = [{ r: 0, c: 0 }];

    // Backward BFS: from (ER,EC) — stores key → parentKey
    const bwdVisited = new Map();
    bwdVisited.set(`${ER}-${EC}`, null);
    let bwdQueue = [{ r: ER, c: EC }];

    let nodes = 0;
    let peakFrontier = 0;
    let meetKey = null;

    // Reconstruct path from a parent-map back to the origin
    function tracePath(map, fromKey) {
        const path = [];
        let cur = fromKey;
        while (cur !== null) {
            const [r, c] = cur.split('-').map(Number);
            path.push([r, c]);
            cur = map.get(cur);
        }
        return path; // origin-first
    }

    outer:
    while (fwdQueue.length > 0 || bwdQueue.length > 0) {
        // ── Advance forward front one full BFS level ──────────────
        const fwdNext = [];
        for (const { r, c } of fwdQueue) {
            nodes++;
            for (const [dr, dc] of DIRS8) {
                const nr = r + dr, nc = c + dc;
                const key = `${nr}-${nc}`;
                if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
                if (gridData[nr][nc] === 1 || fwdVisited.has(key)) continue;
                fwdVisited.set(key, `${r}-${c}`);
                const cell = document.getElementById(`cell-${nr}-${nc}`);
                if (!cell.classList.contains('start') && !cell.classList.contains('end'))
                    cell.classList.add(style.visitedFwd);
                fwdNext.push({ r: nr, c: nc });
                if (bwdVisited.has(key)) { meetKey = key; break outer; }
            }
        }

        // ── Advance backward front one full BFS level ─────────────
        const bwdNext = [];
        for (const { r, c } of bwdQueue) {
            nodes++;
            for (const [dr, dc] of DIRS8) {
                const nr = r + dr, nc = c + dc;
                const key = `${nr}-${nc}`;
                if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
                if (gridData[nr][nc] === 1 || bwdVisited.has(key)) continue;
                bwdVisited.set(key, `${r}-${c}`);
                const cell = document.getElementById(`cell-${nr}-${nc}`);
                if (!cell.classList.contains('start') && !cell.classList.contains('end'))
                    cell.classList.add(style.visitedBwd);
                bwdNext.push({ r: nr, c: nc });
                if (fwdVisited.has(key)) { meetKey = key; break outer; }
            }
        }

        const frontier = fwdNext.length + bwdNext.length;
        if (frontier > peakFrontier) peakFrontier = frontier;

        fwdQueue = fwdNext;
        bwdQueue = bwdNext;

        if (fwdQueue.length === 0 && bwdQueue.length === 0) break;
        await delay(20);
    }

    if (!meetKey) {
        stats.bidir = { steps: 'Unreachable', nodes, time: 'N/A', memory: peakFrontier, done: true };
        updateTable(); renderVerdict();
        return;
    }

    // Forward half: start → meet (tracePath returns origin-first)
    const fwdPath = tracePath(fwdVisited, meetKey).reverse(); // now: start→meet
    // Backward half: end → meet → reversed so meet→end, remove duplicate meet
    const bwdPath = tracePath(bwdVisited, meetKey);           // end→meet
    bwdPath.reverse();                                         // meet→end
    bwdPath.shift();                                           // drop duplicate meet node

    const fullPath = [...fwdPath, ...bwdPath];                // start → meet → end

    stats.bidir = {
        steps:  fullPath.length - 1,
        nodes,
        time:   +(performance.now() - t0).toFixed(2),
        memory: peakFrontier,
        done:   true
    };
    drawPath(fullPath, style.path);
    if (typeof AudioSystem !== 'undefined') AudioSystem.fanfare();
    updateTable(); renderVerdict();
}

// ─── Draw final path cells ───────────────────────────────────────
function drawPath(path, cls) {
    path.forEach(([r,c]) => {
        const cell = document.getElementById(`cell-${r}-${c}`);
        if (!cell.classList.contains('end') && !cell.classList.contains('start'))
            cell.classList.add(cls);
    });
}

// ─── Update results table ────────────────────────────────────────
function updateTable() {
    const section = document.getElementById('resultsSection');
    section.style.display = 'block';

    ALGOS.forEach(a => {
        const s = stats[a];
        if (!s.done) return;

        const fmtTime = v => (v === 'N/A') ? 'N/A' : `${v} ms`;
        const fmtNum  = v => (v === null || v === undefined) ? '—' : v;

        const el = id => document.getElementById(`${a}-${id}`);
        if (el('steps'))  el('steps').innerText  = fmtNum(s.steps);
        if (el('nodes'))  el('nodes').innerText  = fmtNum(s.nodes);
        if (el('time'))   el('time').innerText   = fmtTime(s.time);
        if (el('memory')) el('memory').innerText = (s.memory !== null) ? `${s.memory}` : '—';

        // ─ Complexity injection (synchronous, lightweight) ─
        if (typeof ComplexityEngine !== 'undefined') {
            const cplx = ComplexityEngine.getComplexity(a);

            const tcEl = el('tc');
            if (tcEl) {
                tcEl.innerText = cplx.tc;
                tcEl.title = `Theoretical Time Complexity: ${cplx.tcFull}`;
            }

            const scEl = el('sc');
            if (scEl) {
                scEl.innerText = cplx.sc;
                scEl.title = `Theoretical Space Complexity: ${cplx.scFull}`;
            }

            // Observed analytics (lightweight pass — no DOM layout queries)
            const nodesVal   = typeof s.nodes === 'number' ? s.nodes : 0;
            const stepsVal   = typeof s.steps === 'number' ? s.steps : 0;
            const timeVal    = (s.time !== 'N/A' && s.time !== null) ? s.time : 0;
            const analytics  = ComplexityEngine.computeAnalytics(a, gridData, nodesVal, stepsVal, timeVal);

            if (tcEl) tcEl.title += `\n\nObserved Analytics:\n  V (traversable cells) : ${analytics.V}\n  E (undirected edges)  : ${analytics.E}\n  Search Coverage       : ${analytics.coveragePct}%\n  Branching Factor      : ${analytics.branchFactor}\n  Runtime Scaling       : ${analytics.msPerNode} ms/node\n  Mem Footprint Est.    : ${analytics.memFootprintKB} KB`;
            if (scEl) scEl.title += `\n\nObserved Analytics:\n  Path Efficiency       : ${analytics.pathEff}%\n  Nodes Explored        : ${nodesVal}\n  Mem Footprint Est.    : ${analytics.memFootprintKB} KB`;
        }
    });
}

// ─── Final Verdict (compare all completed algorithms) ────────────
function renderVerdict() {
    const done = ALGOS.filter(a => stats[a].done);
    if (done.length === 0) return;

    const verdictEl = document.getElementById('finalVerdict');

    // Check reachability
    const reachable = done.filter(a => typeof stats[a].steps === 'number');
    if (reachable.length === 0) {
        verdictEl.innerHTML = `<strong>⚠ Verdict:</strong> No algorithm found a valid path. Try a new maze.`;
        return;
    }

    // Find winner by shortest path, then fastest time as tiebreaker
    const best = reachable.reduce((w, a) => {
        const ws = stats[w].steps, as = stats[a].steps;
        if (as < ws) return a;
        if (as === ws && stats[a].time < stats[w].time) return a;
        return w;
    });

    // Build per-algo summary badges
    const LABELS = { bfs:'BFS', dfs:'DFS', astar:'A★', dijkstra:'Dijkstra', greedy:'Greedy', bidir:'Bidir' };
    const COLORS = { bfs:'#4fc3f7', dfs:'#ce93d8', astar:'#5eead4', dijkstra:'#fbbf24', greedy:'#f87171', bidir:'#a3e635' };

    const badges = done.map(a => {
        const s = stats[a];
        const stepsStr = typeof s.steps === 'number' ? `${s.steps} steps` : '✗ Unreachable';
        const timeStr  = s.time !== 'N/A' ? `${s.time}ms` : '—';
        const isBest   = (a === best);
        return `<span class="verdict-badge ${isBest ? 'verdict-winner' : ''}" style="border-color:${COLORS[a]}; color:${COLORS[a]}">
            ${isBest ? '🏆 ' : ''}${LABELS[a]}: ${stepsStr} · ${timeStr}
        </span>`;
    }).join('');

    const winLabel = LABELS[best];
    const winColor = COLORS[best];

    verdictEl.innerHTML = `
        <div class="verdict-header">
            <strong>✔ Winner:</strong>
            <span style="color:${winColor};font-weight:700"> ${winLabel}</span>
            — shortest path: <strong>${stats[best].steps} steps</strong>
            in <strong>${stats[best].time} ms</strong>
        </div>
        <div class="verdict-badges">${badges}</div>
        <p class="verdict-note">
            BFS &amp; Dijkstra always guarantee the <em>optimal</em> path on uniform-cost grids.
            A★ is equally optimal but faster thanks to the Manhattan heuristic.
            Greedy is fastest but may find a sub-optimal path.
        </p>
    `;
}

// ─── Clear per-algo visual classes ───────────────────────────────
function clearAlgoClasses(algo) {
    document.querySelectorAll('.cell').forEach(cell => {
        // Bidirectional uses two separate visited-class names
        if (algo === 'bidir') {
            cell.classList.remove('visited-bidir-fwd', 'visited-bidir-bwd', 'path-bidir');
        } else {
            cell.classList.remove(`visited-${algo}`, `path-${algo}`);
        }
    });
}

// ─── Reset all visualisations ────────────────────────────────────
function resetVisualization() {
    // Use clearAlgoClasses so bidir's fwd/bwd classes are removed correctly
    ALGOS.forEach(a => clearAlgoClasses(a));

    document.getElementById('resultsSection').style.display = 'none';
    document.getElementById('finalVerdict').innerHTML = '';
    ALGOS.forEach(a => stats[a] = emptyStats());

    ALGOS.forEach(a => {
        ['steps','nodes','time','memory','tc','sc'].forEach(m => {
            const el = document.getElementById(`${a}-${m}`);
            if (el) el.innerText = '—';
        });
    });
}

// ─── Delay helper ────────────────────────────────────────────────
function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

// ─── Auto-generate on load ───────────────────────────────────────
window.addEventListener('DOMContentLoaded', generateMaze);