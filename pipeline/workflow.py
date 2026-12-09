"""Draft → check → review → approve, one concept at a time."""
from __future__ import annotations

import datetime as dt
import json

from pipeline import llm, packs, prompts
from pipeline.repo import Repo
from pipeline.syllabus import Syllabus


def now() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def pack_status(repo: Repo, cid: str) -> str | None:
    path = repo.pack_path(cid)
    if not path.exists():
        return None
    try:
        return packs.load(path)[1].get("status")
    except ValueError:
        return "broken"


def choose_example(repo: Repo, syl: Syllabus, cid: str) -> str:
    """A human-written pack, preferably from the same domain, never the target itself."""
    domain = syl.nodes[cid]["domain"]
    candidates = []
    for path in sorted(repo.content_dir.glob("*/*.yaml")):
        try:
            text, data = packs.load(path)
        except ValueError:
            continue
        if data.get("drafted_by") == "human" and data.get("concept") != cid:
            candidates.append((0 if path.parent.name == domain else 1, path.name, text))
    if not candidates:
        raise RuntimeError("no human-written example pack found in content/ to show the model")
    return sorted(candidates)[0][2]


def _generate(provider: dict, system: str, user: str, syl: Syllabus, cid: str, max_repairs: int, log):
    """Call the model, check the result, and send failures back for repair."""
    last_text, errors = "", []
    for attempt in range(max_repairs + 1):
        text, usage = llm.complete(provider, system, user)
        log(f"  {'draft' if attempt == 0 else 'repair'} {attempt + 1}: {usage.get('input')} in / {usage.get('output')} out tokens")
        _keep_attempt(provider, cid, attempt, text)
        last_text = packs.prune_tools(packs.strip_fences(text), syl)
        data, err = packs.parse(last_text)
        errors = [err] if err else packs.validate_pack(data, syl, cid)
        if not errors:
            return last_text, []
        log(f"  {len(errors)} check(s) failed: {errors[0]}" + (" ..." if len(errors) > 1 else ""))
        user = prompts.repair_user(syl, cid, last_text, errors)
    return last_text, errors


ATTEMPTS_DIR = None  # set by the CLI to keep every raw model answer for debugging


def _keep_attempt(provider, cid, attempt, text):
    if ATTEMPTS_DIR is None:
        return
    ATTEMPTS_DIR.mkdir(parents=True, exist_ok=True)
    (ATTEMPTS_DIR / f"{cid}.{provider['name']}.{attempt + 1}.txt").write_text(text)


def draft(repo: Repo, syl: Syllabus, provider: dict, cid: str, max_repairs: int = 2, log=print) -> bool:
    template = repo.template_path.read_text()
    system = prompts.draft_system(template, choose_example(repo, syl, cid), provider["model"])
    text, errors = _generate(provider, system, prompts.draft_user(syl, cid), syl, cid, max_repairs, log)
    if errors:
        failed = repo.failed_path(cid)
        failed.parent.mkdir(parents=True, exist_ok=True)
        failed.write_text("# Failed automated checks:\n" + "".join(f"#  - {e}\n" for e in errors) + text)
        log(f"  FAILED: kept the last attempt in {failed.relative_to(repo.root)}")
        return False
    packs.write_pack(repo.pack_path(cid), text, concept=cid, version=1, status="draft",
                     drafted_by=provider["model"], reviewed_by=[], retired=[])
    repo.failed_path(cid).unlink(missing_ok=True)
    log(f"  wrote {repo.pack_path(cid).relative_to(repo.root)}")
    return True


def review(repo: Repo, syl: Syllabus, reviewer: dict, cid: str, fixer: dict | None = None,
           max_repairs: int = 2, log=print, allow_self_review: bool = False) -> str:
    """Cross-check a pack. Returns the verdict: pass, revise, or fixed (fixed and re-passed)."""
    path = repo.pack_path(cid)
    text, data = packs.load(path)
    errors = packs.validate_pack(data, syl, cid)
    if errors:
        log(f"  skipped: fails automated checks first ({errors[0]})")
        return "invalid"
    template = repo.template_path.read_text()
    result = _review_call(repo, syl, reviewer, template, cid, text, log)
    if result["verdict"] == "revise" and fixer:
        errs = [i for i in result["issues"] if i.get("severity") == "error"]
        log(f"  fixing {len(errs)} error(s) with {fixer['name']}")
        system = prompts.draft_system(template, choose_example(repo, syl, cid), fixer["model"])
        new_text, problems = _generate(fixer, system, prompts.fix_user(syl, cid, text, result["issues"]),
                                       syl, cid, max_repairs, log)
        if problems:
            log("  fix failed the automated checks; pack left as it was")
        else:
            data = packs.write_pack(path, new_text, concept=cid, status="draft", drafted_by=data.get("drafted_by"),
                                    reviewed_by=data.get("reviewed_by") or [], version=data.get("version", 1),
                                    retired=data.get("retired") or [])
            text = path.read_text()
            result = _review_call(repo, syl, reviewer, template, cid, text, log)
            if result["verdict"] == "pass":
                result["verdict"] = "fixed"
    if result["verdict"] in ("pass", "fixed") and reviewer["model"] == data.get("drafted_by") and not allow_self_review:
        log("  not marked reviewed: the reviewer is the model that drafted it, and a model checking its own "
            "work misses its own mistakes. Review with a different model, or pass --allow-self-review.")
        return "self-review"
    if result["verdict"] in ("pass", "fixed"):
        reviewed_by = list(dict.fromkeys((data.get("reviewed_by") or []) + [reviewer["model"]]))
        # A live pack that passes untouched stays live; changed content needs the owner again.
        status = "live" if data.get("status") == "live" and result["verdict"] == "pass" else "reviewed"
        packs.write_pack(path, text, status=status, reviewed_by=reviewed_by)
    return result["verdict"]


def _review_call(repo, syl, reviewer, template, cid, text, log) -> dict:
    raw, usage = llm.complete(reviewer, prompts.review_system(template), prompts.review_user(syl, cid, text))
    log(f"  review by {reviewer['name']}: {usage.get('input')} in / {usage.get('output')} out tokens")
    try:
        result = prompts.parse_review(raw)
    except (ValueError, json.JSONDecodeError) as e:
        raise llm.LLMError(f"could not read the review: {e}") from e
    record = {"concept": cid, "reviewer": reviewer["model"], "at": now(), **result}
    out = repo.review_path(cid)
    out.parent.mkdir(parents=True, exist_ok=True)
    history = json.loads(out.read_text()) if out.exists() else []
    out.write_text(json.dumps(history + [record], indent=2, ensure_ascii=False) + "\n")
    for issue in result["issues"]:
        log(f"    [{issue.get('severity')}/{issue.get('kind')}] {issue.get('card')}: {issue.get('detail')}")
    log(f"  verdict: {result['verdict']}: {result.get('summary', '')}")
    return result


def approve(repo: Repo, syl: Syllabus, cid: str, force: bool = False, log=print) -> bool:
    path = repo.pack_path(cid)
    text, data = packs.load(path)
    errors = packs.validate_pack(data, syl, cid)
    if errors:
        log(f"  not approved: fails automated checks ({errors[0]})")
        return False
    if data.get("status") == "live":
        log("  already live")
        return True
    if data.get("status") != "reviewed" and not force:
        log(f"  not approved: status is '{data.get('status')}'; run review first, or use --force")
        return False
    reviewed_by = list(dict.fromkeys((data.get("reviewed_by") or []) + ["owner"]))
    packs.write_pack(path, text, status="live", reviewed_by=reviewed_by)
    log("  live")
    return True


def revise(repo: Repo, syl: Syllabus, provider: dict, cid: str, notes: list[str],
           max_repairs: int = 3, log=print) -> bool:
    """Rewrite a pack to fix the automated checks plus plain-language notes (yours or a reviewer's)."""
    path = repo.pack_path(cid)
    text, data = packs.load(path)
    issues = [{"card": "pack", "severity": "error", "kind": "check", "detail": e, "fix": "make the check pass"}
              for e in packs.validate_pack(data, syl, cid)]
    issues += [{"card": "owner", "severity": "error", "kind": "owner", "detail": n, "fix": "as described"} for n in notes]
    if not issues:
        log("  nothing to revise: the pack passes the checks and no notes were given")
        return True
    log(f"  revising for {len(issues)} issue(s) with {provider['name']}")
    system = prompts.draft_system(repo.template_path.read_text(), choose_example(repo, syl, cid), provider["model"])
    new_text, problems = _generate(provider, system, prompts.fix_user(syl, cid, text, issues), syl, cid, max_repairs, log)
    if problems:
        log(f"  revision still fails the checks ({problems[0]}); pack left as it was")
        return False
    packs.write_pack(path, new_text, concept=cid, status="draft", drafted_by=data.get("drafted_by"),
                     reviewed_by=[], version=data.get("version", 1), retired=data.get("retired") or [])
    log(f"  revised {path.relative_to(repo.root)} (status: draft; needs review again)")
    return True
