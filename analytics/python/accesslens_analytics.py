#!/usr/bin/env python3
"""Offline analytics and report generator for AccessLens v1 project JSON."""
from __future__ import annotations

import argparse
import csv
import html
import json
import statistics
import sys
from collections import Counter
from pathlib import Path
from typing import Any

DEFAULT_WEIGHTS = {
    "impact": 25, "peopleAffected": 20, "frequency": 15, "urgency": 20,
    "alternativesGap": 10, "effortEase": 5, "affordability": 5,
}


def validate_project(payload: Any) -> dict[str, Any]:
    if not isinstance(payload, dict) or payload.get("schemaVersion") != 1:
        raise ValueError("Expected an AccessLens v1 project object.")
    for key in ("organisations", "buildings", "floors", "observations", "tasks"):
        if not isinstance(payload.get(key), list):
            raise ValueError(f"Project field '{key}' must be an array.")
    return payload


def priority_score(observation: dict[str, Any], weights: dict[str, float] | None = None) -> float:
    """Mirror the frontend/Rust formula; return a planning signal, not compliance."""
    weights = weights or DEFAULT_WEIGHTS
    raw = [
        ("impact", observation.get("impact", 3)),
        ("peopleAffected", observation.get("peopleAffected", 3)),
        ("frequency", observation.get("frequency", 3)),
        ("urgency", observation.get("urgency", 3)),
        ("alternativesGap", 6 - observation.get("alternatives", 3)),
        ("effortEase", 6 - observation.get("effort", 3)),
        ("affordability", 6 - observation.get("costBand", 3)),
    ]
    for name, rating in raw:
        if not isinstance(rating, (int, float)) or not 1 <= rating <= 5:
            raise ValueError(f"Rating '{name}' must be numeric and between 1 and 5.")
    total = sum(max(0.0, float(weights.get(name, 0))) for name, _ in raw)
    if total <= 0:
        raise ValueError("At least one priority weight must be greater than zero.")
    score = sum(rating * max(0.0, float(weights.get(name, 0))) for name, rating in raw) / total * 20
    return round(score, 1)


def priority_label(score: float) -> str:
    if score >= 80:
        return "Critical"
    if score >= 65:
        return "High"
    if score >= 45:
        return "Moderate"
    return "Low"


def build_summary(project: dict[str, Any]) -> dict[str, Any]:
    observations = project["observations"]
    tasks = project["tasks"]
    scores = [priority_score(item, project.get("weights")) for item in observations]
    priority_counts = Counter(priority_label(score) for score in scores)
    category_counts = Counter(str(item.get("category", "Uncategorised")) for item in observations)
    status_counts = Counter(str(item.get("status", "unknown")) for item in observations)
    task_status_counts = Counter(str(item.get("status", "unknown")) for item in tasks)
    return {
        "organisation_count": len(project["organisations"]),
        "building_count": len(project["buildings"]),
        "floor_count": len(project["floors"]),
        "observation_count": len(observations),
        "open_observation_count": sum(item.get("status") != "resolved" for item in observations),
        "task_count": len(tasks),
        "completed_task_count": sum(item.get("status") == "completed" for item in tasks),
        "estimated_task_cost_total": sum(max(0, float(item.get("estimatedCost", 0))) for item in tasks),
        "priority_counts": dict(sorted(priority_counts.items())),
        "category_counts": dict(sorted(category_counts.items())),
        "observation_status_counts": dict(sorted(status_counts.items())),
        "task_status_counts": dict(sorted(task_status_counts.items())),
        "mean_priority_score": round(statistics.mean(scores), 1) if scores else None,
    }


def write_csv(project: dict[str, Any], path: Path) -> None:
    fields = ["id", "title", "category", "buildingId", "floorId", "location", "impact", "peopleAffected", "frequency", "urgency", "alternatives", "effort", "costBand", "estimatedCost", "priorityScore", "priorityLabel", "status", "observedOn"]
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        for item in project["observations"]:
            score = priority_score(item, project.get("weights"))
            writer.writerow({**item, "priorityScore": score, "priorityLabel": priority_label(score)})


def write_html(summary: dict[str, Any], path: Path) -> None:
    def rows(items: dict[str, Any]) -> str:
        return "".join(f"<tr><th>{html.escape(str(key))}</th><td>{html.escape(str(value))}</td></tr>" for key, value in items.items())
    content = f"""<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>AccessLens offline analytics</title>
<style>body{{font:16px/1.55 system-ui,sans-serif;max-width:900px;margin:40px auto;padding:0 20px;color:#1c2938}}table{{border-collapse:collapse;width:100%;margin:1rem 0}}th,td{{padding:.6rem;border-bottom:1px solid #ddd;text-align:left}}th{{font-weight:600}}.notice{{padding:12px;background:#fff4dc;border-left:4px solid #9a6410}}</style>
<h1>AccessLens · Offline analytics summary</h1><p>Generated locally from an AccessLens v1 project export.</p><h2>Workspace totals</h2><table>{rows({k: summary[k] for k in ('organisation_count','building_count','floor_count','observation_count','open_observation_count','task_count','completed_task_count','estimated_task_cost_total','mean_priority_score')})}</table>
<h2>Priority distribution</h2><table>{rows(summary['priority_counts'])}</table><h2>Category distribution</h2><table>{rows(summary['category_counts'])}</table><h2>Observation status</h2><table>{rows(summary['observation_status_counts'])}</table>
<p class=\"notice\">Priority scores are deterministic planning indicators derived from user-entered ratings. They do not demonstrate legal compliance, safety or conformance.</p></html>"""
    path.write_text(content, encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path, help="AccessLens v1 JSON project export")
    parser.add_argument("--csv", type=Path, help="write observation analytics CSV")
    parser.add_argument("--html", type=Path, help="write a standalone HTML summary")
    args = parser.parse_args(argv)
    try:
        project = validate_project(json.loads(args.project.read_text(encoding="utf-8")))
        summary = build_summary(project)
        print(json.dumps(summary, indent=2, ensure_ascii=False))
        if args.csv:
            write_csv(project, args.csv)
            print(f"CSV written: {args.csv}")
        if args.html:
            write_html(summary, args.html)
            print(f"HTML report written: {args.html}")
        return 0
    except (OSError, json.JSONDecodeError, ValueError) as error:
        print(f"accesslens-analytics: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
