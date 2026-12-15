#!/usr/bin/env python3
"""Torovia: check a Content Agent draft (posts.json) against its devlog.

    python3 scripts/torovia/check_posts.py posts.json --devlog devlog.md
    python3 scripts/torovia/check_posts.py posts.json --devlog devlog.md --brief brief.md
    python3 scripts/torovia/check_posts.py posts.json --devlog devlog.md --strict

Hard rules (any of these fails the check, exit code 1):
  - valid JSON file with the agreed fields and types
  - 0 to 7 posts; fewer than 7 needs a top-level "notes" saying why
  - "day" is 1-7, "platform" is "x" or "bluesky"
  - text fits the platform: X 280 characters, Bluesky 300
  - each post's "source" is one whole line that really appears in the devlog,
    trimmed, and no two posts cite the same line
  - no two posts repeat each other (same text or nearly the same words)
  - "media" starts with "image: ", "clip: " or "none: " and says what
  - every number, link and multi-word quote in a post is in the devlog or brief
    (nothing invented)

Style warnings (shown always; fail only with --strict):
  - hype words, hashtag piles, emoji piles, markdown, engagement bait
  - two posts on the same platform on the same day
  - loose punctuation such as "!!"

Characters are counted as Unicode code points (len() in Python), which is the
plain length of the post on both platforms.
"""

import argparse
import difflib
import json
import re
import sys
from pathlib import Path

PLATFORM_LIMITS = {"x": 280, "bluesky": 300}
MAX_POSTS = 7
TOP_KEYS = {"game", "devlog", "posts", "notes"}
POST_KEYS = {"day", "platform", "text", "media", "source"}
MEDIA_PREFIXES = ("image: ", "clip: ", "none: ")

# Words a brand would use and a tired indie dev would not. Whole words/phrases,
# any case. Kept deliberately short and blunt so it rarely flags real writing.
HYPE_WORDS = [
    "epic",
    "amazing",
    "incredible",
    "awesome",
    "revolutionary",
    "game-changing",
    "game changer",
    "mind-blowing",
    "stunning",
    "immersive",
    "seamless",
    "must-play",
    "ultimate",
    "unleash",
    "unleashes",
    "elevate",
    "level up",
    "dive in",
    "you won't believe",
    "excited to announce",
    "big news",
    "just dropped",
    "hot take",
    "link in bio",
    "drop a comment",
    "follow for more",
    "like if",
]

STOPWORDS = set(
    """a an the and or but if so of to in on at for with from by as is are was were be
    been being it its it's that that's this these those i i'm we we're you you're he she
    they me us them my our your their have has had do does did not no yes now then than
    just very really about into over after before out up down off again once here there
    when what which who whom how why all any each few more most other some such only own
    same too can will would could should may might must""".split()
)

URL_RE = re.compile(
    r"https?://[^\s]+|www\.[^\s]+|\b[a-z0-9-]+\.(?:com|net|org|io|gg|dev|app|co|uk|games?|example)\b(?:/[^\s]*)?",
    re.I,
)
NUMBER_RE = re.compile(r"\d[\d,]*(?:\.\d+)?")
QUOTE_RE = re.compile(r"[\"“]([^\"”]{12,})[\"”]")
HASHTAG_RE = re.compile(r"(?<!\w)#[A-Za-z0-9_]+")
EMOJI_RE = re.compile(
    "["
    "\U0001f000-\U0001faff"
    "\u2600-\u27bf"
    "\u2b00-\u2bff"
    "\u2190-\u21ff"
    "\u2300-\u23ff"
    "]"
)


def normalize_space(text):
    return " ".join(text.split())


def normalize_text(text):
    """Lowercase, links and punctuation gone, single spaces: for repeat checks."""
    text = URL_RE.sub(" ", text.lower())
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    return " ".join(text.split())


def stem(word):
    if len(word) > 3 and word.endswith("s") and not word.endswith("ss"):
        return word[:-1]
    return word


def content_tokens(text):
    words = normalize_text(text).split()
    return {stem(w) for w in words if len(w) >= 3 and w not in STOPWORDS}


def numbers_in(text):
    found = set()
    for raw in NUMBER_RE.findall(text):
        token = raw.rstrip(",.").replace(",", "")
        if token:
            found.add(token)
    return found


def devlog_lines(devlog_text):
    """Every non-empty line of the devlog, trimmed: what a source may be."""
    return {line.strip() for line in devlog_text.splitlines() if line.strip()}


def check_data(data, devlog_text, brief_text="", strict=False):
    """Check a parsed posts.json. Returns (errors, warnings), each a list of strings."""
    errors = []
    warnings = []

    def err(where, message):
        errors.append(f"{where}: {message}" if where else message)

    def warn(where, message):
        warnings.append(f"{where}: {message}" if where else message)

    if not isinstance(data, dict):
        return ["posts.json: top level must be a JSON object"], []

    extra = sorted(set(data) - TOP_KEYS)
    if extra:
        err("", f"unexpected top-level field(s): {', '.join(extra)}")
    for key in ("game", "devlog"):
        value = data.get(key)
        if not isinstance(value, str) or not value.strip():
            err("", f'"{key}" must be a non-empty string')
    notes = data.get("notes")
    if notes is not None and (not isinstance(notes, str) or not notes.strip()):
        err("", '"notes" must be a non-empty string when present')

    posts = data.get("posts")
    if not isinstance(posts, list):
        err("", '"posts" must be a list')
        return errors, warnings

    if len(posts) > MAX_POSTS:
        err("", f"{len(posts)} posts; at most {MAX_POSTS} are allowed")
    if len(posts) < MAX_POSTS and not (isinstance(notes, str) and notes.strip()):
        err(
            "",
            f"only {len(posts)} post(s): fewer than {MAX_POSTS} needs a \"notes\" field saying why",
        )

    lines = devlog_lines(devlog_text)
    haystack = (devlog_text + "\n" + brief_text).lower()
    haystack_numbers = numbers_in(devlog_text + "\n" + brief_text)
    haystack_flat = normalize_space(haystack)

    seen_sources = {}
    seen_links = set()
    seen_slots = {}
    valid_posts = []  # (index, platform, text) for repeat checks

    for i, post in enumerate(posts):
        where = f"post {i + 1}"
        if not isinstance(post, dict):
            err(where, "must be a JSON object")
            continue
        extra = sorted(set(post) - POST_KEYS)
        if extra:
            err(where, f"unexpected field(s): {', '.join(extra)}")
        missing = sorted(POST_KEYS - set(post))
        if missing:
            err(where, f"missing field(s): {', '.join(missing)}")

        platform = post.get("platform")
        if platform not in PLATFORM_LIMITS:
            err(where, f'platform must be "x" or "bluesky" (got {platform!r})')
            platform = None
        if platform:
            where = f"post {i + 1} ({platform})"

        day = post.get("day")
        if isinstance(day, bool) or not isinstance(day, int) or not 1 <= day <= 7:
            err(where, f"day must be a whole number from 1 to 7 (got {day!r})")

        text = post.get("text")
        if not isinstance(text, str) or not text.strip():
            err(where, "text must be a non-empty string")
            text = None
        else:
            if text != text.strip():
                warn(where, "text has leading or trailing spaces")
            if "\n\n" in text:
                warn(where, "text has blank lines in it")
            limit = PLATFORM_LIMITS[platform] if platform else None
            if limit is not None and len(text) > limit:
                err(where, f"text is {len(text)} characters; {platform} allows {limit}")
            for word in HYPE_WORDS:
                if re.search(r"(?<![a-z])" + re.escape(word) + r"(?![a-z])", text, re.I):
                    warn(where, f'hype word "{word}"')
            tags = HASHTAG_RE.findall(text)
            if len(tags) > 1:
                warn(where, f"hashtag pile ({len(tags)} hashtags)")
            if platform == "bluesky" and tags:
                warn(where, "hashtags on Bluesky")
            emojis = EMOJI_RE.findall(text)
            if len(emojis) > 1:
                warn(where, f"emoji pile ({len(emojis)} emoji)")
            if re.search(r"\*\*|__|^\s*[-*•]\s|^#+\s", text, re.M):
                warn(where, "markdown in text")
            if re.search(r"!!|\?!|!\?", text):
                warn(where, 'double punctuation such as "!!"')
            for link in URL_RE.findall(text):
                link = link.rstrip(".,;:!?)")
                key = link.lower()
                if key in seen_links:
                    continue
                seen_links.add(key)
                if key not in haystack and key.rstrip("/") not in haystack:
                    err(where, f'link "{link}" is not in the devlog or brief')
            for num in sorted(numbers_in(text)):
                if num not in haystack_numbers:
                    err(where, f'number "{num}" is not in the devlog or brief')
            for quote in QUOTE_RE.findall(text):
                if normalize_space(quote).lower() not in haystack_flat:
                    short = quote if len(quote) <= 40 else quote[:37] + "..."
                    err(where, f'quote "{short}" is not in the devlog or brief')

        media = post.get("media")
        if not isinstance(media, str) or not media.strip():
            err(where, "media must be a non-empty string")
        elif not media.startswith(MEDIA_PREFIXES):
            err(where, 'media must start with "image: ", "clip: " or "none: "')
        elif len(media.split(":", 1)[1].strip()) < 3:
            err(where, "media needs a short description after the prefix")

        source = post.get("source")
        if not isinstance(source, str) or not source.strip():
            err(where, "source must be a non-empty string")
        else:
            if "\n" in source or "\r" in source:
                err(where, "source must be one single devlog line")
            if source != source.strip():
                err(where, "source must be trimmed (no leading or trailing spaces)")
            stripped = source.strip()
            if stripped and stripped not in lines:
                err(where, f"source line is not in the devlog: {stripped[:80]!r}")
            elif stripped:
                if stripped in seen_sources:
                    other = seen_sources[stripped]
                    err(where, f"same source line as post {other}: one line, one post")
                else:
                    seen_sources[stripped] = i + 1

        if platform and isinstance(day, int) and not isinstance(day, bool) and 1 <= day <= 7:
            slot = (platform, day)
            if slot in seen_slots:
                warn(where, f"second {platform} post on day {day} (also post {seen_slots[slot]})")
            else:
                seen_slots[slot] = i + 1

        if text is not None:
            valid_posts.append((i + 1, platform or "?", text))

    # Repeat checks: identical after normalising, or nearly the same words.
    for a in range(len(valid_posts)):
        ia, pa, ta = valid_posts[a]
        na = normalize_text(ta)
        toka = content_tokens(ta)
        for b in range(a + 1, len(valid_posts)):
            ib, pb, tb = valid_posts[b]
            nb = normalize_text(tb)
            if not na or not nb:
                continue
            if na == nb:
                err(
                    f"post {ib} ({pb})",
                    f"same text as post {ia} ({pa}): two posts, one point",
                )
                continue
            tokb = content_tokens(tb)
            union = toka | tokb
            shared = toka & tokb
            jaccard = len(shared) / len(union) if union else 0.0
            ratio = difflib.SequenceMatcher(None, na, nb).ratio()
            if (jaccard >= 0.5 and len(shared) >= 2) or ratio >= 0.72:
                err(
                    f"post {ib} ({pb})",
                    f"near-repeat of post {ia} ({pa}) "
                    f"(shared words {round(jaccard * 100)}%, wording {round(ratio * 100)}% alike): "
                    "make a different point or drop one",
                )

    return errors, warnings


def read_text(path, label, errors):
    try:
        return Path(path).read_text(encoding="utf-8")
    except OSError as exc:
        errors.append(f"cannot read {label} {path}: {exc.strerror or exc}")
        return None
    except UnicodeDecodeError:
        errors.append(f"{label} {path} is not valid UTF-8 text")
        return None


def check_files(posts_path, devlog_path, brief_path=None, strict=False):
    """Check files on disk. Returns (errors, warnings, post_count or None)."""
    errors = []
    posts_text = read_text(posts_path, "posts file", errors)
    devlog_text = read_text(devlog_path, "devlog", errors)
    brief_text = ""
    if brief_path is not None:
        loaded = read_text(brief_path, "brief", errors)
        brief_text = loaded or ""
    if posts_text is None or devlog_text is None:
        return errors, [], None
    try:
        data = json.loads(posts_text)
    except json.JSONDecodeError as exc:
        errors.append(f"posts.json is not valid JSON: {exc.msg} (line {exc.lineno}, column {exc.colno})")
        return errors, [], None
    errors2, warnings = check_data(data, devlog_text, brief_text, strict=strict)
    errors.extend(errors2)
    count = len(data.get("posts", [])) if isinstance(data, dict) and isinstance(data.get("posts"), list) else None
    return errors, warnings, count


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Check a Content Agent posts.json against its devlog."
    )
    parser.add_argument("posts", help="path to posts.json")
    parser.add_argument("--devlog", required=True, help="path to the devlog the posts came from")
    parser.add_argument("--brief", help="path to the game brief (optional; links/numbers may come from it)")
    parser.add_argument(
        "--strict",
        action="store_true",
        help="treat style warnings (hype words, hashtag/emoji piles, markdown) as failures",
    )
    parser.add_argument("--quiet", action="store_true", help="only print problems and the verdict")
    args = parser.parse_args(argv)

    errors, warnings, count = check_files(args.posts, args.devlog, args.brief, strict=args.strict)
    failed = bool(errors) or (args.strict and bool(warnings))
    if not args.quiet:
        if failed:
            print(f"FAIL  {args.posts}" + (f"  ({count} post(s))" if count is not None else ""))
        else:
            print(f"OK    {args.posts}  ({count} post(s))")
        for warning in warnings:
            print(f"  {'ERROR' if args.strict else 'WARN '}  {warning}")
        for error in errors:
            print(f"  ERROR  {error}")
        if args.strict and warnings and not errors:
            print("  (style warnings are errors under --strict)")
    else:
        for error in errors:
            print(f"ERROR  {error}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
