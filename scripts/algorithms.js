/* ============================================================
   algorithms.js  —  Pure pathfinding engine (no DOM, no delays)
   Returns { visited: [[r,c],...], path: [[r,c],...], nodes, time }
   All internal constants are scoped within the IIFE.
   ============================================================ */

(function() {
    const ROWS = 14, COLS = 14;
    const DIRS8 = [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
    const DIRS4 = [[0,1],[1,0],[0,-1],[-1,0]];

    /* ── BFS ─────────────────────────────────────────────────────── */
    function algoBFS(grid, sr=0, sc=0, er=13, ec=13) {
        const t0 = performance.now();
        const visited = [];
        const seen = new Set([`${sr}-${sc}`]);
        const queue = [{ r:sr, c:sc, p:[] }];
        let nodes = 0, peakQ = 0;

        while (queue.length) {
            if (queue.length > peakQ) peakQ = queue.length;
            const { r, c, p } = queue.shift();
            nodes++;
            if (r === er && c === ec) {
                return { visited, path:[...p,[r,c]], nodes, time: +(performance.now()-t0).toFixed(2), memory: peakQ, found: true };
            }
            for (const [dr,dc] of DIRS8) {
                const nr=r+dr, nc=c+dc, key=`${nr}-${nc}`;
                if (nr<0||nr>=ROWS||nc<0||nc>=COLS||grid[nr][nc]===1||seen.has(key)) continue;
                seen.add(key);
                visited.push([nr,nc]);
                queue.push({ r:nr, c:nc, p:[...p,[r,c]] });
            }
        }
        return { visited, path:[], nodes, time: +(performance.now()-t0).toFixed(2), memory: peakQ, found: false };
    }

    /* ── DFS ─────────────────────────────────────────────────────── */
    function algoDFS(grid, sr=0, sc=0, er=13, ec=13) {
        const t0 = performance.now();
        const visitedArr = [];
        const seen = new Set();
        let nodes = 0, peakDepth = 0, foundPath = null;

        function dfs(r,c,p,depth) {
            if (foundPath) return;
            nodes++;
            if (depth > peakDepth) peakDepth = depth;
            seen.add(`${r}-${c}`);
            if (r !== sr || c !== sc) visitedArr.push([r,c]);
            if (r===er && c===ec) { foundPath=[...p,[r,c]]; return; }
            for (const [dr,dc] of DIRS4) {
                const nr=r+dr, nc=c+dc;
                if (nr<0||nr>=ROWS||nc<0||nc>=COLS||grid[nr][nc]===1||seen.has(`${nr}-${nc}`)) continue;
                dfs(nr,nc,[...p,[r,c]],depth+1);
            }
        }
        dfs(sr,sc,[],0);
        return { visited:visitedArr, path:foundPath||[], nodes, time:+(performance.now()-t0).toFixed(2), memory:peakDepth, found:!!foundPath };
    }

    /* ── A* ──────────────────────────────────────────────────────── */
    function algoAStar(grid, sr=0, sc=0, er=13, ec=13) {
        const t0 = performance.now();
        const visitedArr = [];
        const h = (r,c) => Math.abs(r-er)+Math.abs(c-ec);
        const gScore = Array.from({length:ROWS},()=>Array(COLS).fill(Infinity));
        const pathMap = Array.from({length:ROWS},()=>Array(COLS).fill(null));
        gScore[sr][sc]=0;
        let open=[{r:sr,c:sc,g:0,f:h(sr,sc)}], nodes=0, peakOpen=0;

        while (open.length) {
            open.sort((a,b)=>a.f-b.f);
            if (open.length > peakOpen) peakOpen=open.length;
            const {r,c,g} = open.shift();
            nodes++;
            if (g > gScore[r][c]) continue;
            if (r!==sr||c!==sc) visitedArr.push([r,c]);
            if (r===er && c===ec) {
                let path=[], cur=[r,c];
                while(cur){path.push(cur);cur=pathMap[cur[0]][cur[1]];}
                path.reverse();
                return { visited:visitedArr, path, nodes, time:+(performance.now()-t0).toFixed(2), memory:peakOpen, found:true };
            }
            for (const [dr,dc] of DIRS8) {
                const nr=r+dr,nc=c+dc;
                if (nr<0||nr>=ROWS||nc<0||nc>=COLS||grid[nr][nc]===1) continue;
                const ng=g+1;
                if (ng<gScore[nr][nc]) {
                    gScore[nr][nc]=ng; pathMap[nr][nc]=[r,c];
                    open.push({r:nr,c:nc,g:ng,f:ng+h(nr,nc)});
                }
            }
        }
        return { visited:visitedArr, path:[], nodes, time:+(performance.now()-t0).toFixed(2), memory:peakOpen, found:false };
    }

    /* ── Dijkstra ────────────────────────────────────────────────── */
    function algoDijkstra(grid, sr=0, sc=0, er=13, ec=13) {
        const t0 = performance.now();
        const visitedArr = [];
        const dist = Array.from({length:ROWS},()=>Array(COLS).fill(Infinity));
        const pathMap = Array.from({length:ROWS},()=>Array(COLS).fill(null));
        dist[sr][sc]=0;
        let open=[{r:sr,c:sc,d:0}], nodes=0, peakOpen=0;

        while (open.length) {
            open.sort((a,b)=>a.d-b.d);
            if (open.length > peakOpen) peakOpen=open.length;
            const {r,c,d}=open.shift();
            nodes++;
            if (d>dist[r][c]) continue;
            if (r!==sr||c!==sc) visitedArr.push([r,c]);
            if (r===er && c===ec) {
                let path=[], cur=[r,c];
                while(cur){path.push(cur);cur=pathMap[cur[0]][cur[1]];}
                path.reverse();
                return { visited:visitedArr, path, nodes, time:+(performance.now()-t0).toFixed(2), memory:peakOpen, found:true };
            }
            for (const [dr,dc] of DIRS8) {
                const nr=r+dr,nc=c+dc;
                if (nr<0||nr>=ROWS||nc<0||nc>=COLS||grid[nr][nc]===1) continue;
                const nd=d+1;
                if (nd<dist[nr][nc]) {
                    dist[nr][nc]=nd; pathMap[nr][nc]=[r,c];
                    open.push({r:nr,c:nc,d:nd});
                }
            }
        }
        return { visited:visitedArr, path:[], nodes, time:+(performance.now()-t0).toFixed(2), memory:peakOpen, found:false };
    }

    /* ── Greedy Best-First ───────────────────────────────────────── */
    function algoGreedy(grid, sr=0, sc=0, er=13, ec=13) {
        const t0 = performance.now();
        const visitedArr = [];
        const h = (r,c) => Math.abs(r-er)+Math.abs(c-ec);
        const seen = new Set([`${sr}-${sc}`]);
        const pathMap = Array.from({length:ROWS},()=>Array(COLS).fill(null));
        let open=[{r:sr,c:sc,h:h(sr,sc)}], nodes=0, peakOpen=0;

        while (open.length) {
            open.sort((a,b)=>a.h-b.h);
            if (open.length > peakOpen) peakOpen=open.length;
            const {r,c}=open.shift();
            nodes++;
            if (r!==sr||c!==sc) visitedArr.push([r,c]);
            if (r===er && c===ec) {
                let path=[], cur=[r,c];
                while(cur){path.push(cur);cur=pathMap[cur[0]][cur[1]];}
                path.reverse();
                return { visited:visitedArr, path, nodes, time:+(performance.now()-t0).toFixed(2), memory:peakOpen, found:true };
            }
            for (const [dr,dc] of DIRS8) {
                const nr=r+dr,nc=c+dc,key=`${nr}-${nc}`;
                if (nr<0||nr>=ROWS||nc<0||nc>=COLS||grid[nr][nc]===1||seen.has(key)) continue;
                seen.add(key); pathMap[nr][nc]=[r,c];
                visitedArr.push([nr,nc]);
                open.push({r:nr,c:nc,h:h(nr,nc)});
            }
        }
        return { visited:visitedArr, path:[], nodes, time:+(performance.now()-t0).toFixed(2), memory:peakOpen, found:false };
    }

    /* ── Bidirectional BFS ───────────────────────────────────────── */
    function algoBidirectional(grid, sr=0, sc=0, er=13, ec=13) {
        const t0 = performance.now();
        const fwdVisitedArr=[], bwdVisitedArr=[];
        const fwdMap=new Map([[`${sr}-${sc}`,null]]);
        const bwdMap=new Map([[`${er}-${ec}`,null]]);
        let fwdQ=[{r:sr,c:sc}], bwdQ=[{r:er,c:ec}];
        let nodes=0, peakFront=0, meetKey=null;

        function trace(map,fromKey) {
            const p=[]; let cur=fromKey;
            while(cur!==null){p.push(cur.split('-').map(Number));cur=map.get(cur);}
            return p;
        }

        outer: while(fwdQ.length||bwdQ.length) {
            const fwdNext=[];
            for(const {r,c} of fwdQ) {
                nodes++;
                for(const [dr,dc] of DIRS8) {
                    const nr=r+dr,nc=c+dc,key=`${nr}-${nc}`;
                    if(nr<0||nr>=ROWS||nc<0||nc>=COLS||grid[nr][nc]===1||fwdMap.has(key)) continue;
                    fwdMap.set(key,`${r}-${c}`);
                    fwdVisitedArr.push([nr,nc]);
                    fwdNext.push({r:nr,c:nc});
                    if(bwdMap.has(key)){meetKey=key;break outer;}
                }
            }
            const bwdNext=[];
            for(const {r,c} of bwdQ) {
                nodes++;
                for(const [dr,dc] of DIRS8) {
                    const nr=r+dr,nc=c+dc,key=`${nr}-${nc}`;
                    if(nr<0||nr>=ROWS||nc<0||nc>=COLS||grid[nr][nc]===1||bwdMap.has(key)) continue;
                    bwdMap.set(key,`${r}-${c}`);
                    bwdVisitedArr.push([nr,nc]);
                    bwdNext.push({r:nr,c:nc});
                    if(fwdMap.has(key)){meetKey=key;break outer;}
                }
            }
            const f=fwdNext.length+bwdNext.length;
            if(f>peakFront)peakFront=f;
            fwdQ=fwdNext; bwdQ=bwdNext;
            if(!fwdQ.length&&!bwdQ.length) break;
        }

        if (!meetKey) return { fwdVisited:fwdVisitedArr, bwdVisited:bwdVisitedArr, path:[], nodes, time:+(performance.now()-t0).toFixed(2), memory:peakFront, found:false };

        const fwdPath=trace(fwdMap,meetKey).reverse();
        const bwdHalf=trace(bwdMap,meetKey); bwdHalf.reverse(); bwdHalf.shift();
        const path=[...fwdPath,...bwdHalf];

        return { fwdVisited:fwdVisitedArr, bwdVisited:bwdVisitedArr, path, nodes, time:+(performance.now()-t0).toFixed(2), memory:peakFront, found:true };
    }

    /* ── Maze generator ──────────────────────────────────────────── */
    function generateMazeData(rows=14,cols=14,density=0.25) {
        const grid=Array.from({length:rows},()=>Array(cols).fill(0));
        for(let r=0;r<rows;r++) for(let c=0;c<cols;c++) {
            if((r===0&&c===0)||(r===rows-1&&c===cols-1)) continue;
            if(Math.random()<density) grid[r][c]=1;
        }
        return grid;
    }

    /* Export to global namespace */
    window.AlgoEngine = {
        algoBFS, algoDFS, algoAStar, algoDijkstra, algoGreedy, algoBidirectional,
        generateMazeData,
        ROWS, COLS, DIRS8, DIRS4
    };
})();
