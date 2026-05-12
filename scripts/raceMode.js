/* ============================================================
   raceMode.js  —  Race Mode logic
   Runs all 6 algorithms simultaneously on identical grids
   ============================================================ */

const RACE_ALGOS = [
    { id:'bfs',      label:'BFS',           icon:'◎', color:'#4fc3f7', rgb:'79,195,247',   pathClass:'path-bfs',      fn: (g)=>AlgoEngine.algoBFS(g) },
    { id:'dfs',      label:'DFS',           icon:'◈', color:'#ce93d8', rgb:'206,147,216',  pathClass:'path-dfs',      fn: (g)=>AlgoEngine.algoDFS(g) },
    { id:'astar',    label:'A*',            icon:'★', color:'#5eead4', rgb:'94,234,212',   pathClass:'path-astar',    fn: (g)=>AlgoEngine.algoAStar(g) },
    { id:'dijkstra', label:'Dijkstra',      icon:'◉', color:'#fbbf24', rgb:'251,191,36',   pathClass:'path-dijkstra', fn: (g)=>AlgoEngine.algoDijkstra(g) },
    { id:'greedy',   label:'Greedy',        icon:'⚡', color:'#f87171', rgb:'248,113,113',  pathClass:'path-greedy',   fn: (g)=>AlgoEngine.algoGreedy(g) },
    { id:'bidir',    label:'Bidirectional', icon:'⇄', color:'#a3e635', rgb:'163,230,53',   pathClass:'path-bidir',    fn: (g)=>AlgoEngine.algoBidirectional(g) },
];

let raceGrid    = [];
let raceRunners = [];
let raceFinished = false;
let raceStartTime = 0;
let raceAnimSpeed = 14;
let raceResults  = [];

/* ─── Build shared maze ─────────────────────────────────── */
function buildRaceGrid() {
    raceGrid = AlgoEngine.generateMazeData();
    raceResults  = [];
    raceFinished = false;
    RACE_ALGOS.forEach(algo => renderRaceCard(algo));
    document.getElementById('winnerBanner').classList.remove('visible');
    document.getElementById('rankingSection').style.display = 'none';
}

/* ─── Render one race card ──────────────────────────────── */
function renderRaceCard(algo) {
    const card = document.getElementById(`race-card-${algo.id}`);
    if (!card) return;
    card.style.setProperty('--algo-color', algo.color);
    card.style.setProperty('--algo-rgb', algo.rgb);
    card.classList.remove('winner-card', 'running', 'completed');

    // Reset grid
    const gridEl = card.querySelector('.race-mini-grid');
    gridEl.innerHTML = '';
    for (let r = 0; r < 14; r++) {
        for (let c = 0; c < 14; c++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.id = `rc-${algo.id}-${r}-${c}`;
            if (raceGrid[r][c] === 1) cell.classList.add('wall');
            gridEl.appendChild(cell);
        }
    }
    const start = document.getElementById(`rc-${algo.id}-0-0`);
    const end   = document.getElementById(`rc-${algo.id}-13-13`);
    if (start) start.classList.add('start');
    if (end)   end.classList.add('end');

    // Reset stats & badge
    const badge = card.querySelector('.race-status-badge');
    badge.textContent = 'WAITING';
    badge.className   = 'race-status-badge status-waiting';
    card.querySelector('.stat-nodes').textContent = '0';
    card.querySelector('.stat-path').textContent  = '—';
    card.querySelector('.stat-time').textContent  = '—';
    // Reset complexity displays
    const tcEl = card.querySelector('.stat-tc');
    const scEl = card.querySelector('.stat-sc');
    if (tcEl) tcEl.textContent = '—';
    if (scEl) scEl.textContent = '—';
}

/* ─── Start race ────────────────────────────────────────── */
function startRace() {
    if (raceGrid.length === 0) buildRaceGrid();
    raceFinished  = false;
    raceResults   = [];
    raceStartTime = performance.now();

    RACE_ALGOS.forEach((algo, idx) => {
        setStatus(algo.id, 'searching');
        animateAlgo(algo, idx);
    });
}

/* ─── Per-algo animator ─────────────────────────────────── */
function animateAlgo(algo, algoIndex) {
    const result  = algo.fn(raceGrid);
    const visited = (algo.id === 'bidir')
        ? [...result.fwdVisited, ...result.bwdVisited]
        : result.visited;
    const path    = result.path;

    let vi    = 0;
    let speed = raceAnimSpeed;

    function step() {
        if (vi < visited.length) {
            const [r,c] = visited[vi++];
            const cell  = document.getElementById(`rc-${algo.id}-${r}-${c}`);
            if (cell && !cell.classList.contains('start') && !cell.classList.contains('end')) {
                const visClass = algo.id === 'bidir' ? 'visited-bidir-fwd' : `visited-${algo.id}`;
                cell.classList.add(visClass);
            }
            // Live counter
            const card = document.getElementById(`race-card-${algo.id}`);
            if (card) card.querySelector('.stat-nodes').textContent = vi;

            AudioSystem.nodeLit(algoIndex);
            setTimeout(step, speed);
        } else {
            // Draw path
            const elapsed = +(performance.now() - raceStartTime).toFixed(1);
            const card    = document.getElementById(`race-card-${algo.id}`);

            if (path.length > 0) {
                path.forEach(([r,c]) => {
                    const cell = document.getElementById(`rc-${algo.id}-${r}-${c}`);
                    if (cell && !cell.classList.contains('start') && !cell.classList.contains('end')) {
                        cell.classList.add(algo.pathClass);
                    }
                });
                setStatus(algo.id, 'completed');
                if (card) card.classList.add('completed');
                updateRaceCard(algo.id, { nodes: visited.length, path: path.length - 1, time: elapsed });
            } else {
                setStatus(algo.id, 'failed');
                updateRaceCard(algo.id, { nodes: visited.length, path: '✗', time: elapsed });
            }

            raceResults.push({ algo, nodes: visited.length, path: path.length, time: elapsed, found: result.found });

            if (raceResults.length === RACE_ALGOS.length) {
                declareWinner();
            } else if (!raceFinished && result.found) {
                raceFinished = true;
            }
        }
    }
    step();
}

/* ─── Update race card stats ────────────────────────────── */
function updateRaceCard(id, { nodes, path, time }) {
    const card = document.getElementById(`race-card-${id}`);
    if (!card) return;
    card.querySelector('.stat-nodes').textContent = nodes;
    card.querySelector('.stat-path').textContent  = path;
    card.querySelector('.stat-time').textContent  = `${time}ms`;

    // Inject theoretical complexity values
    if (typeof ComplexityEngine !== 'undefined') {
        const cplx = ComplexityEngine.getComplexity(id);
        const tcEl = card.querySelector('.stat-tc');
        const scEl = card.querySelector('.stat-sc');
        if (tcEl) { tcEl.textContent = cplx.tc; tcEl.title = `Time Complexity: ${cplx.tcFull}`; }
        if (scEl) { scEl.textContent = cplx.sc; scEl.title = `Space Complexity: ${cplx.scFull}`; }
    }
}

/* ─── Set status badge ──────────────────────────────────── */
function setStatus(id, status) {
    const card = document.getElementById(`race-card-${id}`);
    if (!card) return;
    const badge = card.querySelector('.race-status-badge');
    badge.textContent = status === 'winner' ? '🏆 WINNER' : status.toUpperCase();
    badge.className   = `race-status-badge status-${status}`;
    if (status === 'searching') card.classList.add('running');
}

/* ─── Declare winner & rankings ─────────────────────────── */
function declareWinner() {
    const sorted = [...raceResults].sort((a,b) => {
        if (a.found && !b.found) return -1;
        if (!a.found && b.found) return 1;
        if (!a.found && !b.found) return 0;
        return a.time - b.time;
    });

    const winner = sorted[0];
    if (!winner || !winner.found) return;

    // Highlight winner card
    const winCard = document.getElementById(`race-card-${winner.algo.id}`);
    if (winCard) {
        winCard.classList.add('winner-card');
        winCard.classList.remove('completed', 'running');
    }
    setStatus(winner.algo.id, 'winner');

    // Particle burst on winner card
    if (winCard) {
        const rect = winCard.getBoundingClientRect();
        UIEffects.confettiBurst(rect.left + rect.width / 2, rect.top + rect.height / 3, 60);
    }

    // Banner
    const banner = document.getElementById('winnerBanner');
    banner.style.setProperty('--algo-color', winner.algo.color);
    document.getElementById('winnerAlgoName').textContent = `${winner.algo.icon} ${winner.algo.label}`;
    document.getElementById('winnerAlgoName').style.color = winner.algo.color;
    document.getElementById('winnerTime').textContent     = `${winner.time}ms`;
    document.getElementById('winnerTime').style.color     = winner.algo.color;
    document.getElementById('winnerPath').textContent     = winner.path > 0 ? winner.path - 1 : '—';
    document.getElementById('winnerPath').style.color     = winner.algo.color;
    document.getElementById('winnerNodes').textContent    = winner.nodes;
    document.getElementById('winnerNodes').style.color    = winner.algo.color;
    banner.classList.add('visible');

    // Confetti on banner
    const bannerRect = banner.getBoundingClientRect();
    UIEffects.confettiBurst(bannerRect.left + bannerRect.width / 2, bannerRect.top + 60, 80);
    AudioSystem.init();
    AudioSystem.winnerFanfare();

    // Rankings table
    buildRankings(sorted);
    document.getElementById('rankingSection').style.display = 'block';
    document.getElementById('rankingSection').style.animation = 'slideUp .6s ease';
}

/* ─── Ranking table ─────────────────────────────────────── */
function buildRankings(sorted) {
    const tbody = document.getElementById('rankTableBody');
    tbody.innerHTML = '';
    sorted.forEach((r, i) => {
        const rankClass = i === 0 ? 'rank-1' : i === 1 ? 'rank-2' : i === 2 ? 'rank-3' : '';
        const medal     = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i+1}`;
        // Get complexity values for this algorithm
        const cplx = (typeof ComplexityEngine !== 'undefined')
            ? ComplexityEngine.getComplexity(r.algo.id)
            : { tc: '—', sc: '—' };
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><span class="rank-badge ${rankClass}">${medal}</span></td>
            <td style="color:${r.algo.color};font-weight:700">${r.algo.icon} ${r.algo.label}</td>
            <td style="font-family:'JetBrains Mono',monospace;color:${r.algo.color}">${r.found ? r.time+'ms' : 'DNF'}</td>
            <td style="font-family:'JetBrains Mono',monospace;color:${r.algo.color}">${r.found && r.path > 0 ? r.path - 1 : '✗'}</td>
            <td style="font-family:'JetBrains Mono',monospace;color:${r.algo.color}">${r.nodes}</td>
            <td style="font-family:'JetBrains Mono',monospace;color:${r.algo.color}" title="Time Complexity: ${cplx.tc}">${cplx.tc}</td>
            <td style="font-family:'JetBrains Mono',monospace;color:${r.algo.color}" title="Space Complexity: ${cplx.sc}">${cplx.sc}</td>
        `;
        tbody.appendChild(tr);
    });
}

/* ─── Reset race ────────────────────────────────────────── */
function resetRace() {
    raceGrid     = [];
    raceFinished = false;
    raceResults  = [];
    buildRaceGrid();
    document.getElementById('winnerBanner').classList.remove('visible');
    document.getElementById('rankingSection').style.display = 'none';
}

window.RaceMode = { buildRaceGrid, startRace, resetRace };
