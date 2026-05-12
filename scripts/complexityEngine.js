/* ============================================================
   complexityEngine.js  —  Algorithm Complexity Analysis Engine
   Provides simplified asymptotic complexity values and real
   observed analytics for all supported algorithms.

   Notation convention (n = total searchable cells in maze):
     BFS          : Time O(n),        Space O(n)
     DFS          : Time O(n),        Space O(n)
     A*           : Time O(n log n),  Space O(n)
     Dijkstra     : Time O(n log n),  Space O(n)
     Greedy BFS   : Time O(n log n),  Space O(n)
     Bidirectional: Time O(√n),       Space O(√n)
   ============================================================ */

const ComplexityEngine = (() => {
    'use strict';

    /* ── Immutable theoretical complexity table ────────────── */
    const COMPLEXITY_MAP = Object.freeze({
        bfs:      { tc: 'O(n)',        sc: 'O(n)',       tcFull: 'O(n) — visits each cell at most once',            scFull: 'O(n) — queue holds up to n cells'              },
        dfs:      { tc: 'O(n)',        sc: 'O(n)',       tcFull: 'O(n) — visits each cell at most once',            scFull: 'O(n) — call stack depth up to n'               },
        astar:    { tc: 'O(n log n)',  sc: 'O(n)',       tcFull: 'O(n log n) — priority queue over n cells',        scFull: 'O(n) — open/closed sets hold up to n cells'    },
        dijkstra: { tc: 'O(n log n)',  sc: 'O(n)',       tcFull: 'O(n log n) — priority queue over n cells',        scFull: 'O(n) — distance array + priority queue'        },
        greedy:   { tc: 'O(n log n)',  sc: 'O(n)',       tcFull: 'O(n log n) — heuristic priority queue, n cells',  scFull: 'O(n) — open set holds up to n cells'           },
        bidir:    { tc: 'O(\u221an)',       sc: 'O(\u221an)',      tcFull: 'O(√n) — two fronts each exploring √n cells',       scFull: 'O(√n) — each frontier holds up to √n cells'    },
    });

    /* ── Validate that a key exists before rendering ───────── */
    function getComplexity(algoKey) {
        const key = algoKey.toLowerCase();
        if (!COMPLEXITY_MAP[key]) {
            console.warn(`[ComplexityEngine] Unknown algorithm key: "${algoKey}"`);
            return { tc: '—', sc: '—', tcFull: '—', scFull: '—' };
        }
        return COMPLEXITY_MAP[key];
    }

    /* ── Compute real observed analytics from run data ─────── */
    /*
       Parameters:
         algoKey   — string id of the algorithm
         gridData  — 2D array (0=open, 1=wall)
         nodesExplored — integer count of nodes visited
         pathLength    — integer steps in final path (0 if unreachable)
         runtimeMs     — float measured wall-clock time in ms
    */
    function computeAnalytics(algoKey, gridData, nodesExplored, pathLength, runtimeMs) {
        const rows = gridData.length;
        const cols = rows > 0 ? gridData[0].length : 0;

        /* Count traversable cells (V) */
        let V = 0;
        for (let r = 0; r < rows; r++)
            for (let c = 0; c < cols; c++)
                if (gridData[r][c] === 0) V++;

        /* Approximate edge count (E) for 8-directional grid */
        /* Each open cell contributes edges to open neighbours */
        let E = 0;
        const DIRS8 = [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (gridData[r][c] !== 0) continue;
                for (const [dr, dc] of DIRS8) {
                    const nr = r + dr, nc = c + dc;
                    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && gridData[nr][nc] === 0)
                        E++;
                }
            }
        }
        /* Each edge counted from both endpoints; E is undirected count */
        E = Math.floor(E / 2);

        /* Search coverage = nodes explored / total traversable cells */
        const coveragePct = V > 0 ? +((nodesExplored / V) * 100).toFixed(1) : 0;

        /* Path efficiency = path length / nodes explored (higher = more efficient) */
        const pathEff = nodesExplored > 0 && pathLength > 0
            ? +((pathLength / nodesExplored) * 100).toFixed(1)
            : 0;

        /* Branching factor approximation = E / V (average neighbours per node) */
        const branchFactor = V > 0 ? +(E / V).toFixed(2) : 0;

        /* Memory footprint estimate: each node record ~ 64 bytes */
        const memFootprintKB = +((nodesExplored * 64) / 1024).toFixed(2);

        /* Runtime scaling indicator: ms per explored node */
        const msPerNode = nodesExplored > 0
            ? +((runtimeMs === 'N/A' ? 0 : runtimeMs) / nodesExplored).toFixed(4)
            : 0;

        return Object.freeze({
            V,
            E,
            coveragePct,
            pathEff,
            branchFactor,
            memFootprintKB,
            msPerNode,
        });
    }

    /* ── Public API ─────────────────────────────────────────── */
    return Object.freeze({ getComplexity, computeAnalytics, COMPLEXITY_MAP });
})();

/* Expose globally */
window.ComplexityEngine = ComplexityEngine;
