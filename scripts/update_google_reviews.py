#!/usr/bin/env python3
"""Update the Unmatched Supply Google Reviews Fan section in templates/index.json."""

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

INDEX_PATH = Path("/Users/surya/Downloads/TGM-x-Umk/templates/index.json")
SECTION_KEY = "google_reviews_fan_umk"
MAX_REVIEWS = 20


def split_header_and_json(raw: str) -> tuple[str, dict]:
    """Separate Shopify's leading /* ... */ comment banner from the JSON body."""
    match = re.match(r"^(\s*/\*[\s\S]*?\*/\s*)", raw)
    header = match.group(1) if match else ""
    body = raw[len(header) :]
    return header, json.loads(body)


def normalize_author(author: str) -> str:
    return re.sub(r"[^a-z0-9]", "", author.strip().lower())


def infer_product_tag(quote: str, raw_tag: str) -> str:
    tag = (raw_tag or "").strip()
    is_relative_time = bool(
        re.search(r"\b(ago|yesterday|today|hour|hours|day|days|week|weeks|month|months|year|years)\b", tag, re.I)
    )
    if tag and not is_relative_time:
        return tag

    q = quote.lower()
    brands = []
    if "youngla" in q or "young la" in q:
        brands.append("YoungLA")
    if "gymshark" in q:
        brands.append("Gymshark")
    if "david" in q:
        brands.append("David Protein")
    if "ghost" in q:
        brands.append("Ghost Supplements")
    if "breathedivinity" in q:
        brands.append("Breathedivinity")
    if "alo" in q:
        brands.append("Alo Yoga")
    if "essentials" in q:
        brands.append("Essentials")
    if brands:
        return " & ".join(brands[:2])
    return "Verified Purchase"


def make_block_id(author: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", author.lower()).strip("_")[:18] or "buyer"
    digest = hashlib.sha1(normalize_author(author).encode("utf-8")).hexdigest()[:6]
    return f"review_{slug}_{digest}"


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync Google Reviews into templates/index.json")
    parser.add_argument("--count", type=int, required=True, help="Total Google review count")
    parser.add_argument("--rating", type=float, required=True, help="Overall Google rating (e.g. 5.0)")
    parser.add_argument(
        "--reviews-json",
        default="[]",
        help="JSON array of {author, quote, rating, tag}",
    )
    parser.add_argument(
        "--input-file",
        help="Optional path to JSON file containing {count, rating, reviews}",
    )
    args = parser.parse_args()

    total_count = args.count
    rating = args.rating
    incoming_reviews = json.loads(args.reviews_json)

    if args.input_file:
        payload = json.loads(Path(args.input_file).read_text(encoding="utf-8"))
        total_count = int(payload["count"])
        rating = float(payload["rating"])
        incoming_reviews = payload.get("reviews", [])

    raw = INDEX_PATH.read_text(encoding="utf-8")
    header, data = split_header_and_json(raw)

    section = data.get("sections", {}).get(SECTION_KEY)
    if not section:
        raise RuntimeError(f"Section {SECTION_KEY} not found in {INDEX_PATH}")

    settings = section.setdefault("settings", {})
    blocks = section.setdefault("blocks", {})
    block_order = section.setdefault("block_order", [])

    desired_count_label = f"{total_count}+"
    desired_rating_value = f"{rating:.1f} / 5.0"

    changed = False
    if settings.get("review_count_label") != desired_count_label:
        settings["review_count_label"] = desired_count_label
        changed = True
    if settings.get("rating_value") != desired_rating_value:
        settings["rating_value"] = desired_rating_value
        changed = True

    existing_authors = {
        normalize_author(blocks[bid].get("settings", {}).get("author") or "")
        for bid in block_order
        if bid in blocks
    }

    new_ids: list[str] = []
    for item in incoming_reviews:
        author = (item.get("author") or "").strip().rstrip("-").strip()
        quote = re.sub(r"\s+", " ", (item.get("quote") or "")).strip()
        stars = int(item.get("rating") or 5)
        tag = infer_product_tag(quote, item.get("tag") or "")

        if not author or not quote or stars < 4:
            continue
        if normalize_author(author) in existing_authors:
            continue

        bid = make_block_id(author)
        while bid in blocks:
            bid = f"{bid}_n"

        blocks[bid] = {
            "type": "review",
            "settings": {
                "product_tag": tag,
                "quote": quote,
                "author": author,
                "rating": max(1, min(5, stars)),
            },
        }
        new_ids.append(bid)
        existing_authors.add(normalize_author(author))
        changed = True

    if new_ids:
        updated_order = (new_ids + block_order)[:MAX_REVIEWS]
        section["block_order"] = updated_order
        kept = set(updated_order)
        for stale_id in list(blocks.keys()):
            if stale_id not in kept:
                del blocks[stale_id]

    if not changed:
        print("NO_CHANGES")
        return 0

    rendered = f"{header}{json.dumps(data, indent=2, ensure_ascii=False)}\n"
    INDEX_PATH.write_text(rendered, encoding="utf-8")
    print(f"UPDATED count={desired_count_label} rating={desired_rating_value} added={len(new_ids)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
