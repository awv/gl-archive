import json
import math
import os
from collections import defaultdict
from PIL import Image, ImageDraw, ImageFont

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
DATA_JSON = os.path.join(PROJECT_ROOT, "data.json")
STANDINGS_JSON = os.path.join(PROJECT_ROOT, "assets", "data", "fixture_team_standings.json")
CLUB_PROFILES_JSON = os.path.join(PROJECT_ROOT, "assets", "data", "club_profiles.json")

SHARE_DIR = os.path.join(PROJECT_ROOT, "share")
SHARE_IMG_DIR = os.path.join(SHARE_DIR, "img")
DEFAULT_OG_PATH = os.path.join(PROJECT_ROOT, "assets", "img", "og-results-default.png")

os.makedirs(SHARE_IMG_DIR, exist_ok=True)
os.makedirs(os.path.dirname(DEFAULT_OG_PATH), exist_ok=True)

SITE_BASE = "https://glxc.uk"

# Font loading with clean fallbacks
def load_font(candidates, size):
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()

FONT_SERIF_BOLD = [
    "/System/Library/Fonts/Supplemental/Georgia Bold.ttf",
    "/System/Library/Fonts/Times.ttc",
]
FONT_SANS_BOLD = [
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
]
FONT_SANS_REG = [
    "/System/Library/Fonts/Supplemental/Arial.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
]
FONT_MONO_BOLD = [
    "/System/Library/Fonts/Menlo.ttc",
    "/System/Library/Fonts/Supplemental/Courier New Bold.ttf",
]

def hex_to_rgb(h, default=(16, 185, 129)):
    if not h or not isinstance(h, str):
        return default
    h = h.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    if len(h) != 6:
        return default
    try:
        return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))
    except Exception:
        return default

def truncate_text(draw, text, font, max_width):
    if not text:
        return ""
    if draw.textlength(text, font=font) <= max_width:
        return text
    ellipsis = "…"
    while len(text) > 1 and draw.textlength(text + ellipsis, font=font) > max_width:
        text = text[:-1]
    return text.rstrip() + ellipsis

def draw_base_card(width=1200, height=630):
    img = Image.new("RGB", (width, height), (10, 22, 24))
    draw = ImageDraw.Draw(img, "RGBA")

    # Subtle vertical gradient from deep Gwent forest green to slate
    for y in range(height):
        t = y / height
        r = int(4 + t * 11)
        g = int(44 - t * 24)
        b = int(40 - t * 6)
        draw.line([(0, y), (width, y)], fill=(r, g, b, 255))

    # Decorative radial-style corner glows (softened)
    draw.ellipse([width - 420, height - 380, width + 180, height + 220], fill=(144, 58, 61, 48))
    draw.ellipse([-180, -180, 420, 420], fill=(0, 73, 66, 70))

    # Topographic contour lines across right side
    for i in range(5):
        offset = i * 44
        pts = []
        for x in range(620, width + 40, 20):
            y = 140 + offset + math.sin((x - 620) * 0.012 + i * 0.7) * 28
            pts.append((x, y))
        if len(pts) > 1:
            draw.line(pts, fill=(255, 255, 255, 14), width=2)

    # Outer border frame
    draw.rounded_rectangle([18, 18, width - 18, height - 18], radius=22, outline=(255, 255, 255, 28), width=2)
    return img, draw

def render_fixture_card(fixture, club_profiles, out_path):
    W, H = 1200, 630
    img, draw = draw_base_card(W, H)

    f_brand = load_font(FONT_MONO_BOLD, 16)
    f_gl = load_font(FONT_SERIF_BOLD, 20)
    f_badge = load_font(FONT_MONO_BOLD, 16)
    f_venue = load_font(FONT_SERIF_BOLD, 48)
    f_meta = load_font(FONT_SANS_REG, 22)
    f_label = load_font(FONT_MONO_BOLD, 15)
    f_winner = load_font(FONT_SERIF_BOLD, 30)
    f_club = load_font(FONT_SANS_REG, 19)
    f_time = load_font(FONT_MONO_BOLD, 24)
    f_footer = load_font(FONT_MONO_BOLD, 15)

    # Top bar: GL Badge + League Title
    draw.rounded_rectangle([52, 46, 98, 92], radius=8, fill=(0, 73, 66, 255), outline=(144, 58, 61, 200), width=2)
    draw.text((61, 57), "GL", font=f_gl, fill=(255, 255, 255, 255))
    draw.text((114, 52), "JOHN H COLLINS GWENT CROSS COUNTRY LEAGUE", font=f_brand, fill=(203, 213, 225, 255))
    draw.text((114, 74), "HISTORICAL ARCHIVE  •  GLXC.UK", font=f_label, fill=(148, 163, 184, 220))

    # Right top badge: Season & Race
    badge_text = f"RACE {fixture['match']}  •  {fixture['season']} SEASON"
    bw = draw.textlength(badge_text, font=f_badge) + 34
    draw.rounded_rectangle([W - 52 - bw, 48, W - 52, 86], radius=10, fill=(144, 58, 61, 255), outline=(171, 72, 76, 255), width=1)
    draw.text((W - 52 - bw + 17, 58), badge_text, font=f_badge, fill=(255, 255, 255, 255))

    # Main Venue Title
    venue_txt = truncate_text(draw, fixture["venue"], f_venue, W - 104)
    draw.text((52, 126), venue_txt, font=f_venue, fill=(255, 255, 255, 255))

    # Date & Telemetry line
    meta_txt = f"{fixture['date']}   •   {fixture['total']:,} Finishers ({fixture['men']}M / {fixture['women']}F)   •   {fixture['clubs']} Clubs"
    draw.text((52, 194), meta_txt, font=f_meta, fill=(203, 213, 225, 255))

    # Podium Winner Cards (Men & Women)
    card_y1, card_y2 = 256, 470
    card_w = 534
    left_x = 52
    right_x = W - 52 - card_w

    def draw_winner_box(x, accent_rgb, label_txt, winner):
        draw.rounded_rectangle([x, card_y1, x + card_w, card_y2], radius=16, fill=(15, 23, 42, 195), outline=(accent_rgb[0], accent_rgb[1], accent_rgb[2], 140), width=2)
        # Top accent bar
        draw.rounded_rectangle([x + 22, card_y1 + 20, x + 32, card_y1 + 40], radius=3, fill=(accent_rgb[0], accent_rgb[1], accent_rgb[2], 255))
        draw.text((x + 42, card_y1 + 21), label_txt, font=f_label, fill=(accent_rgb[0], accent_rgb[1], accent_rgb[2], 255))

        if winner:
            time_txt = winner.get("time") or "—"
            tw = draw.textlength(time_txt, font=f_time)
            draw.text((x + card_w - 24 - tw, card_y1 + 17), time_txt, font=f_time, fill=(241, 245, 249, 255))

            name_txt = truncate_text(draw, winner["athlete"], f_winner, card_w - 48)
            draw.text((x + 24, card_y1 + 66), name_txt, font=f_winner, fill=(255, 255, 255, 255))

            club_name = winner["club"]
            c_prof = club_profiles.get(club_name, {})
            c_rgb = hex_to_rgb(c_prof.get("primary"), default=accent_rgb)
            draw.ellipse([x + 24, card_y1 + 122, x + 38, card_y1 + 136], fill=(c_rgb[0], c_rgb[1], c_rgb[2], 255), outline=(255, 255, 255, 180), width=1)
            club_txt = truncate_text(draw, club_name, f_club, card_w - 70)
            draw.text((x + 48, card_y1 + 118), club_txt, font=f_club, fill=(203, 213, 225, 255))

            # Optional team winner note
            if winner.get("div1_team"):
                team_line = truncate_text(draw, f"Div 1 Team: {winner['div1_team']}", f_label, card_w - 48)
                draw.text((x + 24, card_y1 + 166), team_line, font=f_label, fill=(148, 163, 184, 240))
        else:
            draw.text((x + 24, card_y1 + 78), "Results Pending", font=f_winner, fill=(148, 163, 184, 255))

    m_win = fixture.get("men_winner")
    if m_win and fixture.get("men_div1"):
        m_win = dict(m_win, div1_team=fixture["men_div1"])
    w_win = fixture.get("women_winner")
    if w_win and fixture.get("women_div1"):
        w_win = dict(w_win, div1_team=fixture["women_div1"])

    draw_winner_box(left_x, (52, 211, 153), "FIRST MAN", m_win)
    draw_winner_box(right_x, (251, 113, 133), "FIRST WOMAN", w_win)

    # Footer bar
    draw.line([(52, 520), (W - 52, 520)], fill=(255, 255, 255, 25), width=1)
    draw.text((52, 545), "FULL INDIVIDUAL RESULTS, CLUB SPLITS & OFFICIAL TEAM STANDINGS", font=f_footer, fill=(148, 163, 184, 255))
    cta = "VIEW RACE RESULTS →"
    cw = draw.textlength(cta, font=f_footer)
    draw.rounded_rectangle([W - 52 - cw - 28, 535, W - 52, 575], radius=10, fill=(0, 73, 66, 255), outline=(52, 211, 153, 140), width=1)
    draw.text((W - 52 - cw - 14, 546), cta, font=f_footer, fill=(255, 255, 255, 255))

    img.save(out_path, format="PNG", optimize=True)

def render_default_og(out_path):
    W, H = 1200, 630
    img, draw = draw_base_card(W, H)
    f_brand = load_font(FONT_MONO_BOLD, 18)
    f_gl = load_font(FONT_SERIF_BOLD, 24)
    f_title = load_font(FONT_SERIF_BOLD, 56)
    f_sub = load_font(FONT_SANS_REG, 26)
    f_footer = load_font(FONT_MONO_BOLD, 16)

    draw.rounded_rectangle([60, 60, 118, 118], radius=12, fill=(0, 73, 66, 255), outline=(144, 58, 61, 220), width=2)
    draw.text((73, 75), "GL", font=f_gl, fill=(255, 255, 255, 255))
    draw.text((138, 72), "JOHN H COLLINS GWENT CROSS COUNTRY LEAGUE", font=f_brand, fill=(203, 213, 225, 255))
    draw.text((138, 98), "OFFICIAL DIGITAL RESULTS ARCHIVE  •  2000–2027", font=f_footer, fill=(52, 211, 153, 255))

    draw.text((60, 210), "Fixture Results &", font=f_title, fill=(255, 255, 255, 255))
    draw.text((60, 278), "Team Standings", font=f_title, fill=(255, 255, 255, 255))
    draw.text((60, 370), "Explore every race, club score, and athlete finish across 26 seasons.", font=f_sub, fill=(203, 213, 225, 255))

    draw.line([(60, 500), (W - 60, 500)], fill=(255, 255, 255, 25), width=1)
    draw.text((60, 535), "GLXC.UK  •  PRODUCED BY PARC BRYN BACH RUNNING CLUB", font=f_footer, fill=(148, 163, 184, 255))
    img.save(out_path, format="PNG", optimize=True)

def write_stub_html(fixture, stub_path, img_rel_url):
    sk = fixture["season_key"]
    m = fixture["match"]
    title = f"Gwent League Race {m}: {fixture['venue']} ({fixture['season']})"
    m_win = fixture.get("men_winner")
    w_win = fixture.get("women_winner")
    parts = [f"{fixture['date']} • {fixture['total']:,} finishers ({fixture['men']}M / {fixture['women']}F) across {fixture['clubs']} clubs."]
    if m_win:
        parts.append(f"Men: {m_win['athlete']} ({m_win['club']}, {m_win['time']}).")
    if w_win:
        parts.append(f"Women: {w_win['athlete']} ({w_win['club']}, {w_win['time']}).")
    desc = " ".join(parts)
    target_rel = f"../results.html?season={sk}&match={m}"
    canonical = f"{SITE_BASE}/results.html?season={sk}&match={m}"
    og_img = f"{SITE_BASE}/{img_rel_url}"
    og_url = f"{SITE_BASE}/share/{sk}_m{m}.html"

    html = f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{title}</title>
    <meta name="description" content="{desc}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Gwent League Archive">
    <meta property="og:title" content="{title}">
    <meta property="og:description" content="{desc}">
    <meta property="og:image" content="{og_img}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:url" content="{og_url}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="{title}">
    <meta name="twitter:description" content="{desc}">
    <meta name="twitter:image" content="{og_img}">
    <link rel="canonical" href="{canonical}">
    <meta http-equiv="refresh" content="0; url={target_rel}">
    <script>window.location.replace("{target_rel}");</script>
</head>
<body style="font-family: system-ui, sans-serif; background:#0f172a; color:#f8fafc; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0;">
    <div style="text-align:center; padding:2rem;">
        <p>Redirecting to <strong>{title}</strong>…</p>
        <p><a href="{target_rel}" style="color:#34d399;">Click here if you are not redirected automatically</a></p>
    </div>
</body>
</html>
"""
    with open(stub_path, "w", encoding="utf-8") as f:
        f.write(html)

def main():
    with open(DATA_JSON, "r", encoding="utf-8") as f:
        records = json.load(f)

    standings = {}
    if os.path.exists(STANDINGS_JSON):
        with open(STANDINGS_JSON, "r", encoding="utf-8") as f:
            standings = json.load(f)

    club_profiles = {}
    if os.path.exists(CLUB_PROFILES_JSON):
        with open(CLUB_PROFILES_JSON, "r", encoding="utf-8") as f:
            club_profiles = json.load(f)

    fixtures_map = {}
    for r in records:
        key = (r["season_key"], r["match"])
        if key not in fixtures_map:
            fixtures_map[key] = {
                "season": r["season"],
                "season_key": r["season_key"],
                "match": r["match"],
                "venue": r["venue"],
                "date": r["date"],
                "total": 0,
                "men": 0,
                "women": 0,
                "clubs_set": set(),
                "men_winner": None,
                "women_winner": None,
                "men_div1": None,
                "women_div1": None,
            }
        fx = fixtures_map[key]
        fx["total"] += 1
        if r.get("club") and r["club"] != "Unattached":
            fx["clubs_set"].add(r["club"])
        if r["gender"] == "M":
            fx["men"] += 1
            if r["pos"] == 1:
                fx["men_winner"] = r
        else:
            fx["women"] += 1
            if r["pos"] == 1:
                fx["women_winner"] = r

    for key, fx in fixtures_map.items():
        fx["clubs"] = len(fx["clubs_set"])
        st_key = f"{fx['season_key']}_m{fx['match']}"
        st = standings.get(st_key)
        if st:
            for d in st.get("divisions", []):
                if "Division 1" in d.get("division", "") and d.get("standings"):
                    top_team = d["standings"][0]
                    label = f"{top_team['team']} ({top_team['pts']:,} pts)"
                    if d["gender"] == "M":
                        fx["men_div1"] = label
                    elif d["gender"] == "F":
                        fx["women_div1"] = label

    render_default_og(DEFAULT_OG_PATH)

    count = 0
    for key, fx in sorted(fixtures_map.items()):
        sk, m = key
        img_name = f"{sk}_m{m}.png"
        img_path = os.path.join(SHARE_IMG_DIR, img_name)
        stub_path = os.path.join(SHARE_DIR, f"{sk}_m{m}.html")
        render_fixture_card(fx, club_profiles, img_path)
        write_stub_html(fx, stub_path, f"share/img/{img_name}")
        count += 1

    print(f"Generated default OG image at {DEFAULT_OG_PATH}")
    print(f"Generated {count} static share preview PNGs + HTML stubs in {SHARE_DIR}")

if __name__ == "__main__":
    main()
