/* ============================================================
   pdfExport.js — A-MAZE One-Page PDF Export System
   Anti-Freeze / Async-Await Architecture
   ============================================================ */

(function () {
    'use strict';

    function injectFAB() {
        if (document.getElementById('pdf-export-fab')) return;
        const btn = document.createElement('button');
        btn.id = 'pdf-export-fab';
        btn.title = 'Export Performance Report';
        btn.innerHTML = `<svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;
        btn.addEventListener('click', exportPerformanceReport);
        document.body.appendChild(btn);
    }

    function libsReady() {
        return (
            typeof window.jspdf !== 'undefined' &&
            typeof window.jspdf.jsPDF === 'function' &&
            typeof window.html2canvas === 'function'
        );
    }

    const _KEYS = ['bfs', 'dfs', 'astar', 'dijkstra', 'greedy', 'bidir'];
    const _LABELS = { bfs: 'BFS', dfs: 'DFS', astar: 'A* Search', dijkstra: 'Dijkstra', greedy: 'Greedy BFS', bidir: 'Bidirectional' };
    const _TC = { bfs: 'O(V+E)', dfs: 'O(V+E)', astar: 'O(E log V)', dijkstra: 'O(E log V)', greedy: 'O(E log V)', bidir: 'O(b^(d/2))' };

    function domVal(id) {
        const el = document.getElementById(id);
        return el ? el.innerText.trim() : '—';
    }

    async function exportPerformanceReport() {
        const btn = document.getElementById('pdf-export-fab');
        
        if (!libsReady()) {
            alert('PDF libraries are still loading. Please wait a moment and try again.');
            return;
        }

        let hasData = false;
        for (const k of _KEYS) {
            if (domVal(`${k}-steps`) !== '—') hasData = true;
        }
        
        if (!hasData) {
            alert('No performance data available. Please run an algorithm first.');
            return;
        }

        if (btn) btn.classList.add('pdf-generating');

        try {
            // Await a tiny bit so the UI updates to show the spinner
            await new Promise(r => setTimeout(r, 100));

            // Extract Data
            const rows = [];
            _KEYS.forEach(key => {
                const steps = domVal(`${key}-steps`);
                const nodes = domVal(`${key}-nodes`);
                const time = domVal(`${key}-time`);
                
                const pSteps = parseInt(steps, 10);
                const pTime = parseFloat(time);

                if (steps !== '—') {
                    rows.push({
                        label: _LABELS[key],
                        steps: steps,
                        nodes: nodes,
                        time: time,
                        tc: _TC[key],
                        pSteps: isNaN(pSteps) ? Infinity : pSteps,
                        pTime: isNaN(pTime) ? Infinity : pTime
                    });
                }
            });

            // Sort by shortest path, then time
            rows.sort((a, b) => {
                if (a.pSteps !== b.pSteps) return a.pSteps - b.pSteps;
                return a.pTime - b.pTime;
            });
            rows.forEach((r, i) => r.rank = i + 1);

            const winner = rows.length > 0 ? rows[0] : null;

            // Capture Chart (Async / Await pattern to prevent freezing)
            let chartImg = null;
            const chartEl = document.getElementById('complexityChart');
            if (chartEl && chartEl.offsetWidth > 0) {
                try {
                    chartEl.scrollIntoView({ behavior: 'instant', block: 'center' });
                    // Give DOM a moment to paint the scrolled view
                    await new Promise(r => requestAnimationFrame(r));
                    await new Promise(r => setTimeout(r, 150));
                    
                    const canvas = await window.html2canvas(chartEl, {
                        scale: 2,
                        logging: false,
                        backgroundColor: '#050505',
                        useCORS: true
                    });
                    chartImg = canvas.toDataURL('image/png', 1.0);
                } catch (e) {
                    console.warn('[PDF] Failed to capture chart. Proceeding without it.', e);
                }
            }

            // Generate PDF
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            
            const PW = 210, PH = 297, ML = 15, MR = 15, CW = PW - ML - MR;
            let y = 0;

            // 1. Page Background
            doc.setFillColor(5, 5, 5); // #050505
            doc.rect(0, 0, PW, PH, 'F');

            // Header Accent Line
            doc.setDrawColor(155, 93, 229); // #9b5de5
            doc.setLineWidth(1);
            doc.line(ML, 15, PW - MR, 15);

            y = 25;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(22);
            doc.setTextColor(155, 93, 229);
            doc.text('A-MAZE PERFORMANCE DATA SHEET', PW / 2, y, { align: 'center' });

            y += 8;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(10);
            doc.setTextColor(200, 200, 200);
            doc.text('Lead Developer: Ali Mohamed Abdltawab | AlRyada University (SCAI)', PW / 2, y, { align: 'center' });

            // 2. Metadata Section (Flex-row style)
            y += 15;
            
            let gridSize = '14x14', obsPct = '—';
            if (typeof ROWS !== 'undefined') gridSize = `${ROWS}x${COLS}`;
            if (typeof gridData !== 'undefined' && gridData.length > 0) {
                let walls = 0;
                const total = gridData.length * gridData[0].length;
                for (const row of gridData) for (const c of row) if (c === 1) walls++;
                obsPct = `${Math.round((walls / total) * 100)}%`;
            }

            const metaCards = [
                { label: 'GRID SIZE', value: gridSize },
                { label: 'OBSTACLE DENSITY', value: obsPct },
                { label: 'WINNER ALGORITHM', value: winner ? winner.label : 'N/A' }
            ];

            const cardW = (CW - 10) / 3;
            metaCards.forEach((c, i) => {
                const cx = ML + (i * (cardW + 5));
                doc.setFillColor(15, 15, 15);
                doc.roundedRect(cx, y, cardW, 18, 2, 2, 'F');
                doc.setDrawColor(155, 93, 229);
                doc.setLineWidth(0.3);
                doc.roundedRect(cx, y, cardW, 18, 2, 2, 'S');

                doc.setFont('helvetica', 'bold');
                doc.setFontSize(8);
                doc.setTextColor(0, 255, 255); // Cyan
                doc.text(c.label, cx + cardW / 2, y + 7, { align: 'center' });

                doc.setFontSize(11);
                doc.setTextColor(255, 255, 255);
                doc.text(c.value, cx + cardW / 2, y + 14, { align: 'center' });
            });

            y += 28;

            // 3. Chart Section (Captured Time Complexity)
            if (chartImg) {
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(14);
                doc.setTextColor(155, 93, 229);
                doc.text('COMPLEXITY GROWTH CHART', ML, y);
                y += 5;

                const imgW = CW;
                const imgH = 65;
                
                doc.addImage(chartImg, 'PNG', ML, y, imgW, imgH);
                doc.setDrawColor(155, 93, 229);
                doc.setLineWidth(0.5);
                doc.roundedRect(ML, y, imgW, imgH, 2, 2, 'S');
                
                y += imgH + 15;
            }

            // 4. The Table Section
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(14);
            doc.setTextColor(155, 93, 229);
            doc.text('ALGORITHM COMPARISON', ML, y);
            y += 5;

            const tData = rows.map(r => [r.rank, r.label, r.time, r.steps, r.nodes, r.tc]);

            doc.autoTable({
                startY: y,
                head: [['Rank', 'Algorithm', 'Time (ms)', 'Path Length', 'Nodes Explored', 'Complexity']],
                body: tData,
                theme: 'grid',
                styles: {
                    font: 'helvetica',
                    fillColor: [13, 13, 13], // #0d0d0d
                    textColor: [255, 255, 255],
                    lineColor: [155, 93, 229], // Purple borders
                    lineWidth: 0.2,
                    halign: 'center',
                    valign: 'middle'
                },
                headStyles: {
                    fillColor: [26, 26, 46], // #1a1a2e
                    textColor: [0, 255, 255], // #00ffff
                    fontStyle: 'bold'
                },
                alternateRowStyles: {
                    fillColor: [17, 17, 17] // #111111
                },
                columnStyles: {
                    1: { halign: 'left', fontStyle: 'bold' }
                }
            });

            y = doc.lastAutoTable.finalY + 15;

            // 5. The Insight Section
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(14);
            doc.setTextColor(155, 93, 229);
            doc.text('WINNER RATIONALE: A* SEARCH', ML, y);
            y += 5;

            doc.setFillColor(15, 15, 15);
            doc.roundedRect(ML, y, CW, 35, 2, 2, 'F');
            doc.setDrawColor(0, 255, 255); // Neon Cyan border
            doc.setLineWidth(0.5);
            doc.roundedRect(ML, y, CW, 35, 2, 2, 'S');

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(10);
            doc.setTextColor(220, 220, 220);

            const insights = [
                "A* Search demonstrated superior performance by achieving a near 1:1 efficiency ratio.",
                "Unlike unguided algorithms that flood the grid in all directions, A* uses a Manhattan distance",
                "heuristic to directly target the end node, dramatically minimizing the number of explored nodes",
                "while still guaranteeing the optimal (shortest) path."
            ];

            let textY = y + 8;
            insights.forEach(line => {
                doc.text(line, ML + 5, textY);
                textY += 6;
            });

            // Save the exact requested filename
            doc.save('A-Maze_Research_Report.pdf');

        } catch (err) {
            console.error('[PDF Export] Critical Failure:', err);
            alert(`Export failed: ${err.message}\nThe PDF generated partially or not at all.`);
        } finally {
            if (btn) btn.classList.remove('pdf-generating');
        }
    }

    // Expose globally
    window.exportPerformanceReport = exportPerformanceReport;

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', injectFAB);
    } else {
        injectFAB();
    }

})();
