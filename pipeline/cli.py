"""Command line: python -m pipeline <command> ...   (run from the repository root)"""
from __future__ import annotations

import argparse
import sys
from collections import Counter

from pipeline import build as build_mod
from pipeline import llm, packs, prompts, workflow
from pipeline.repo import Repo
from pipeline.syllabus import TIERS, Syllabus


def select(syl: Syllabus, repo: Repo, args, want_status=None) -> list[str]:
    """Resolve selectors (concept ids or branch prefixes) and --next into concept ids, in curriculum order."""
    order = syl.curriculum_order()
    if args.selectors:
        chosen = []
        for sel in args.selectors:
            found = syl.concepts_under(sel)
            if not found:
                raise SystemExit(f"'{sel}' matches no domain, topic or concept")
            chosen += found
        chosen = [c for c in order if c in set(chosen)]
    else:
        chosen = order
    if getattr(args, "tier", None):
        chosen = [c for c in chosen if syl.nodes[c]["tier"] in args.tier]
    if getattr(args, "stage", None):
        chosen = [c for c in chosen if syl.nodes[c]["stage"] in args.stage]
    if want_status is not None:
        chosen = [c for c in chosen if workflow.pack_status(repo, c) in want_status]
    if getattr(args, "next", None):
        chosen = chosen[: args.next]
    elif not args.selectors:
        raise SystemExit("name concepts or branches (e.g. os.sync), or use --next N")
    return chosen


def cmd_validate(repo, syl, args) -> int:
    bad = 0
    for e in syl.errors:
        print(f"syllabus: {e}")
        bad += 1
    for path in sorted(repo.content_dir.glob("*/*.yaml")):
        rel = path.relative_to(repo.root)
        try:
            _, data = packs.load(path)
        except ValueError as e:
            print(f"{rel}: {e}")
            bad += 1
            continue
        expected = path.stem
        if path.parent.name != expected.split(".")[0]:
            print(f"{rel}: must live in content/{expected.split('.')[0]}/")
            bad += 1
        errors = packs.validate_pack(data, syl, expected)
        s = packs.summary(data)
        if errors:
            bad += 1
            print(f"{rel}: {len(errors)} problem(s)")
            for e in errors:
                print(f"    - {e}")
        elif args.verbose:
            print(f"{rel}: ok ({s['learn']} learn + {s['recall']} recall; {s['learn_words']}/{s['recall_words']} words)")
    print("all checks passed" if not bad else f"{bad} file(s) or rule(s) need attention")
    return 1 if bad else 0


def cmd_status(repo, syl, args) -> int:
    rows = []
    totals = Counter()
    for d in syl.domains:
        cs = [c for c in syl.concepts if syl.nodes[c]["domain"] == d]
        counts = Counter(workflow.pack_status(repo, c) for c in cs)
        totals.update(counts)
        totals["concepts"] += len(cs)
        rows.append((d, len(cs), counts["draft"], counts["reviewed"], counts["live"]))
    print(f"{'domain':<11}{'concepts':>9}{'draft':>7}{'reviewed':>10}{'live':>6}")
    for r in rows:
        print(f"{r[0]:<11}{r[1]:>9}{r[2]:>7}{r[3]:>10}{r[4]:>6}")
    print(f"{'total':<11}{totals['concepts']:>9}{totals['draft']:>7}{totals['reviewed']:>10}{totals['live']:>6}")
    nxt = [c for c in syl.curriculum_order() if workflow.pack_status(repo, c) is None][: args.next]
    if nxt:
        print(f"\nnext to draft (curriculum order):")
        for c in nxt:
            n = syl.nodes[c]
            print(f"  {c:<48} stage {n['stage']}  {n['tier']:<9} {n['title']}")
    failed = sorted(p.stem for p in (repo.reviews_dir / "failed").glob("*.yaml")) if (repo.reviews_dir / "failed").exists() else []
    if failed:
        print(f"\nfailed drafts kept in reviews/failed/: {', '.join(failed)}")
    return 0


def cmd_draft(repo, syl, args) -> int:
    cfg = llm.load_providers(repo.providers_path)
    provider = llm.get_provider(cfg, args.provider, "drafter")
    want = None if args.force else {None}
    targets = select(syl, repo, args, want)
    if not targets:
        print("nothing to draft (existing packs are skipped; use --force to redraft)")
        return 0
    print(f"drafting {len(targets)} concept(s) with {provider['name']} ({provider['model']})")
    ok = 0
    for cid in targets:
        print(f"{cid}: {syl.nodes[cid]['title']}")
        try:
            ok += workflow.draft(repo, syl, provider, cid, args.max_repairs)
        except llm.LLMError as e:
            print(f"  error: {e}")
            if args.stop_on_error:
                break
    print(f"done: {ok}/{len(targets)} drafted")
    return 0 if ok == len(targets) else 1


def cmd_review(repo, syl, args) -> int:
    cfg = llm.load_providers(repo.providers_path)
    reviewer = llm.get_provider(cfg, args.provider, "reviewer")
    fixer = llm.get_provider(cfg, args.fixer, "drafter") if args.fix else None
    targets = select(syl, repo, args, None if args.selectors else {"draft"})
    targets = [c for c in targets if workflow.pack_status(repo, c) not in (None, "broken")]
    if not targets:
        print("nothing to review")
        return 0
    print(f"reviewing {len(targets)} pack(s) with {reviewer['name']} ({reviewer['model']})")
    verdicts = Counter()
    for cid in targets:
        print(f"{cid}:")
        try:
            verdicts[workflow.review(repo, syl, reviewer, cid, fixer, args.max_repairs,
                                     allow_self_review=args.allow_self_review)] += 1
        except llm.LLMError as e:
            print(f"  error: {e}")
            verdicts["error"] += 1
    print("done: " + ", ".join(f"{k} {v}" for k, v in verdicts.items()))
    return 0


def cmd_revise(repo, syl, args) -> int:
    cfg = llm.load_providers(repo.providers_path)
    provider = llm.get_provider(cfg, args.provider, "drafter")
    notes = list(args.note or [])
    if args.notes_file:
        notes += [l.strip("-• ").strip() for l in open(args.notes_file) if l.strip() and not l.startswith("#")]
    if workflow.pack_status(repo, args.concept) in (None, "broken"):
        raise SystemExit(f"{args.concept} has no readable pack")
    print(f"{args.concept}:")
    return 0 if workflow.revise(repo, syl, provider, args.concept, notes, args.max_repairs) else 1


def cmd_approve(repo, syl, args) -> int:
    targets = select(syl, repo, args, None)
    targets = [c for c in targets if workflow.pack_status(repo, c) not in (None, "broken")]
    ok = 0
    for cid in targets:
        print(f"{cid}:")
        ok += workflow.approve(repo, syl, cid, args.force)
    print(f"done: {ok}/{len(targets)} live")
    return 0 if ok == len(targets) else 1


def cmd_build(repo, syl, args) -> int:
    if syl.errors:
        print("syllabus has errors; run `python -m pipeline validate`")
        return 1
    statuses = ("draft", "reviewed", "live") if args.include_drafts else ("live",)
    stats = build_mod.build(repo, syl, statuses)
    print(f"wrote build/syllabus.json ({stats['concepts']} concepts) and build/cards/ "
          f"({stats['packs']} packs, {stats['cards']} cards; statuses: {', '.join(statuses)})")
    return 0


def render_tree(syl: Syllabus) -> str:
    """The whole syllabus as a readable Markdown outline."""
    tier_mark = {"core": "**core**", "important": "important", "good": "good"}
    total = len(syl.concepts)
    brief = sum(1 for c in syl.concepts if syl.nodes[c]["depth"] == "brief")
    out = [
        "# Learn-bettR syllabus",
        "",
        "> Generated by `python -m pipeline tree` from `syllabus/*.yaml`; do not edit by hand.",
        "",
        f"{total} concepts in {len(syl.domains)} domains · {brief} brief (first-year refreshers), "
        f"{total - brief} full lessons. Within each topic, concepts are in learning order.",
        "",
        "Stages: **1** Foundations · **2** Core CS · **3** Applied engineering · **4** Systems & beyond",
        "",
    ]
    for d in syl.domains:
        dn = syl.nodes[d]
        concepts = [c for c in syl.concepts if syl.nodes[c]["domain"] == d]
        where = "main feed" if dn["feed"] == "main" else "own tab"
        out += [f"## {dn['title']} ({len(concepts)}, {where})", "", f"_{dn['summary']}_", ""]

        def walk(node_id, depth):
            for child in syl.children.get(node_id, []):
                n = syl.nodes[child]
                if n["kind"] == "concept":
                    tags = [tier_mark[n["tier"]]] + (["brief"] if n["depth"] == "brief" else [])
                    out.append("  " * depth + f"- {n['title']} · {' · '.join(tags)}")
                else:
                    count = len(syl.concepts_under(child))
                    stage = f" · stage {n['stage']}" if n["kind"] == "topic" else ""
                    out.append("  " * depth + f"- **{n['title']}** ({count}{stage})")
                    walk(child, depth + 1)

        walk(d, 0)
        out.append("")
    return "\n".join(out)


def cmd_tree(repo, syl, args) -> int:
    text = render_tree(syl)
    if args.stdout:
        print(text)
        return 0
    path = repo.syllabus_dir / "TREE.md"
    path.write_text(text)
    print(f"wrote {path.relative_to(repo.root)} ({len(syl.concepts)} concepts)")
    return 0


def cmd_prompt(repo, syl, args) -> int:
    cid = args.concept
    if cid not in syl.nodes or syl.nodes[cid]["kind"] != "concept":
        raise SystemExit(f"'{cid}' is not a concept")
    system = prompts.draft_system(repo.template_path.read_text(), workflow.choose_example(repo, syl, cid), args.model)
    print(system)
    print("\n" + "=" * 72 + "\n")
    print(prompts.draft_user(syl, cid))
    return 0


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="python -m pipeline", description="Learn-bettR content pipeline")
    sub = ap.add_subparsers(dest="cmd", required=True)

    def selectors(p, next_help="take only the first N matches in curriculum order"):
        p.add_argument("selectors", nargs="*", help="concept ids or branch prefixes, e.g. os.sync or dbms")
        p.add_argument("--next", type=int, metavar="N", help=next_help)
        p.add_argument("--tier", nargs="+", choices=TIERS)
        p.add_argument("--stage", nargs="+", type=int, choices=[1, 2, 3, 4])

    p = sub.add_parser("validate", help="check the syllabus and every pack")
    p.add_argument("-v", "--verbose", action="store_true")
    p = sub.add_parser("status", help="progress per domain and what to draft next")
    p.add_argument("--next", type=int, default=10)
    p = sub.add_parser("draft", help="AI-draft packs (skips concepts that already have one)")
    selectors(p)
    p.add_argument("--provider", help="provider name from providers.yaml (default: defaults.drafter)")
    p.add_argument("--max-repairs", type=int, default=3)
    p.add_argument("--force", action="store_true", help="redraft concepts that already have a pack")
    p.add_argument("--stop-on-error", action="store_true")
    p = sub.add_parser("review", help="AI cross-check packs (default: all drafts)")
    selectors(p)
    p.add_argument("--provider", help="reviewer (default: defaults.reviewer)")
    p.add_argument("--fix", action="store_true", help="let the drafter fix errors, then review again")
    p.add_argument("--fixer", help="provider that applies fixes (default: defaults.drafter)")
    p.add_argument("--max-repairs", type=int, default=3)
    p.add_argument("--allow-self-review", action="store_true",
                   help="let a pack pass review by the same model that drafted it")
    p = sub.add_parser("revise", help="rewrite one pack to fix failed checks and your notes")
    p.add_argument("concept")
    p.add_argument("--note", action="append", help="a problem to fix, in plain words (repeatable)")
    p.add_argument("--notes-file", help="a text file with one problem per line")
    p.add_argument("--provider", help="who rewrites it (default: defaults.drafter)")
    p.add_argument("--max-repairs", type=int, default=3)
    p = sub.add_parser("approve", help="mark packs live after you've read them")
    selectors(p)
    p.add_argument("--force", action="store_true", help=argparse.SUPPRESS)
    p = sub.add_parser("build", help="write build/syllabus.json and build/cards/ for the app")
    p.add_argument("--include-drafts", action="store_true", help="also include draft and reviewed packs (preview)")
    p = sub.add_parser("tree", help="write syllabus/TREE.md, a readable outline of the whole syllabus")
    p.add_argument("--stdout", action="store_true", help="print it instead of writing the file")
    p = sub.add_parser("prompt", help="print the drafting prompt for one concept (to paste into any chat)")
    p.add_argument("concept")
    p.add_argument("--model", default="<your model name>")

    args = ap.parse_args(argv)
    repo = Repo()
    repo.load_dotenv()
    if args.cmd in ("draft", "review"):
        workflow.ATTEMPTS_DIR = repo.reviews_dir / "attempts"
    syl = Syllabus(repo.syllabus_dir)
    if syl.errors and args.cmd not in ("validate",):
        print(f"warning: the syllabus has {len(syl.errors)} problem(s); run `python -m pipeline validate`", file=sys.stderr)
    handler = {"validate": cmd_validate, "status": cmd_status, "draft": cmd_draft, "review": cmd_review,
               "revise": cmd_revise, "approve": cmd_approve, "build": cmd_build, "tree": cmd_tree, "prompt": cmd_prompt}[args.cmd]
    try:
        return handler(repo, syl, args)
    except llm.LLMError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
