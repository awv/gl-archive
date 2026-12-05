# Gwent League Archive — Operations Runbook

Quick reference for adding new fixture results, merging/correcting athlete identities, and deploying updates to `glxc.uk` (`origin main`).

---

## 1. Adding a New Fixture

1. **Identify Source URLs** from the Gwent League results hub (e.g. `https://www.gwent-league.org.uk/res3.html` → embedded `2026/res263.htm`):
   - Senior Men individual results (`sm26<match>i.htm`)
   - Senior Women individual results (`sl26<match>i.htm`)
   - Senior Men divisions (`sm26<match>d.htm`)
   - Senior Women divisions (`sl26<match>d.htm`)

2. **Download Raw Files**:
   - Individual HTML → `backend_tools/raw_html/<season_key>_m<match>_men.htm` and `backend_tools/raw_html/<season_key>_m<match>_women.htm`
   - Division HTML → `backend_tools/raw_divisions/<season_key>_m<match>_men_div.htm` and `backend_tools/raw_divisions/<season_key>_m<match>_women_div.htm`

3. **Update Manifest**:
   - Add the new fixture entry (season, `season_key`, `match`, `date`, `venue`, `hub_url`, `men`, `women`) to `backend_tools/scrape_manifest.json`.

4. **Run the Build Pipeline**:
   ```bash
   python3 backend_tools/parse_league.py
   python3 backend_tools/scrape_divisions.py
   python3 backend_tools/build_team_summary.py
   python3 backend_tools/build_venue_profiles.py
   python3 backend_tools/build_share_cards.py
   python3 backend_tools/audit_integrity.py
   ```
   - `build_share_cards.py` generates the static `1200×630` Open Graph preview PNG (`share/img/<season_key>_m<match>.png`) and redirect stub (`share/<season_key>_m<match>.html`) for the new race, as well as `assets/img/og-results-default.png`.

5. **Update Site Copy & Latest Race Links**:
   - Update **"Latest Race"** links in `components/nav.html` (desktop & mobile) to `results.html?season=<season_key>&match=<match>`.
   - Update `index.html` hero stats (fixtures, finishes, runners, clubs) and the Current Season Spotlight fallback HTML.
   - Update fixture counts in `venues.html`, `compare.html`, `analytics.html`, and `features.html`.

6. **Validate & Push**:
   ```bash
   node -c data.js assets/data/team_standings.js assets/data/club_team_honours.js assets/data/fixture_team_standings.js assets/data/venue_profiles.js assets/js/race-share.js
   git add -A
   git commit -m "Add <season> Match <match> results (<venue>) and update site metrics"
   git push origin main
   ```

---

## 2. Merging / Correcting Athlete Names

1. Add canonical mappings to both `backend_tools/corrections.json` and `backend_tools/corrections.js` (keeping `window.glCorrections` in sync), e.g.:
   - `"Raw Name [Club Name]": "Canonical Name"`
   - `"Raw Name [M, Club Name]": "Canonical Name"`
   - `"Raw Name": "Canonical Name"` (only when unambiguous)
2. Rebuild the database and derived profiles:
   ```bash
   python3 backend_tools/parse_league.py
   python3 backend_tools/build_venue_profiles.py
   python3 backend_tools/build_share_cards.py
   python3 backend_tools/audit_integrity.py
   ```
3. Update the `hero-stat-runners` count in `index.html` if the unique athlete total changed.
4. Validate with `node -c data.js backend_tools/corrections.js`, commit, and push to `origin main`.
