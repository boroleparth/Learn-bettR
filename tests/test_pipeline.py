"""Run: python -m unittest discover -s tests   (from the repository root)"""
import copy
import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import yaml

from pipeline import build, llm, packs, prompts, workflow
from pipeline.cli import main
from pipeline.repo import Repo
from pipeline.syllabus import Syllabus

ROOT = Path(__file__).resolve().parent.parent
SEMAPHORE = ROOT / "content" / "os" / "os.sync.semaphore.yaml"


def temp_repo() -> Repo:
    tmp = Path(tempfile.mkdtemp())
    for d in ("syllabus", "content", "docs"):
        shutil.copytree(ROOT / d, tmp / d)
    (tmp / "pipeline").mkdir()
    shutil.copy(ROOT / "pipeline" / "providers.yaml", tmp / "pipeline" / "providers.yaml")
    return Repo(tmp)


class SyllabusTests(unittest.TestCase):
    def test_real_syllabus_is_clean(self):
        syl = Syllabus(ROOT / "syllabus")
        self.assertEqual(syl.errors, [])
        self.assertGreater(len(syl.concepts), 500)

    def test_forward_prereq_and_unknown_tool_are_reported(self):
        repo = temp_repo()
        path = repo.syllabus_dir / "cs.yaml"
        old = '{id: cs.data.binary-hex, title: "Binary, decimal and hexadecimal", tier: core,'
        self.assertIn(old, path.read_text())
        text = path.read_text().replace(old, old + ' prereqs: [cs.data.bits-bytes-units], tools: [not-a-tool],')
        path.write_text(text)
        errors = "\n".join(Syllabus(repo.syllabus_dir).errors)
        self.assertIn("comes later in the same domain", errors)
        self.assertIn("unknown tool 'not-a-tool'", errors)
        self.assertIn("prerequisite cycle", errors)

    def test_branch_selection_and_order(self):
        syl = Syllabus(ROOT / "syllabus")
        under = syl.concepts_under("os.sync")
        self.assertIn("os.sync.semaphore", under)
        self.assertTrue(all(c.startswith("os.sync.") for c in under))
        order = syl.curriculum_order()
        self.assertEqual(syl.nodes[order[0]]["stage"], 1)


class PackTests(unittest.TestCase):
    def setUp(self):
        self.syl = Syllabus(ROOT / "syllabus")
        self.pack = yaml.safe_load(SEMAPHORE.read_text())

    def test_example_packs_pass(self):
        for path in (ROOT / "content").glob("*/*.yaml"):
            data = yaml.safe_load(path.read_text())
            self.assertEqual(packs.validate_pack(data, self.syl, path.stem), [], path.name)

    def test_broken_pack_reports_each_problem(self):
        p = copy.deepcopy(self.pack)
        recall = next(c for c in p["cards"] if c["phase"] == "recall")
        del recall["teach"]
        p["cards"][1]["body"] = "word " * 130
        p["cards"].append(dict(p["cards"][0], id="os.sync.semaphore#17"))  # learn card after recall
        errors = "\n".join(packs.validate_pack(p, self.syl, "os.sync.semaphore"))
        self.assertIn("teach must name a learn card", errors)
        self.assertIn("'body' has 130 words", errors)
        self.assertIn("learn cards must all come before recall cards", errors)

    def test_numbers_must_follow_file_order(self):
        p = copy.deepcopy(self.pack)
        p["cards"][2], p["cards"][3] = p["cards"][3], p["cards"][2]
        errors = "\n".join(packs.validate_pack(p, self.syl, "os.sync.semaphore"))
        self.assertIn("in file order", errors)

    def test_inline_code_is_rejected_but_names_pass(self):
        p = copy.deepcopy(self.pack)
        p["cards"][1]["body"] += " Example: `int main() { return 0; }`."
        errors = "\n".join(packs.validate_pack(p, self.syl, "os.sync.semaphore"))
        self.assertIn("is code to read", errors)
        names = {"id": "x", "body": "Use `fork()`, `CREATE INDEX` and `java.util.concurrent.Semaphore`."}
        self.assertEqual(packs.code_snippets(names), [])

    def test_brief_packs_have_their_own_rules(self):
        cid = "cs.data.binary-hex"
        self.assertEqual(self.syl.nodes[cid]["depth"], "brief")
        full = copy.deepcopy(self.pack)
        text = json.dumps(full).replace("os.sync.semaphore", cid)
        long_pack = json.loads(text)
        errors = "\n".join(packs.validate_pack(long_pack, self.syl, cid))
        self.assertIn("a brief pack has at most", errors)
        short = {**long_pack, "cards": [c for c in long_pack["cards"]
                                        if c["id"].endswith(("#02", "#09", "#16"))]}
        for n, c in enumerate(short["cards"], 1):
            c["id"] = f"{cid}#{n:02d}"
            if c["phase"] == "recall":
                c["teach"] = f"{cid}#01"
            c.pop("tools", None)
        self.assertEqual(packs.validate_pack(short, self.syl, cid), [])

    def test_wrong_concept_and_bad_mcq(self):
        p = copy.deepcopy(self.pack)
        mcq = next(c for c in p["cards"] if c["type"] == "mcq")
        mcq["answer"] = 9
        errors = "\n".join(packs.validate_pack(p, self.syl, "os.sync.mutex"))
        self.assertIn("concept must be 'os.sync.mutex'", errors)
        self.assertIn("answer must be the 0-based index", errors)

    def test_strip_fences_and_think(self):
        raw = "<think>hmm</think>Sure!\n```yaml\nconcept: x\n```\nhope it helps"
        self.assertEqual(packs.strip_fences(raw), "concept: x\n")

    def test_header_is_normalised_and_cards_kept(self):
        text = SEMAPHORE.read_text()
        out = Path(tempfile.mkdtemp()) / "p.yaml"
        data = packs.write_pack(out, text, status="reviewed", reviewed_by=["a", "b"])
        self.assertEqual(data["status"], "reviewed")
        self.assertEqual(data["reviewed_by"], ["a", "b"])
        self.assertIn("# ───────────── LEARN ─────────────", out.read_text())
        self.assertEqual(data["cards"], self.pack["cards"])


class ReviewParsingTests(unittest.TestCase):
    def test_errors_force_revise(self):
        r = prompts.parse_review('Here: {"verdict": "pass", "summary": "", "issues": '
                                 '[{"card": "x#01", "severity": "error", "kind": "fact", "detail": "d", "fix": "f"}]}')
        self.assertEqual(r["verdict"], "revise")

    def test_garbage_is_rejected(self):
        with self.assertRaises(ValueError):
            prompts.parse_review("no json here")


class WorkflowTests(unittest.TestCase):
    def setUp(self):
        workflow.ATTEMPTS_DIR = None  # never write raw attempts from tests

    def test_end_to_end_with_mock_provider(self):
        repo = temp_repo()
        syl = Syllabus(repo.syllabus_dir)
        cfg = llm.load_providers(repo.providers_path)
        mock_p = llm.get_provider(cfg, "mock", "drafter")
        cid = "cs.data.character-encoding"
        quiet = lambda *_: None

        self.assertTrue(workflow.draft(repo, syl, mock_p, cid, log=quiet))
        _, data = packs.load(repo.pack_path(cid))
        self.assertEqual((data["concept"], data["status"], data["drafted_by"]), (cid, "draft", "mock"))
        self.assertEqual(packs.validate_pack(data, syl, cid), [])

        self.assertEqual(workflow.review(repo, syl, mock_p, cid, log=quiet), "self-review")
        self.assertEqual(workflow.pack_status(repo, cid), "draft")  # same model can't promote its own draft
        self.assertEqual(workflow.review(repo, syl, mock_p, cid, log=quiet, allow_self_review=True), "pass")
        self.assertEqual(workflow.pack_status(repo, cid), "reviewed")
        self.assertEqual(json.loads(repo.review_path(cid).read_text())[-1]["verdict"], "pass")

        self.assertTrue(workflow.approve(repo, syl, cid, log=quiet))
        _, data = packs.load(repo.pack_path(cid))
        self.assertEqual(data["status"], "live")
        self.assertEqual(data["reviewed_by"], ["mock", "owner"])

        stats = build.build(repo, syl)
        self.assertEqual(stats["packs"], 1)
        index = json.loads((repo.build_dir / "syllabus.json").read_text())
        self.assertEqual(index["nodes"][cid]["cards"], len(data["cards"]))
        self.assertIn("oop.basics.class-object", index["byTool"]["java"])
        self.assertIn(cid, json.loads((repo.build_dir / "cards" / "cs.json").read_text()))

    def test_revise_sends_notes_and_resets_review(self):
        repo = temp_repo()
        syl = Syllabus(repo.syllabus_dir)
        cid = "os.sync.semaphore"
        calls = []

        def fake(provider, system, user):
            calls.append(user)
            return SEMAPHORE.read_text(), {}

        with mock.patch.object(llm, "complete", side_effect=fake):
            ok = workflow.revise(repo, syl, {"name": "fake", "model": "fake-1"}, cid,
                                 ["card 10 gets a date wrong"], log=lambda *_: None)
        self.assertTrue(ok)
        self.assertIn("card 10 gets a date wrong", calls[0])
        _, data = packs.load(repo.pack_path(cid))
        self.assertEqual((data["status"], data["reviewed_by"], data["drafted_by"]), ("draft", [], "human"))

    def test_failed_checks_are_sent_back_for_repair(self):
        repo = temp_repo()
        syl = Syllabus(repo.syllabus_dir)
        good = SEMAPHORE.read_text().replace("os.sync.semaphore", "os.sync.mutex")
        bad = good.replace("teach: os.sync.mutex#02\n", "", 1)
        replies = iter([(bad, {}), (good, {})])
        calls = []

        def fake(provider, system, user):
            calls.append(user)
            return next(replies)

        with mock.patch.object(llm, "complete", side_effect=fake):
            ok = workflow.draft(repo, syl, {"name": "fake", "model": "fake-1"}, "os.sync.mutex", log=lambda *_: None)
        self.assertTrue(ok)
        self.assertEqual(len(calls), 2)
        self.assertIn("TASK: REPAIR", calls[1])
        self.assertIn("teach must name a learn card", calls[1])

    def test_gives_up_after_max_repairs_and_keeps_attempt(self):
        repo = temp_repo()
        # The real os.sync.mutex pack is copied in; this test needs it absent.
        repo.pack_path("os.sync.mutex").unlink(missing_ok=True)
        syl = Syllabus(repo.syllabus_dir)
        with mock.patch.object(llm, "complete", return_value=("not: [valid", {})):
            ok = workflow.draft(repo, syl, {"name": "fake", "model": "fake-1"}, "os.sync.mutex",
                                max_repairs=1, log=lambda *_: None)
        self.assertFalse(ok)
        self.assertTrue(repo.failed_path("os.sync.mutex").exists())
        self.assertFalse(repo.pack_path("os.sync.mutex").exists())

    def test_cli_validate_on_real_repo(self):
        with mock.patch("sys.stdout"):
            self.assertEqual(main(["validate"]), 0)


if __name__ == "__main__":
    unittest.main()
