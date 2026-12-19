from __future__ import annotations

import hashlib
import json
from pathlib import Path
import re
import tempfile
import unittest

from scripts import package_plugin
from scripts.build_plugin import codex_manifest


ROOT = Path(__file__).resolve().parents[1]
VERSION = ROOT / "VERSION"
SOURCE_MANIFEST = ROOT / "src/plugin/plugin.json"
PACKAGE_MANIFEST = ROOT / "plugins/mcp-boundary/.codex-plugin/plugin.json"
SOURCE_PROVENANCE = ROOT / "provenance/SOURCES.json"
PACKAGE_PROVENANCE = ROOT / "plugins/mcp-boundary/provenance/SOURCES.json"
UPSTREAM_LOCK = ROOT / "provenance/UPSTREAMS.lock.json"
SUBMISSION = ROOT / "docs/submission/0.2.0.md"
PREVIOUS_SUBMISSION = ROOT / "docs/submission/0.3.0.md"
RELEASE_SUBMISSION = ROOT / "docs/submission/0.4.0.md"
RELEASE_NOTES = ROOT / "docs/releases/0.4.0.md"
DIRECTORY_SUBMISSION = ROOT / "docs/submission/0.4.1.md"
RELEASE_SHA256 = "984ffbfc40e48c0fefe354415393f73d4a2676bea98ad0b154a35a600843c534"
SITE = ROOT / "site/index.html"
LIBRARY = ROOT / "site/library.html"
CHANGELOG = ROOT / "CHANGELOG.md"


class ReleaseSubmissionTests(unittest.TestCase):
    def test_release_version_is_consistent(self) -> None:
        version = VERSION.read_text(encoding="utf-8").strip()
        self.assertEqual(version, DIRECTORY_SUBMISSION.stem)
        source = json.loads(SOURCE_MANIFEST.read_text(encoding="utf-8"))
        package = json.loads(PACKAGE_MANIFEST.read_text(encoding="utf-8"))
        provenance = json.loads(SOURCE_PROVENANCE.read_text(encoding="utf-8"))
        lock = json.loads(UPSTREAM_LOCK.read_text(encoding="utf-8"))
        self.assertEqual(source["version"], version)
        self.assertEqual(package, codex_manifest(source))
        self.assertEqual(provenance["project_version"], version)
        self.assertEqual(lock["workspace_version"], version)
        self.assertEqual(PACKAGE_PROVENANCE.read_bytes(), SOURCE_PROVENANCE.read_bytes())
        changelog = CHANGELOG.read_text(encoding="utf-8")
        self.assertIn(f"## {version}", changelog)
        self.assertIn("## 0.4.0", changelog)
        self.assertIn("## 0.3.0", changelog)
        self.assertIn("## 0.2.0", changelog)

    def test_submission_targets_existing_plugin_and_skills_only(self) -> None:
        text = SUBMISSION.read_text(encoding="utf-8")
        self.assertIn("plugins_6aa72e81844081918770991deb1dbfc8", text)
        self.assertIn("Submission type: **Skills only**", text)
        self.assertIn("dist/mcp-boundary-0.2.0.zip", text)
        self.assertIn("The existing listing was updated", text)
        self.assertIn("Observed public version: `0.2.0`", text)

    def test_submission_has_five_positive_and_three_negative_cases(self) -> None:
        text = SUBMISSION.read_text(encoding="utf-8")
        positive = re.findall(r"^### P([1-5]) —", text, flags=re.MULTILINE)
        negative = re.findall(r"^### N([1-3]) —", text, flags=re.MULTILINE)
        self.assertEqual(positive, ["1", "2", "3", "4", "5"])
        self.assertEqual(negative, ["1", "2", "3"])
        self.assertEqual(text.count("**Test account or fixture data**"), 5)

    def test_current_release_targets_existing_listing_without_overclaim(self) -> None:
        text = RELEASE_SUBMISSION.read_text(encoding="utf-8")
        self.assertIn("plugins_6aa72e81844081918770991deb1dbfc8", text)
        self.assertIn("**Version:** `0.4.0`", text)
        self.assertIn("**Submission type:** **Skills only**", text)
        self.assertIn("dist/mcp-boundary-0.4.0.zip", text)
        self.assertIn("Target state", text)
        self.assertIn("Actual state", text)
        self.assertIn("**Approved**", text)
        self.assertIn("[0.4.1](0.4.1.md)", text)
        self.assertIn("replaced `0.3.0`", text)
        self.assertIn("35 files", text)
        self.assertIn("no new listing", text)
        self.assertIn("current `/plugins/build/mcp-server`", text)
        self.assertIn("2026-10-15", text)
        self.assertIn("historical observation", text)
        self.assertIn("not byte identity with a local package", text)
        self.assertIn("local surrogate", text)

    def test_corrected_directory_submission_uses_existing_listing(self) -> None:
        text = DIRECTORY_SUBMISSION.read_text(encoding="utf-8")
        state = (ROOT / "docs/current-state.md").read_text(encoding="utf-8")
        self.assertIn("plugins_6aa72e81844081918770991deb1dbfc8", text)
        self.assertIn("**Version:** `0.4.1`", text)
        self.assertIn("**Submission type:** **Skills only**", text)
        self.assertIn("**Developer name:** Yifei Fang", text)
        self.assertIn("**Published**", text)
        self.assertIn("| External plugin directory | `0.4.1` published by Yifei Fang |", state)
        self.assertNotIn("`0.4.1` draft", state)
        self.assertIn(f"dist/{package_plugin.ARCHIVE.name}", text)

    def test_release_notes_preserve_evaluation_boundaries(self) -> None:
        notes = RELEASE_NOTES.read_text(encoding="utf-8")
        self.assertIn("No MCP skill", notes)
        self.assertIn("`2/3`", notes)
        self.assertIn("Released `0.2.0`", notes)
        self.assertIn("`3/3`", notes)
        self.assertIn("Initial candidate", notes)
        self.assertIn("Final candidate", notes)
        self.assertIn("six new core cases", notes.lower())
        self.assertIn("no model results", notes)
        self.assertIn("explicit source-file loading", notes)
        self.assertIn("not installed activation", notes)
        self.assertIn("October snapshot only", notes)

    def test_github_release_records_match_published_checksum(self) -> None:
        state = (ROOT / "docs/current-state.md").read_text(encoding="utf-8")
        package_row = next(line for line in state.splitlines() if line.startswith("| Release package |"))
        for record in (package_row, RELEASE_SUBMISSION.read_text(), RELEASE_NOTES.read_text()):
            self.assertEqual(re.findall(r"SHA-256(?: is|:)? `([0-9a-f]{64})`", record), [RELEASE_SHA256])

    def test_directory_records_match_fresh_archive(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory) / package_plugin.ARCHIVE.name
            self.assertEqual(package_plugin.write_archive(archive), 35)
            digest = hashlib.sha256(archive.read_bytes()).hexdigest()
        state = (ROOT / "docs/current-state.md").read_text(encoding="utf-8")
        self.assertNotEqual(digest, RELEASE_SHA256)
        package_row = next(line for line in state.splitlines() if line.startswith("| Directory package |"))
        for record in (package_row, DIRECTORY_SUBMISSION.read_text()):
            self.assertEqual(re.findall(r"SHA-256(?: is|:)? `([0-9a-f]{64})`", record), [digest])

    def test_install_pages_pair_live_directory_with_published_github_tag(self) -> None:
        tag = "v" + RELEASE_NOTES.stem
        listing = "https://chatgpt.com/plugins/plugins_6aa72e81844081918770991deb1dbfc8"
        install_pages = (
            SITE,
            ROOT / "site/zh/index.html",
            ROOT / "mcp-boundary-demo.html",
            ROOT / "README.md",
            ROOT / "README.zh-CN.md",
        )
        for path in install_pages:
            text = path.read_text(encoding="utf-8")
            with self.subTest(path=path):
                if path.suffix == ".md":
                    notice, = (line for line in text.splitlines() if listing in line)
                else:
                    self.assertIn(f'href="{listing}"', text)
                    notice, = re.findall(r'<p class="install-note">([^<]+)</p>', text)
                self.assertIn(DIRECTORY_SUBMISSION.stem, notice)
                self.assertIn("Yifei Fang", notice)
                self.assertNotIn("0.3.0", notice)
                refs = re.findall(r"marketplace add IndelibleVivi/mcp-boundary --ref (\S+)", text)
                self.assertEqual(refs, [tag])
                self.assertIn("codex plugin add mcp-boundary@mcp-boundary", text)
                self.assertIn(f"releases/tag/{tag}", text)
                self.assertNotIn("releases/tag/v0.3.0", text)

    def test_public_site_describes_current_source_without_directory_overclaim(self) -> None:
        text = SITE.read_text(encoding="utf-8")
        library = LIBRARY.read_text(encoding="utf-8")
        zh = (ROOT / "site/zh/index.html").read_text(encoding="utf-8")
        self.assertNotIn("0.4.0 candidate", text)
        self.assertNotIn("0.4.0 候选", zh)
        self.assertIn("./library.html#guide", text)
        self.assertIn("./library.html#lab", text)
        self.assertIn("/mcp-boundary/blob/main/guide/", library)
        self.assertIn("/mcp-boundary/blob/main/lab/", library)
        self.assertNotIn("mcp-boundary-demo.html", text)
        for stale in (
            "0.2.0-alpha.1",
            "SOURCE PACKAGE 0.1.0",
            "Version 0.1.0 / explicitly bounded",
            "No external directory listing",
            "IndelibleVivi/mcp-server-engineering-field-guide",
        ):
            self.assertNotIn(stale, text)

    def test_historical_publication_records_remain_intact(self) -> None:
        historical = SUBMISSION.read_text(encoding="utf-8")
        self.assertIn("Observed public version: `0.2.0`", historical)
        self.assertIn("The public page does not expose the uploaded ZIP digest", historical)
        self.assertIn("not byte identity with a local package", historical)
        prev = PREVIOUS_SUBMISSION.read_text(encoding="utf-8")
        self.assertIn("**Version:** `0.3.0`", prev)
        self.assertIn("**Published**", prev)
        self.assertIn("dist/mcp-boundary-0.3.0.zip", prev)


if __name__ == "__main__":
    unittest.main()
