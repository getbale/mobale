"""Copy the few labels the mockups need from silo-android's translations (AGPL-3.0) into tools/strings.json.

    python3 -I tools/extract_strings.py <silo-android checkout>
"""
import json
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

KEYS = """tab_home shell_tab_libraries topBar_forYou topBar_calendar detail_favorite detail_watchlist detail_watched
detail_more detail_resumeEpisodeCode detail_playEpisodeCode cardMenu_play cardMenu_resume shell_card_minutesLeft
detail_cast detail_moreLikeThis detail_season library_sort library_filterPill catalog_sort_title library_clearFilters
library_noTitlesMatchFilters home_section_continueWatching home_section_recentlyAdded common_back
rows_exploreAll""".split()
res = Path(sys.argv[1]) / "android-shared/src/androidMain/res"
out = {}
for d in sorted(res.glob("values*")):
    f = d / "strings_catalog.xml"
    if not f.is_file():
        continue
    tag = d.name.removeprefix("values").removeprefix("-").replace("b+", "").replace("+", "-").replace("-r", "-") or "en"
    tag = {"iw": "he", "in": "id"}.get(tag, tag)
    found = {e.get("name"): "".join(e.itertext()) for e in ET.parse(f).getroot().iter("string") if e.get("name") in KEYS}
    out[tag] = {k: re.sub(r"\\(['\"@?])", r"\1", v).strip('"') for k, v in sorted(found.items())}
Path(__file__).with_name("strings.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
print(len(out), "languages;", {t: sorted(set(KEYS) - set(v)) for t, v in out.items() if len(v) < len(KEYS)})
