// assets/js/race-share.js — Interactive Race Share Sheet (Canvas PNG Card + Native Share + Copy Summary)
(function () {
    const SITE_BASE = 'https://glxc.uk';
    let currentState = { seasonKey: null, match: null };
    let modalEl = null;

    function getClubProfile(clubName) {
        if (!clubName || !window.glClubProfiles) return null;
        return window.glClubProfiles[clubName] || null;
    }

    function getFixtureData(seasonKey, matchNum) {
        const all = window.glResults || [];
        const rows = all.filter(r => r.season_key === seasonKey && Number(r.match) === Number(matchNum));
        if (!rows.length) return null;

        const men = rows.filter(r => r.gender === 'M').sort((a, b) => a.pos - b.pos);
        const women = rows.filter(r => r.gender === 'F').sort((a, b) => a.pos - b.pos);
        const clubsSet = new Set(rows.map(r => r.club).filter(c => c && c !== 'Unattached'));
        const clubs = Array.from(clubsSet).sort((a, b) => a.localeCompare(b));

        const standingsObj = window.FIXTURE_TEAM_STANDINGS
            ? window.FIXTURE_TEAM_STANDINGS[`${seasonKey}_m${matchNum}`]
            : null;

        let menDiv1 = null;
        let womenDiv1 = null;
        if (standingsObj && Array.isArray(standingsObj.divisions)) {
            standingsObj.divisions.forEach(d => {
                if ((d.division || '').includes('Division 1') && d.standings && d.standings.length) {
                    const top = d.standings[0];
                    if (d.gender === 'M') menDiv1 = top;
                    if (d.gender === 'F') womenDiv1 = top;
                }
            });
        }

        return {
            season: rows[0].season,
            seasonKey,
            match: Number(matchNum),
            venue: rows[0].venue,
            date: rows[0].date,
            total: rows.length,
            men,
            women,
            clubs,
            standingsObj,
            menDiv1,
            womenDiv1
        };
    }

    function findClubStanding(standingsObj, clubName, gender) {
        if (!standingsObj || !Array.isArray(standingsObj.divisions) || !clubName) return null;
        const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const target = norm(clubName);
        for (const d of standingsObj.divisions) {
            if (d.gender !== gender) continue;
            for (const s of (d.standings || [])) {
                const tNorm = norm(s.team);
                if (tNorm === target || tNorm.startsWith(target)) {
                    return { division: d.division, pos: s.pos, pts: s.pts, team: s.team };
                }
            }
        }
        return null;
    }

    function truncateText(ctx, text, maxW) {
        if (!text) return '';
        if (ctx.measureText(text).width <= maxW) return text;
        let t = text;
        while (t.length > 1 && ctx.measureText(t + '…').width > maxW) {
            t = t.slice(0, -1);
        }
        return t.trimEnd() + '…';
    }

    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    function drawCardBackground(ctx, W, H, clubFilter) {
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#042c28');
        grad.addColorStop(0.5, '#0b1d24');
        grad.addColorStop(1, '#0f172a');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Ambient glows
        const cProf = getClubProfile(clubFilter);
        const accentHex = (cProf && cProf.primary) ? cProf.primary : '#903A3D';

        const g1 = ctx.createRadialGradient(W * 0.9, H * 0.9, 20, W * 0.9, H * 0.9, W * 0.55);
        g1.addColorStop(0, accentHex + '44');
        g1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, W, H);

        const g2 = ctx.createRadialGradient(W * 0.1, H * 0.08, 20, W * 0.1, H * 0.08, W * 0.5);
        g2.addColorStop(0, 'rgba(0, 104, 94, 0.35)');
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, W, H);

        // Topographic contour lines
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
            ctx.beginPath();
            const baseY = H * 0.18 + i * 48;
            for (let x = W * 0.45; x <= W + 20; x += 20) {
                const y = baseY + Math.sin((x - W * 0.45) * 0.011 + i * 0.7) * 26;
                if (x === W * 0.45) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
        }
        ctx.restore();

        // Outer frame
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 2;
        roundRect(ctx, 18, 18, W - 36, H - 36, 24);
        ctx.stroke();
    }

    function drawRaceCard(canvas, fx, opts) {
        const format = opts.format || 'portrait'; // 'portrait' | 'landscape'
        const clubFilter = opts.club || '';
        const W = format === 'portrait' ? 1080 : 1200;
        const H = format === 'portrait' ? 1350 : 630;
        canvas.width = W;
        canvas.height = H;

        const ctx = canvas.getContext('2d');
        drawCardBackground(ctx, W, H, clubFilter);

        const pad = format === 'portrait' ? 56 : 50;

        // Top Brand Bar
        ctx.fillStyle = '#004942';
        ctx.strokeStyle = 'rgba(144, 58, 61, 0.85)';
        ctx.lineWidth = 2;
        roundRect(ctx, pad, 46, 52, 52, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px Newsreader, Georgia, serif';
        ctx.fillText('GL', pad + 11, 80);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 16px "JetBrains Mono", Menlo, monospace';
        ctx.fillText('JOHN H COLLINS GWENT CROSS COUNTRY LEAGUE', pad + 68, 68);
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 13px "JetBrains Mono", Menlo, monospace';
        ctx.fillText('OFFICIAL RESULTS ARCHIVE  •  GLXC.UK', pad + 68, 90);

        // Right Season/Race Pill
        const badgeTxt = `RACE ${fx.match} • ${fx.season}`;
        ctx.font = 'bold 15px "JetBrains Mono", Menlo, monospace';
        const bw = ctx.measureText(badgeTxt).width + 34;
        ctx.fillStyle = '#903A3D';
        roundRect(ctx, W - pad - bw, 50, bw, 40, 10);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(badgeTxt, W - pad - bw + 17, 75);

        // Venue Headline
        ctx.fillStyle = '#ffffff';
        ctx.font = format === 'portrait' ? 'bold 54px Newsreader, Georgia, serif' : 'bold 44px Newsreader, Georgia, serif';
        ctx.fillText(truncateText(ctx, fx.venue, W - pad * 2), pad, format === 'portrait' ? 168 : 154);

        // Club Spotlight Banner OR General Meta Strip
        const isClub = Boolean(clubFilter);
        const cProf = getClubProfile(clubFilter);
        const menList = isClub ? fx.men.filter(r => r.club === clubFilter) : fx.men;
        const womenList = isClub ? fx.women.filter(r => r.club === clubFilter) : fx.women;

        if (isClub) {
            const cPrimary = (cProf && cProf.primary) ? cProf.primary : '#10b981';
            ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
            ctx.strokeStyle = cPrimary;
            ctx.lineWidth = 2;
            const bY = format === 'portrait' ? 194 : 176;
            roundRect(ctx, pad, bY, W - pad * 2, 54, 12);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = cPrimary;
            ctx.beginPath();
            ctx.arc(pad + 26, bY + 27, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 22px Newsreader, Georgia, serif';
            ctx.fillText(truncateText(ctx, clubFilter, W - pad * 2 - 260), pad + 48, bY + 35);

            const clubTotal = menList.length + womenList.length;
            const cStats = `${fx.date}  •  ${clubTotal} Runners (${menList.length}M / ${womenList.length}F)`;
            ctx.fillStyle = '#cbd5e1';
            ctx.font = 'bold 14px "JetBrains Mono", Menlo, monospace';
            const sw = ctx.measureText(cStats).width;
            ctx.fillText(cStats, W - pad - 18 - sw, bY + 32);
        } else {
            ctx.fillStyle = '#cbd5e1';
            ctx.font = '500 22px Inter, Arial, sans-serif';
            const meta = `${fx.date}   •   ${fx.total.toLocaleString()} Finishers (${fx.men.length}M / ${fx.women.length}F)   •   ${fx.clubs.length} Clubs`;
            ctx.fillText(truncateText(ctx, meta, W - pad * 2), pad, format === 'portrait' ? 212 : 194);
        }

        // Helper to draw a podium/scorer row
        function drawRunnerRow(x, y, w, rankLabel, r, accentColor) {
            ctx.fillStyle = 'rgba(30, 41, 59, 0.55)';
            roundRect(ctx, x, y, w, format === 'portrait' ? 86 : 62, 12);
            ctx.fill();

            // Rank badge
            ctx.fillStyle = accentColor;
            ctx.font = 'bold 16px "JetBrains Mono", Menlo, monospace';
            ctx.fillText(rankLabel, x + 16, y + (format === 'portrait' ? 35 : 26));

            // Runner name
            ctx.fillStyle = '#ffffff';
            ctx.font = format === 'portrait' ? 'bold 25px Newsreader, Georgia, serif' : 'bold 20px Newsreader, Georgia, serif';
            ctx.fillText(truncateText(ctx, r.athlete, w - 185), x + 64, y + (format === 'portrait' ? 36 : 27));

            // Club dot + name (or overall pos in club mode)
            const prof = getClubProfile(r.club);
            const dotCol = (prof && prof.primary) ? prof.primary : accentColor;
            const subY = y + (format === 'portrait' ? 66 : 49);
            ctx.fillStyle = dotCol;
            ctx.beginPath();
            ctx.arc(x + 70, subY - 5, 5.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#94a3b8';
            ctx.font = format === 'portrait' ? '17px Inter, Arial, sans-serif' : '14px Inter, Arial, sans-serif';
            const subText = isClub
                ? `Overall #${r.pos}  •  ${r.age_cat || 'Senior'}`
                : `${r.club}  •  ${r.age_cat || 'Senior'}`;
            ctx.fillText(truncateText(ctx, subText, w - 185), x + 84, subY);

            // Time on right
            ctx.fillStyle = '#f8fafc';
            ctx.font = format === 'portrait' ? 'bold 24px "JetBrains Mono", Menlo, monospace' : 'bold 19px "JetBrains Mono", Menlo, monospace';
            const tStr = r.time || '—';
            const tw = ctx.measureText(tStr).width;
            ctx.fillText(tStr, x + w - 18 - tw, y + (format === 'portrait' ? 50 : 37));
        }

        if (format === 'portrait') {
            // PORTRAIT LAYOUT: Stacked Men & Women Top 3 + Team Summary
            const boxW = W - pad * 2;

            function drawSection(startY, title, color, list, teamNote) {
                ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
                ctx.strokeStyle = color + '66';
                ctx.lineWidth = 2;
                roundRect(ctx, pad, startY, boxW, 380, 18);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = color;
                ctx.font = 'bold 16px "JetBrains Mono", Menlo, monospace';
                ctx.fillText(title, pad + 24, startY + 34);

                if (teamNote) {
                    ctx.fillStyle = '#cbd5e1';
                    ctx.font = 'bold 14px "JetBrains Mono", Menlo, monospace';
                    const nw = ctx.measureText(teamNote).width;
                    ctx.fillText(truncateText(ctx, teamNote, boxW - 260), W - pad - 24 - Math.min(nw, boxW - 260), startY + 34);
                }

                const top3 = list.slice(0, 3);
                if (!top3.length) {
                    ctx.fillStyle = '#94a3b8';
                    ctx.font = '20px Inter, Arial, sans-serif';
                    ctx.fillText('No finishers recorded', pad + 24, startY + 110);
                } else {
                    top3.forEach((r, idx) => {
                        const label = isClub ? `#${r.pos}` : (idx === 0 ? '1st' : idx === 1 ? '2nd' : '3rd');
                        drawRunnerRow(pad + 20, startY + 56 + idx * 100, boxW - 40, label, r, color);
                    });
                }
            }

            let menTeamNote = '';
            let womenTeamNote = '';
            if (isClub) {
                const ms = findClubStanding(fx.standingsObj, clubFilter, 'M');
                const ws = findClubStanding(fx.standingsObj, clubFilter, 'F');
                if (ms) menTeamNote = `${ms.division.replace('Senior Men ', '')}: #${ms.pos} (${ms.pts.toLocaleString()} pts)`;
                if (ws) womenTeamNote = `${ws.division.replace('Senior Women ', '')}: #${ws.pos} (${ws.pts.toLocaleString()} pts)`;
            } else {
                if (fx.menDiv1) menTeamNote = `Div 1: ${fx.menDiv1.team} (${fx.menDiv1.pts.toLocaleString()} pts)`;
                if (fx.womenDiv1) womenTeamNote = `Div 1: ${fx.womenDiv1.team} (${fx.womenDiv1.pts.toLocaleString()} pts)`;
            }

            drawSection(280, isClub ? 'TOP CLUB MEN' : 'SENIOR MEN — PODIUM', '#34d399', menList, menTeamNote);
            drawSection(690, isClub ? 'TOP CLUB WOMEN' : 'SENIOR WOMEN — PODIUM', '#fb7185', womenList, womenTeamNote);

            // Macro stats bar at bottom
            const footY = 1115;
            ctx.strokeStyle = 'rgba(255,255,255,0.14)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(pad, footY);
            ctx.lineTo(W - pad, footY);
            ctx.stroke();

            ctx.fillStyle = '#94a3b8';
            ctx.font = 'bold 15px "JetBrains Mono", Menlo, monospace';
            ctx.fillText('FULL RESULTS, SPLITS & TEAM STANDINGS', pad, footY + 52);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 20px Newsreader, Georgia, serif';
            ctx.fillText(`glxc.uk/results.html?season=${fx.seasonKey}&match=${fx.match}`, pad, footY + 86);

            // CTA pill
            const cta = 'GWENT LEAGUE ARCHIVE';
            ctx.font = 'bold 15px "JetBrains Mono", Menlo, monospace';
            const cw = ctx.measureText(cta).width + 32;
            ctx.fillStyle = '#004942';
            roundRect(ctx, W - pad - cw, footY + 34, cw, 44, 10);
            ctx.fill();
            ctx.fillStyle = '#34d399';
            ctx.fillText(cta, W - pad - cw + 16, footY + 61);
        } else {
            // LANDSCAPE LAYOUT (1200x630): Side-by-side Men & Women Top 3
            const colW = (W - pad * 2 - 28) / 2;
            const startY = isClub ? 250 : 226;

            function drawCol(x, title, color, list, teamNote) {
                ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
                ctx.strokeStyle = color + '66';
                ctx.lineWidth = 2;
                roundRect(ctx, x, startY, colW, 286, 16);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = color;
                ctx.font = 'bold 14px "JetBrains Mono", Menlo, monospace';
                ctx.fillText(title, x + 18, startY + 28);

                if (teamNote) {
                    ctx.fillStyle = '#cbd5e1';
                    ctx.font = 'bold 12px "JetBrains Mono", Menlo, monospace';
                    const txt = truncateText(ctx, teamNote, colW - 190);
                    const nw = ctx.measureText(txt).width;
                    ctx.fillText(txt, x + colW - 18 - nw, startY + 28);
                }

                const top3 = list.slice(0, 3);
                if (!top3.length) {
                    ctx.fillStyle = '#94a3b8';
                    ctx.font = '18px Inter, Arial, sans-serif';
                    ctx.fillText('No finishers recorded', x + 18, startY + 86);
                } else {
                    top3.forEach((r, idx) => {
                        const label = isClub ? `#${r.pos}` : (idx === 0 ? '1st' : idx === 1 ? '2nd' : '3rd');
                        drawRunnerRow(x + 14, startY + 44 + idx * 74, colW - 28, label, r, color);
                    });
                }
            }

            let menNote = fx.menDiv1 ? `Div 1: ${fx.menDiv1.team}` : '';
            let womenNote = fx.womenDiv1 ? `Div 1: ${fx.womenDiv1.team}` : '';
            if (isClub) {
                const ms = findClubStanding(fx.standingsObj, clubFilter, 'M');
                const ws = findClubStanding(fx.standingsObj, clubFilter, 'F');
                menNote = ms ? `#${ms.pos} (${ms.pts} pts)` : '';
                womenNote = ws ? `#${ws.pos} (${ws.pts} pts)` : '';
            }

            drawCol(pad, isClub ? 'CLUB MEN' : 'SENIOR MEN', '#34d399', menList, menNote);
            drawCol(pad + colW + 28, isClub ? 'CLUB WOMEN' : 'SENIOR WOMEN', '#fb7185', womenList, womenNote);

            // Footer
            ctx.fillStyle = '#94a3b8';
            ctx.font = 'bold 14px "JetBrains Mono", Menlo, monospace';
            ctx.fillText(`FULL RESULTS AT GLXC.UK  •  RACE ${fx.match} (${fx.season})`, pad, H - 44);
        }
    }

    function buildTextSummary(fx, clubFilter) {
        const shareUrl = `${SITE_BASE}/share/${fx.seasonKey}_m${fx.match}.html`;
        const lines = [];
        if (clubFilter) {
            const cMen = fx.men.filter(r => r.club === clubFilter);
            const cWomen = fx.women.filter(r => r.club === clubFilter);
            lines.push(`🏃 ${clubFilter} — Gwent League Race ${fx.match}`);
            lines.push(`📍 ${fx.venue} (${fx.date})`);
            lines.push(`👥 ${cMen.length + cWomen.length} club finishers (${cMen.length}M / ${cWomen.length}F)`);
            if (cMen.length) {
                lines.push('');
                lines.push('Men:');
                cMen.slice(0, 3).forEach(r => lines.push(`• #${r.pos} ${r.athlete} (${r.time})`));
            }
            if (cWomen.length) {
                lines.push('');
                lines.push('Women:');
                cWomen.slice(0, 3).forEach(r => lines.push(`• #${r.pos} ${r.athlete} (${r.time})`));
            }
        } else {
            lines.push(`🏆 Gwent League Race ${fx.match} — ${fx.venue}`);
            lines.push(`📅 ${fx.date} • ${fx.season} Season`);
            lines.push(`👥 ${fx.total.toLocaleString()} finishers (${fx.men.length}M / ${fx.women.length}F) across ${fx.clubs.length} clubs`);
            if (fx.men.length) {
                lines.push('');
                lines.push('Senior Men:');
                fx.men.slice(0, 3).forEach((r, i) => {
                    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉';
                    lines.push(`${medal} ${r.athlete} (${r.club}) — ${r.time}`);
                });
            }
            if (fx.women.length) {
                lines.push('');
                lines.push('Senior Women:');
                fx.women.slice(0, 3).forEach((r, i) => {
                    const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉';
                    lines.push(`${medal} ${r.athlete} (${r.club}) — ${r.time}`);
                });
            }
            if (fx.menDiv1 || fx.womenDiv1) {
                lines.push('');
                if (fx.menDiv1) lines.push(`🏆 Men Div 1: ${fx.menDiv1.team} (${fx.menDiv1.pts.toLocaleString()} pts)`);
                if (fx.womenDiv1) lines.push(`🏆 Women Div 1: ${fx.womenDiv1.team} (${fx.womenDiv1.pts.toLocaleString()} pts)`);
            }
        }
        lines.push('');
        lines.push(`Full results: ${shareUrl}`);
        return lines.join('\n');
    }

    function ensureModal() {
        if (modalEl) return modalEl;
        const wrap = document.createElement('div');
        wrap.id = 'race-share-modal';
        wrap.className = 'fixed inset-0 z-50 hidden items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto';
        wrap.innerHTML = `
            <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-4xl w-full overflow-hidden my-auto">
                <div class="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/50">
                    <div>
                        <span class="text-[10px] font-mono font-bold uppercase tracking-widest text-[#903A3D] dark:text-[#f87171] block">Share Sheet</span>
                        <h3 class="text-lg font-serif font-bold text-slate-900 dark:text-slate-100">Share Race Card &amp; Results</h3>
                    </div>
                    <button id="share-modal-close" type="button" aria-label="Close share sheet" class="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
                    </button>
                </div>

                <div class="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <!-- Left: Canvas Preview & Controls -->
                    <div class="lg:col-span-7 space-y-4">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-mono">
                                <button type="button" id="share-fmt-portrait" class="px-3 py-1.5 rounded-md bg-[#004942] text-white font-bold transition-all">Portrait (4:5)</button>
                                <button type="button" id="share-fmt-landscape" class="px-3 py-1.5 rounded-md text-slate-600 dark:text-slate-300 font-semibold transition-all">Landscape (16:9)</button>
                            </div>
                            <select id="share-club-filter" class="text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-slate-800 dark:text-slate-100 max-w-[230px]">
                                <option value="">All Clubs (Race Podium)</option>
                            </select>
                        </div>

                        <div class="bg-slate-950 rounded-xl p-3 flex items-center justify-center border border-slate-800">
                            <canvas id="share-card-canvas" class="max-w-full max-h-[420px] w-auto h-auto rounded-lg shadow-lg"></canvas>
                        </div>

                        <div class="flex flex-wrap items-center gap-2.5">
                            <button type="button" id="share-btn-native-img" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#004942] hover:bg-[#00685e] text-white text-xs font-mono font-bold transition-all shadow-sm">
                                <span>📤</span><span>Share Card</span>
                            </button>
                            <button type="button" id="share-btn-download" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-mono font-bold transition-all">
                                <span>⬇️</span><span>Download PNG</span>
                            </button>
                            <button type="button" id="share-btn-copy-img" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold transition-all">
                                <span>📋</span><span>Copy Image</span>
                            </button>
                        </div>
                    </div>

                    <!-- Right: Formatted Text & Rich Preview Link -->
                    <div class="lg:col-span-5 space-y-4">
                        <div>
                            <label class="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                                Rich Preview Link (WhatsApp / X / Facebook)
                            </label>
                            <div class="flex items-center gap-2">
                                <input id="share-rich-url" type="text" readonly class="w-full text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-700 dark:text-slate-200">
                                <button type="button" id="share-btn-copy-url" class="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-700 dark:text-slate-200 shrink-0">Copy</button>
                            </div>
                        </div>

                        <div>
                            <label class="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                                Ready-to-Post Summary
                            </label>
                            <textarea id="share-text-summary" rows="11" class="w-full text-xs font-sans bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-800 dark:text-slate-200 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-600"></textarea>
                        </div>

                        <div class="flex flex-wrap items-center gap-2.5">
                            <button type="button" id="share-btn-copy-text" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#903A3D] hover:bg-[#ab484c] text-white text-xs font-mono font-bold transition-all">
                                <span>📝</span><span>Copy Summary</span>
                            </button>
                            <button type="button" id="share-btn-native-text" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold transition-all">
                                <span>🔗</span><span>Share Link &amp; Text</span>
                            </button>
                        </div>

                        <p id="share-status-msg" class="text-xs font-mono text-emerald-700 dark:text-emerald-400 min-h-[1rem]"></p>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(wrap);
        modalEl = wrap;

        let activeFormat = 'portrait';

        const refreshPreview = () => {
            const fx = getFixtureData(currentState.seasonKey, currentState.match);
            if (!fx) return;
            const clubFilter = document.getElementById('share-club-filter').value;
            const canvas = document.getElementById('share-card-canvas');
            drawRaceCard(canvas, fx, { format: activeFormat, club: clubFilter });
            document.getElementById('share-text-summary').value = buildTextSummary(fx, clubFilter);
            document.getElementById('share-rich-url').value = `${SITE_BASE}/share/${fx.seasonKey}_m${fx.match}.html`;
        };

        const setStatus = (msg) => {
            const el = document.getElementById('share-status-msg');
            if (el) {
                el.textContent = msg;
                setTimeout(() => { if (el.textContent === msg) el.textContent = ''; }, 3500);
            }
        };

        document.getElementById('share-modal-close').addEventListener('click', () => {
            modalEl.classList.add('hidden');
            modalEl.classList.remove('flex');
        });
        modalEl.addEventListener('click', (e) => {
            if (e.target === modalEl) {
                modalEl.classList.add('hidden');
                modalEl.classList.remove('flex');
            }
        });

        const btnPort = document.getElementById('share-fmt-portrait');
        const btnLand = document.getElementById('share-fmt-landscape');
        btnPort.addEventListener('click', () => {
            activeFormat = 'portrait';
            btnPort.className = 'px-3 py-1.5 rounded-md bg-[#004942] text-white font-bold transition-all';
            btnLand.className = 'px-3 py-1.5 rounded-md text-slate-600 dark:text-slate-300 font-semibold transition-all';
            refreshPreview();
        });
        btnLand.addEventListener('click', () => {
            activeFormat = 'landscape';
            btnLand.className = 'px-3 py-1.5 rounded-md bg-[#004942] text-white font-bold transition-all';
            btnPort.className = 'px-3 py-1.5 rounded-md text-slate-600 dark:text-slate-300 font-semibold transition-all';
            refreshPreview();
        });

        document.getElementById('share-club-filter').addEventListener('change', refreshPreview);

        document.getElementById('share-btn-download').addEventListener('click', () => {
            const canvas = document.getElementById('share-card-canvas');
            const club = document.getElementById('share-club-filter').value;
            const slug = club ? '-' + club.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : '';
            const a = document.createElement('a');
            a.download = `gwent-league-${currentState.seasonKey}-m${currentState.match}${slug}.png`;
            a.href = canvas.toDataURL('image/png');
            a.click();
            setStatus('PNG downloaded!');
        });

        document.getElementById('share-btn-copy-img').addEventListener('click', async () => {
            const canvas = document.getElementById('share-card-canvas');
            canvas.toBlob(async (blob) => {
                try {
                    if (navigator.clipboard && window.ClipboardItem) {
                        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
                        setStatus('Image copied to clipboard!');
                    } else {
                        setStatus('Clipboard image copy not supported in this browser — use Download PNG.');
                    }
                } catch (err) {
                    setStatus('Could not copy image — use Download PNG.');
                }
            }, 'image/png');
        });

        document.getElementById('share-btn-native-img').addEventListener('click', () => {
            const canvas = document.getElementById('share-card-canvas');
            const fx = getFixtureData(currentState.seasonKey, currentState.match);
            canvas.toBlob(async (blob) => {
                const file = new File([blob], `gwent-league-${fx.seasonKey}-m${fx.match}.png`, { type: 'image/png' });
                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    try {
                        await navigator.share({
                            title: `Gwent League Race ${fx.match} — ${fx.venue}`,
                            text: document.getElementById('share-text-summary').value,
                            files: [file]
                        });
                        setStatus('Shared!');
                    } catch (e) {
                        if (e.name !== 'AbortError') setStatus('Share cancelled or unavailable.');
                    }
                } else {
                    // Fallback to download
                    const a = document.createElement('a');
                    a.download = file.name;
                    a.href = URL.createObjectURL(blob);
                    a.click();
                    setStatus('Native image share unavailable here — PNG downloaded instead.');
                }
            }, 'image/png');
        });

        document.getElementById('share-btn-copy-url').addEventListener('click', async () => {
            const url = document.getElementById('share-rich-url').value;
            await navigator.clipboard.writeText(url);
            setStatus('Preview link copied!');
        });

        document.getElementById('share-btn-copy-text').addEventListener('click', async () => {
            const txt = document.getElementById('share-text-summary').value;
            await navigator.clipboard.writeText(txt);
            setStatus('Race summary copied!');
        });

        document.getElementById('share-btn-native-text').addEventListener('click', async () => {
            const fx = getFixtureData(currentState.seasonKey, currentState.match);
            const url = document.getElementById('share-rich-url').value;
            const text = document.getElementById('share-text-summary').value;
            if (navigator.share) {
                try {
                    await navigator.share({
                        title: `Gwent League Race ${fx.match} — ${fx.venue}`,
                        text,
                        url
                    });
                    setStatus('Shared!');
                } catch (e) {
                    if (e.name !== 'AbortError') setStatus('Share cancelled.');
                }
            } else {
                await navigator.clipboard.writeText(text);
                setStatus('Native share not supported on desktop — summary copied!');
            }
        });

        modalEl._refreshPreview = refreshPreview;
        return modalEl;
    }

    window.openRaceShareSheet = function (seasonKey, matchNum) {
        currentState.seasonKey = seasonKey;
        currentState.match = matchNum;
        const fx = getFixtureData(seasonKey, matchNum);
        if (!fx) return;

        const m = ensureModal();
        const sel = document.getElementById('share-club-filter');
        sel.innerHTML = '<option value="">All Clubs (Race Podium)</option>' +
            fx.clubs.map(c => `<option value="${c.replace(/"/g, '&quot;')}">${c}</option>`).join('');

        m.classList.remove('hidden');
        m.classList.add('flex');
        m._refreshPreview();
    };
})();
