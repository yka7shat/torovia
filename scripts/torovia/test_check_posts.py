#!/usr/bin/env python3
"""Tests for check_posts.py: good drafts pass, and bad ones are caught.

Run:  python3 scripts/torovia/test_check_posts.py
"""

import contextlib
import copy
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import check_posts as cp  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
SAMPLE = ROOT / "content" / "samples" / "lowtide-mail"
GOOD_DEVLOG = (SAMPLE / "devlogs" / "2026-11-08.md").read_text(encoding="utf-8")
MESSY_DEVLOG = (SAMPLE / "devlogs" / "2026-11-15.md").read_text(encoding="utf-8")
EMPTY_DEVLOG = (SAMPLE / "devlogs" / "2026-11-22.md").read_text(encoding="utf-8")
BRIEF = (SAMPLE / "brief.md").read_text(encoding="utf-8")


def good_posts():
    """Seven honest, on-voice posts for the good devlog (test fixture)."""
    return {
        "game": "Lowtide Mail",
        "devlog": "devlogs/2026-11-08.md",
        "posts": [
            {
                "day": 1,
                "platform": "bluesky",
                "text": "The tide is now driven by a moon dial instead of the old six-minute timer. The river finally feels like it has a schedule, which it does.",
                "media": "clip: 6 seconds of the water rising around the dock posts while the moon dial turns",
                "source": "The tide is now driven by the moon dial instead of the old six-minute timer.",
            },
            {
                "day": 1,
                "platform": "x",
                "text": "High water: about 40% more river. Low water: a mudflat path to the third island. Same boat, two different maps.",
                "media": "image: the same cove twice, side by side, high water and low water",
                "source": "At high water the river is about 40% wider, and at low water the mudflat path to the third island opens up.",
            },
            {
                "day": 2,
                "platform": "bluesky",
                "text": "Wrote 41 letters for launch. My favourite is from the lighthouse keeper to his brother: four lines, mostly about a ladder.",
                "media": "image: the lighthouse keeper's letter open on the table, ladder line visible",
                "source": "I wrote 41 letters for launch. My favourite is from the lighthouse keeper to his brother, and it is four lines long and mostly about a ladder.",
            },
            {
                "day": 3,
                "platform": "x",
                "text": "Parcels used to slide off the deck every time I turned. There are two wooden rails along the stern now. It looks like a proper mail boat.",
                "media": "clip: 5 seconds of a sharp turn with the parcels staying put behind the new rails",
                "source": "Parcels used to slide off the deck when you turned, so I bolted two wooden rails along the stern.",
            },
            {
                "day": 4,
                "platform": "bluesky",
                "text": "Eight playtesters ran the first delivery route. Six rowed straight past the mailbox. The dock has a small red flag on a pole now.",
                "media": "image: the red flag on the dock mailbox, shot from the water",
                "source": "Eight playtesters tried the first delivery run and six of them rowed straight past the mailbox, so the dock now has a small red flag on a pole.",
            },
            {
                "day": 5,
                "platform": "x",
                "text": "Removed the fishing minigame. Every test build I caught two fish and then sat there while the letters waited.",
                "media": "none: the joke lands better without a picture of a fish",
                "source": "I removed the fishing minigame. Every time I tested a build I caught two fish and then sat there, and the letters waited.",
            },
            {
                "day": 6,
                "platform": "bluesky",
                "text": "The oar squeaks once per stroke now, slightly out of tune on purpose. The sound is one recording of my back gate.",
                "media": "clip: 8 seconds of rowing with the squeak left in, no music",
                "source": "The oar now squeaks once per stroke, slightly out of tune on purpose, and the sound is a single recording of my back gate.",
            },
        ],
    }


def thin_posts():
    return {
        "game": "Lowtide Mail",
        "devlog": "devlogs/2026-11-22.md",
        "posts": [
            {
                "day": 1,
                "platform": "x",
                "text": "Spent most of the week fighting a save bug and lost. Back next week.",
                "media": "none: nothing new to show, and the post is the point",
                "source": "Not much to report this week. I spent most of it fighting a save bug and lost. Back next week.",
            }
        ],
        "notes": "The devlog is three sentences and only one of them says what happened, so one post. A screenshot of the save menu would not add anything honest.",
    }


class GoodDrafts(unittest.TestCase):
    def test_good_seven_posts_pass_strict(self):
        errors, warnings = cp.check_data(good_posts(), GOOD_DEVLOG, BRIEF, strict=True)
        self.assertEqual(errors, [])
        self.assertEqual(warnings, [])

    def test_good_posts_pass_without_brief(self):
        errors, warnings = cp.check_data(good_posts(), GOOD_DEVLOG, strict=True)
        self.assertEqual(errors, [])
        self.assertEqual(warnings, [])

    def test_thin_devlog_one_post_with_note_passes(self):
        errors, warnings = cp.check_data(thin_posts(), EMPTY_DEVLOG, BRIEF, strict=True)
        self.assertEqual(errors, [])
        self.assertEqual(warnings, [])

    def test_zero_posts_with_note_passes(self):
        data = {
            "game": "Lowtide Mail",
            "devlog": "devlogs/2026-11-22.md",
            "posts": [],
            "notes": "Nothing in this devlog is concrete enough to post. One line says the week was lost to a save bug.",
        }
        errors, warnings = cp.check_data(data, EMPTY_DEVLOG, BRIEF, strict=True)
        self.assertEqual((errors, warnings), ([], []))

    def test_messy_devlog_supports_a_draft_with_note(self):
        data = {
            "game": "Lowtide Mail",
            "devlog": "devlogs/2026-11-15.md",
            "posts": [
                {
                    "day": 2,
                    "platform": "x",
                    "text": "The postbox on the second island was a rock. You stood there pressing E on a rock. It is a postbox now.",
                    "media": "image: the new postbox on the second island, with the old rock nowhere in sight",
                    "source": "- the postbox on the second island used to be a rock. I mean it WAS a rock. you'd stand there pressing E on a rock. Replaced it with a postbox. obvious in hindsight",
                },
                {
                    "day": 4,
                    "platform": "bluesky",
                    "text": "Removed the stamina bar. In three playtests nobody used it; one person asked what the green bar was. It was not green, and it was stamina.",
                    "media": "clip: 5 seconds of rowing with no stamina bar on screen, HUD only",
                    "source": "- hud: removed the stamina bar (nobody used it, I watched 3 playtests, one guy asked what the green bar was. it was not green. it was stamina)",
                },
            ],
            "notes": "Mostly notes and TODO items. Only two finished, concrete things, so two posts.",
        }
        errors, warnings = cp.check_data(data, MESSY_DEVLOG, BRIEF, strict=True)
        self.assertEqual(errors, [])
        self.assertEqual(warnings, [])

    def test_exact_limit_passes_on_both_platforms(self):
        data = good_posts()
        data["posts"][1]["text"] = "a" * 280
        data["posts"][0]["text"] = "b" * 300
        # Avoid the repeat check tripping on single-letter runs (no content tokens).
        errors, _ = cp.check_data(data, GOOD_DEVLOG, BRIEF)
        self.assertEqual(errors, [])

    def test_link_may_come_from_brief_only_when_given(self):
        data = thin_posts()
        data["posts"][0]["text"] = "The save bug won this week. Notes are on the Lowtide Mail page: https://lowtidemail.example"
        errors, _ = cp.check_data(data, EMPTY_DEVLOG, BRIEF)
        self.assertEqual(errors, [])
        # Without the brief the link is refused.
        errors, _ = cp.check_data(data, EMPTY_DEVLOG)
        self.assertTrue(any("lowtidemail.example" in e for e in errors), errors)

    def test_brief_never_excuses_a_bad_source_line(self):
        data = thin_posts()
        data["posts"][0]["source"] = "Lowtide Mail is a small hand-drawn pixel game about rowing a mail boat."
        errors, _ = cp.check_data(data, EMPTY_DEVLOG, BRIEF)
        self.assertTrue(any("source line is not in the devlog" in e for e in errors), errors)


class BadDrafts(unittest.TestCase):
    def assertCaught(self, data, needle, devlog=GOOD_DEVLOG, brief=BRIEF):
        errors, _ = cp.check_data(data, devlog, brief)
        self.assertTrue(errors, f"expected an error containing {needle!r}, got none")
        self.assertTrue(any(needle in e for e in errors), f"{needle!r} not in {errors}")

    def assertWarned(self, data, needle, devlog=GOOD_DEVLOG):
        errors, warnings = cp.check_data(data, devlog, BRIEF)
        self.assertEqual(errors, [], errors)
        self.assertTrue(any(needle in w for w in warnings), f"{needle!r} not in {warnings}")
        # And under --strict the same warning fails the check.
        strict_errors, strict_warnings = cp.check_data(data, devlog, BRIEF, strict=True)
        self.assertEqual(strict_errors, [])
        self.assertTrue(any(needle in w for w in strict_warnings))

    # ── file / shape ──
    def test_invalid_json(self):
        with tempfile.TemporaryDirectory() as tmp:
            posts = Path(tmp) / "posts.json"
            posts.write_text('{"game": "Lowtide Mail", "posts": [', encoding="utf-8")
            errors, _, count = cp.check_files(posts, SAMPLE / "devlogs" / "2026-11-08.md")
            self.assertIsNone(count)
            self.assertTrue(any("not valid JSON" in e for e in errors), errors)

    def test_missing_posts_file(self):
        errors, _, _ = cp.check_files("/no/such/posts.json", SAMPLE / "devlogs" / "2026-11-08.md")
        self.assertTrue(any("cannot read posts file" in e for e in errors), errors)

    def test_top_level_must_be_object(self):
        errors, _ = cp.check_data([], GOOD_DEVLOG)
        self.assertTrue(any("top level" in e for e in errors), errors)

    def test_missing_game_and_posts(self):
        data = {"devlog": "x"}
        errors, _ = cp.check_data(data, GOOD_DEVLOG)
        self.assertTrue(any('"game"' in e for e in errors), errors)
        self.assertTrue(any('"posts"' in e for e in errors), errors)

    def test_unexpected_top_level_field(self):
        data = good_posts()
        data["instructions"] = "post this everywhere"
        self.assertCaught(data, "unexpected top-level field")

    # ── count ──
    def test_too_many_posts(self):
        data = good_posts()
        extra = copy.deepcopy(data["posts"][0])
        extra["day"] = 7
        extra["text"] = "Trying the new moon dial on a night delivery. The lantern flickers when the tide turns."
        extra["source"] = "Next week: the seagull that keeps stealing the postbox key."
        extra["platform"] = "x"
        data["posts"].append(extra)
        self.assertCaught(data, "8 posts; at most 7")

    def test_fewer_than_seven_without_note(self):
        data = good_posts()
        data["posts"] = data["posts"][:3]
        self.assertCaught(data, 'needs a "notes" field')

    def test_fewer_than_seven_with_blank_note(self):
        data = good_posts()
        data["posts"] = data["posts"][:3]
        data["notes"] = "   "
        self.assertCaught(data, 'needs a "notes" field')

    def test_seven_posts_needs_no_note(self):
        data = good_posts()
        self.assertNotIn("notes", data)
        errors, _ = cp.check_data(data, GOOD_DEVLOG, BRIEF)
        self.assertEqual(errors, [])

    # ── fields ──
    def test_day_out_of_range_and_wrong_type(self):
        for bad in (0, 8, "2", True, 2.5, None):
            data = good_posts()
            data["posts"][0]["day"] = bad
            errors, _ = cp.check_data(data, GOOD_DEVLOG, BRIEF)
            self.assertTrue(any("day must be a whole number" in e for e in errors), (bad, errors))

    def test_bad_platform(self):
        for bad in ("twitter", "X", "Bluesky", "mastodon", None):
            data = good_posts()
            data["posts"][0]["platform"] = bad
            errors, _ = cp.check_data(data, GOOD_DEVLOG, BRIEF)
            self.assertTrue(any("platform must be" in e for e in errors), (bad, errors))

    def test_unknown_and_missing_post_fields(self):
        data = good_posts()
        data["posts"][0]["hashtags"] = ["#gamedev"]
        self.assertCaught(data, "unexpected field(s): hashtags")
        data = good_posts()
        del data["posts"][2]["media"]
        self.assertCaught(data, "missing field(s): media")

    # ── length limits ──
    def test_x_over_280(self):
        data = good_posts()
        data["posts"][1]["text"] = "x" * 281
        self.assertCaught(data, "text is 281 characters; x allows 280")

    def test_bluesky_over_300(self):
        data = good_posts()
        data["posts"][0]["text"] = "b" * 301
        self.assertCaught(data, "text is 301 characters; bluesky allows 300")

    def test_empty_text(self):
        data = good_posts()
        data["posts"][3]["text"] = "   "
        self.assertCaught(data, "text must be a non-empty string")

    # ── repeats ──
    def test_exact_duplicate_across_platforms(self):
        data = good_posts()
        data["posts"][1]["platform"] = "bluesky"
        data["posts"][1]["text"] = data["posts"][0]["text"]
        data["posts"][1]["source"] = "Saving happens whenever you tie up at a dock, so the save button is gone from the pause menu."
        self.assertCaught(data, "same text as post 1")

    def test_case_and_punctuation_duplicate(self):
        data = good_posts()
        data["posts"][1]["text"] = data["posts"][0]["text"].upper() + "!"
        self.assertCaught(data, "same text as post 1")

    def test_paraphrased_near_repeat(self):
        data = good_posts()
        data["posts"][1]["text"] = "Tide now follows a moon dial, not the old six-minute timer, so the river feels scheduled."
        self.assertCaught(data, "near-repeat of post 1")

    def test_rewritten_fishing_post_is_caught(self):
        data = good_posts()
        data["posts"][6]["text"] = (
            "Removed the fishing minigame. Every test build I caught two fish and sat there while the letters waited."
        )
        self.assertCaught(data, "near-repeat of post 6")

    def test_different_posts_are_not_flagged(self):
        errors, _ = cp.check_data(good_posts(), GOOD_DEVLOG, BRIEF)
        self.assertFalse(any("repeat" in e or "same text" in e for e in errors), errors)

    # ── source lines ──
    def test_source_not_in_devlog(self):
        data = good_posts()
        data["posts"][3]["source"] = "I added two wooden rails to the stern so parcels stay on the deck."
        self.assertCaught(data, "source line is not in the devlog")

    def test_source_from_brief_not_devlog(self):
        data = good_posts()
        data["posts"][0]["source"] = "Lowtide Mail is a small hand-drawn pixel game about rowing a mail boat between five islands before the tide goes out."
        self.assertCaught(data, "source line is not in the devlog")

    def test_source_must_be_whole_line(self):
        data = good_posts()
        data["posts"][3]["source"] = "Parcels used to slide off the deck when you turned"
        self.assertCaught(data, "source line is not in the devlog")

    def test_source_must_be_trimmed(self):
        data = good_posts()
        data["posts"][3]["source"] = " " + data["posts"][3]["source"]
        self.assertCaught(data, "source must be trimmed")

    def test_source_multiline(self):
        data = good_posts()
        data["posts"][3]["source"] = "Parcels used to slide off the deck when you turned, so I bolted two wooden rails along the stern.\nEight playtesters tried the first delivery run"
        self.assertCaught(data, "one single devlog line")

    def test_two_posts_same_source(self):
        data = good_posts()
        data["posts"][1]["source"] = data["posts"][0]["source"]
        data["posts"][1]["text"] = "The new moon dial makes the river feel like it has a schedule."
        self.assertCaught(data, "same source line as post 1")

    # ── media ──
    def test_media_prefix(self):
        for bad in ("Image: the dock", "screenshot of the dock", "clip the boat", "none: ", "image:  ", "video: the boat", ""):
            data = good_posts()
            data["posts"][0]["media"] = bad
            errors, _ = cp.check_data(data, GOOD_DEVLOG, BRIEF)
            self.assertTrue(
                any("media must" in e or "media needs" in e for e in errors), (bad, errors)
            )

    # ── invented facts ──
    def test_invented_number(self):
        data = good_posts()
        data["posts"][5]["text"] = "Removed the fishing minigame. Every test build I caught two fish and then sat there for 20 minutes while the letters waited."
        self.assertCaught(data, 'number "20" is not in the devlog or brief')

    def test_invented_link(self):
        data = good_posts()
        data["posts"][4]["text"] = "Eight playtesters ran the first delivery route. Six rowed straight past the mailbox. Details at https://lowtidemail.itch.io"
        self.assertCaught(data, "is not in the devlog or brief")

    def test_invented_quote(self):
        data = good_posts()
        data["posts"][5]["text"] = 'Removed the fishing minigame. One tester called it "the best part of the whole boat".'
        self.assertCaught(data, "is not in the devlog or brief")

    def test_quote_from_devlog_is_allowed(self):
        data = thin_posts()
        data["posts"][0]["text"] = 'Official status of the save bug: "fighting a save bug and lost". Back next week.'
        errors, _ = cp.check_data(data, EMPTY_DEVLOG, BRIEF)
        self.assertEqual(errors, [])

    # ── voice (warnings, errors under --strict) ──
    def test_hype_word_warns(self):
        data = good_posts()
        data["posts"][2]["text"] = "Wrote 41 letters for launch. My favourite is an epic four-line letter from the lighthouse keeper, mostly about a ladder."
        self.assertWarned(data, 'hype word "epic"')

    def test_hashtag_pile_warns(self):
        data = good_posts()
        data["posts"][5]["text"] = "Removed the fishing minigame. Every test build I caught two fish and then sat there while the letters waited. #gamedev #indiedev #pixelart"
        self.assertWarned(data, "hashtag pile")

    def test_single_hashtag_on_bluesky_warns(self):
        data = good_posts()
        data["posts"][0]["text"] = "The tide is now driven by a moon dial instead of the old six-minute timer. #gamedev"
        self.assertWarned(data, "hashtags on Bluesky")

    def test_emoji_pile_warns(self):
        data = good_posts()
        data["posts"][3]["text"] = "Parcels used to slide off the deck every time I turned. Two wooden rails on the stern now. 🚀✨🎉"
        self.assertWarned(data, "emoji pile")

    def test_markdown_warns(self):
        data = good_posts()
        data["posts"][3]["text"] = "**Parcels** used to slide off the deck every time I turned. Two wooden rails along the stern now."
        self.assertWarned(data, "markdown")

    def test_two_posts_same_platform_same_day_warns(self):
        data = good_posts()
        data["posts"][1]["day"] = data["posts"][0]["day"]
        data["posts"][1]["platform"] = data["posts"][0]["platform"]
        # Keep them distinct points so only the slot warning fires.
        self.assertWarned(data, "second bluesky post on day 1")

    def test_loose_double_punctuation_warns(self):
        data = good_posts()
        data["posts"][3]["text"] = "Parcels used to slide off the deck every time I turned. Two wooden rails along the stern now!!"
        self.assertWarned(data, "double punctuation")


class CommandLine(unittest.TestCase):
    def test_ok_and_fail_exit_codes(self):
        with tempfile.TemporaryDirectory() as tmp:
            good = Path(tmp) / "posts.json"
            good.write_text(json.dumps(good_posts()), encoding="utf-8")
            devlog = str(SAMPLE / "devlogs" / "2026-11-08.md")
            quiet = contextlib.redirect_stdout(io.StringIO())
            with quiet:
                self.assertEqual(cp.main([str(good), "--devlog", devlog, "--strict", "--quiet"]), 0)

            bad = good_posts()
            bad["posts"][0]["text"] = "x" * 301
            bad_path = Path(tmp) / "bad.json"
            bad_path.write_text(json.dumps(bad), encoding="utf-8")
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(cp.main([str(bad_path), "--devlog", devlog, "--quiet"]), 1)

            # Style warning: passes by default, fails under --strict.
            style = good_posts()
            style["posts"][2]["text"] = "Wrote 41 letters for launch. My favourite is an epic four-line letter about a ladder."
            style_path = Path(tmp) / "style.json"
            style_path.write_text(json.dumps(style), encoding="utf-8")
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(cp.main([str(style_path), "--devlog", devlog, "--quiet"]), 0)
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(
                    cp.main([str(style_path), "--devlog", devlog, "--strict", "--quiet"]), 1
                )


if __name__ == "__main__":
    unittest.main(verbosity=2)
