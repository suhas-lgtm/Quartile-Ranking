"""
brokerage.py — the trail brokerage rate (% a year) the team earns on each fund,
for the Whitelist Screener and the Whitelist Funds tab.

The rates are commercial terms, so they never go into this (public) repository:
the team's sheet is kept in secrets/ (git-ignored) and the result is stored in
Neon, bucket "Team Data", path brokerage.json. The site serves that bucket only
after the Whitelist login (server/auth.ts isProtected).

Input: a tab-separated file, one fund per line — the scheme name as the sheet
writes it, then the rate in %. Names are matched to our catalogue the same way
the holdings feed is (advisorkhoj.match_report), never across fund houses. The
catalogue tracks each fund's regular growth plan, so IDCW lines are used only
when the sheet has no growth line for that fund.

    python -m scripts.brokerage secrets/brokerage.tsv            # match + store
    python -m scripts.brokerage secrets/brokerage.tsv --dry-run  # match report only
"""

from __future__ import annotations

import argparse
import json
import logging
import os
import re
import sys
from datetime import date

from scripts.advisorkhoj import _norm, match_report
from scripts import neon_store

log = logging.getLogger("brokerage")
BUCKET = "Team Data"
PATH = "brokerage.json"
CATALOGUE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "scheme_catalogue.json")
IDCW = re.compile(r"\bidcw\b|\bpayout\b|\bincome distribution\b|\bdividend option\b", re.I)
# The sheet's spellings of funds that have since been renamed, or that it writes its own way.
ALIASES = [
    (r"\bcumulative\b", "growth"), (r"\bopton\b", "option"), (r"\bsuper institutional plan\b", " "),
    (r"^UTI MMF\b", "UTI Money Market Fund"),
    (r"^HSBC Short Term Fund", "HSBC Short Duration Fund"),
    (r"^HSBC Ultra Short Term Fund", "HSBC Ultra Short Duration Fund"),
    (r"^Sundaram Short Duration Fund", "Sundaram Short Term Fund"),
    (r"^Sundaram Ultra Short Duration Fund", "Sundaram Ultra Short Term Fund"),
    (r"^Tata Short Term Bond Fund", "Tata Short Term Fund"),
]


def tidy(name: str) -> str:
    """The sheet's name as our catalogue would write it: payout words out, renamed funds renamed."""
    n = re.sub(r"\(.*?\)|\b(monthly|quarterly|periodic)\b", " ", IDCW.sub(" ", name))
    for pat, to in ALIASES:
        n = re.sub(pat, to, n, flags=re.I)
    return n


def read_sheet(path: str) -> list[tuple[str, float]]:
    rows = []
    for line in open(path, encoding="utf-8"):
        parts = line.rstrip("\n").split("\t")
        if len(parts) < 2 or not parts[0].strip():
            continue
        try:
            rows.append((parts[0].strip(), float(parts[-1])))
        except ValueError:
            log.warning("skipped (no rate): %s", line.strip())
    return rows


def build(rows: list[tuple[str, float]]) -> dict:
    clean = {n: tidy(n) for n, _ in rows}
    codes, unmatched = match_report(list(clean.values()))
    # A close spelling must stay within the fund house: "Axis Income Plus Arbitrage FOF" is not Aditya Birla's.
    names = {str(s["scheme_code"]): s["scheme_name"] for s in json.load(open(CATALOGUE, encoding="utf-8"))["schemes"]}
    for n, c in list(codes.items()):
        if _norm(n).split()[:1] != _norm(names.get(c, "")).split()[:1]:
            del codes[n]
            unmatched.append({"name": n})
    rates: dict[str, dict] = {}
    for name, rate in rows:
        code = codes.get(clean[name])
        if not code:
            continue
        growth = not IDCW.search(name)
        have = rates.get(code)
        if have and (have["growth"] or not growth):
            continue
        rates[code] = {"rate": rate, "sheet_name": name, "growth": growth}
    back = {v: k for k, v in clean.items()}
    misses = [back.get(u["name"], u["name"]) for u in unmatched]
    return {
        "updated": date.today().isoformat(),
        "rates": {c: {"rate": v["rate"], "sheet_name": v["sheet_name"]} for c, v in rates.items()},
        # IDCW lines are variants of a growth plan, not funds of their own: not reported as misses.
        "unmatched": [n for n in misses if not IDCW.search(n)],
    }


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s  %(message)s", datefmt="%H:%M:%S")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("sheet", help="tab-separated: scheme name <TAB> rate %")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    rows = read_sheet(a.sheet)
    out = build(rows)
    log.info("%d lines → %d funds matched, %d names not matched", len(rows), len(out["rates"]), len(out["unmatched"]))
    for n in out["unmatched"]:
        log.info("   not matched: %s", n)
    if a.dry_run:
        return 0
    body = json.dumps(out, ensure_ascii=False).encode("utf-8")
    if not neon_store.upload_bytes(body, PATH, bucket=BUCKET, content_type="application/json", cache_control="no-store"):
        log.error("could not store %s/%s in Neon", BUCKET, PATH)
        return 1
    log.info("stored %s/%s (%d funds)", BUCKET, PATH, len(out["rates"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
