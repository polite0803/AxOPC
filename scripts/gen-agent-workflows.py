#!/usr/bin/env python3
"""
Generate rt-workflow template JSONs from agency-agents workflow process sections.

Reads original agency-agents source files, extracts the 🔄 Workflow Process
section, and generates WorkflowTemplateData JSON files that can be imported
into AxAgent via the Tauri import command.

Usage:
    python scripts/gen-agent-workflows.py [--staging DIR] [--departments DEPT,...]
"""

import argparse
import json
import re
import uuid
from pathlib import Path
from datetime import datetime


# ── Icon mapping by department ───────────────────────────────────────────

DEPT_ICONS = {
    "finance": "DollarOutlined",
    "sales": "TeamOutlined",
    "marketing": "BulbOutlined",
    "project-management": "ProjectOutlined",
    "engineering": "ToolOutlined",
    "design": "BgColorsOutlined",
    "support": "CustomerServiceOutlined",
    "security": "SafetyOutlined",
    "academic": "ReadOutlined",
    "game-development": "PlaySquareOutlined",
    "gis": "EnvironmentOutlined",
    "paid-media": "WalletOutlined",
    "product": "ShoppingCartOutlined",
    "specialized": "ApartmentOutlined",
    "testing": "CheckCircleOutlined",
}

DEPT_TAGS = {
    "finance": ["finance", "accounting", "opc"],
    "sales": ["sales", "crm", "opc"],
    "marketing": ["marketing", "content", "opc"],
    "project-management": ["project", "management", "opc"],
    "engineering": ["engineering", "development"],
    "specialized": ["business", "operations", "opc"],
}

DEFAULT_TOOLS = [
    {"name": "agent", "type": "agent_tool"},
]

# Time-block ordering
TIME_ORDER = {
    "daily": 1,
    "daily operations": 1,
    "daily tasks": 1,
    "weekly": 2,
    "weekly tasks": 2,
    "monthly": 3,
    "monthly close": 3,
    "monthly tasks": 3,
    "quarterly": 4,
    "quarterly tasks": 4,
    "annual": 5,
    "annual tasks": 5,
    "year-end": 5,
}

TIME_BLOCK_COLORS = {
    1: "#378ADD",  # blue
    2: "#639922",  # green
    3: "#D85A30",  # coral
    4: "#7F77DD",  # purple
    5: "#D4537E",  # pink
}


def parse_workflow_section(content: str):
    """Extract structured time blocks from 🔄 Workflow Process section.

    Returns list of (block_name, tasks: list[str]) ordered by time.
    """
    lines = content.split("\n")
    in_wf = False
    blocks = []
    current_block = None
    current_tasks = []

    for line in lines:
        stripped = line.strip()

        # Detect start of workflow section
        if "🔄" in line or "Your Workflow Process" in line:
            in_wf = True
            continue

        if not in_wf:
            continue

        # Detect end of workflow section (next ## section without 🔄)
        if line.startswith("## ") and "🔄" not in line and "Your Workflow" not in line and "Memory" not in line:
            if current_block:
                blocks.append((current_block, current_tasks))
            break

        # Detect time block headers (### Daily, ### Weekly, etc.)
        if line.startswith("### "):
            if current_block:
                blocks.append((current_block, current_tasks))
            current_block = stripped.lstrip("#").strip()
            current_tasks = []
            continue

        # Collect task items
        if stripped.startswith("- ") or stripped.startswith("* "):
            task = stripped.lstrip("- *").strip()
            if task:
                current_tasks.append(task)

    # Flush last block
    if current_block and current_tasks:
        blocks.append((current_block, current_tasks))

    # Sort blocks by time order
    def sort_key(item):
        name = item[0].lower().strip()
        return TIME_ORDER.get(name, 99)

    blocks.sort(key=sort_key)
    return blocks


def generate_workflow_template(
    dept: str,
    agent_file: Path,
    blocks: list,
) -> dict:
    """Generate a WorkflowTemplateData JSON dict."""
    agent_name = agent_file.stem
    # Get a readable name from frontmatter
    content = agent_file.read_text(encoding="utf-8")
    fm_name = agent_name
    if content.startswith("---"):
        end = content.find("---", 3)
        if end != -1:
            for line in content[3:end].split("\n"):
                if line.startswith("name:"):
                    fm_name = line.split(":", 1)[1].strip()
                    break

    # Human-readable title
    display_name = fm_name.replace("-", " ").replace("_", " ").title()
    template_id = f"opc-{dept}-{agent_name}"
    icon = DEPT_ICONS.get(dept, "FileTextOutlined")
    tags = DEPT_TAGS.get(dept, [dept, "opc"])
    now_ms = int(datetime.now().timestamp() * 1000)

    # Build nodes
    nodes = []
    edges = []

    # Trigger node
    trigger_id = "trigger"
    trigger_pos = {"x": 250.0, "y": 0.0}
    nodes.append({
        "type": "trigger",
        "id": trigger_id,
        "title": "Manual Trigger",
        "description": "Start the workflow manually",
        "position": trigger_pos,
        "retry": {"max_retries": 0, "base_delay_ms": 1000, "max_delay_ms": 30000},
        "timeout": None,
        "enabled": True,
        "config": {"type": "manual", "config": {}},
    })

    prev_id = trigger_id
    block_count = len(blocks)

    for i, (block_name, tasks) in enumerate(blocks):
        node_id = f"step_{i}"
        y_pos = (i + 1) * 140
        block_color = TIME_BLOCK_COLORS.get(TIME_ORDER.get(block_name.lower().strip(), 0), "#888780")

        # Build task list as part of system prompt
        task_text = "\n".join(f"- {t}" for t in tasks)
        prompt = (
            f"You are a {dept} workflow agent executing the '{block_name}' phase.\n\n"
            f"## Tasks\n{task_text}\n\n"
            f"Complete all tasks in this phase thoroughly before reporting results."
        )

        nodes.append({
            "type": "agent",
            "id": node_id,
            "title": block_name,
            "description": f"{block_name} phase ({len(tasks)} tasks)",
            "position": {"x": 250.0, "y": y_pos},
            "retry": {"max_retries": 2, "base_delay_ms": 2000, "max_delay_ms": 30000},
            "timeout": 600,
            "enabled": True,
            "config": {
                "system_prompt": prompt,
                "context_sources": [prev_id] if prev_id != trigger_id else [],
                "input_mapping": {},
                "output_var": f"{node_id}_result",
                "model": "pro",
                "temperature": 0.3,
                "tools": DEFAULT_TOOLS,
                "exposed_tools": [],
                "output_mode": "json",
                "max_tool_rounds": 10,
                "rag_source_ids": [],
            },
        })

        edges.append({
            "id": f"edge_{i}",
            "source": prev_id,
            "target": node_id,
            "edge_type": "direct",
            "source_handle": None,
            "target_handle": None,
            "label": None,
        })

        prev_id = node_id

    # End node
    end_y = (block_count + 1) * 140
    nodes.append({
        "type": "end",
        "id": "end",
        "title": "End",
        "description": "Workflow complete",
        "position": {"x": 250.0, "y": end_y},
        "retry": {"max_retries": 0, "base_delay_ms": 1000, "max_delay_ms": 30000},
        "timeout": None,
        "enabled": True,
        "config": {"output_var": None},
    })
    edges.append({
        "id": f"edge_end",
        "source": prev_id,
        "target": "end",
        "edge_type": "direct",
        "source_handle": None,
        "target_handle": None,
        "label": None,
    })

    # Build complete template
    template = {
        "id": template_id,
        "name": display_name,
        "description": f"OPC workflow: {display_name} — {len(blocks)} phases, {block_count} agent steps",
        "icon": icon,
        "tags": tags,
        "version": 1,
        "is_preset": False,
        "is_editable": True,
        "is_public": False,
        "trigger_config": {
            "type": "manual",
            "config": {},
        },
        "nodes": nodes,
        "edges": edges,
        "input_schema": {
            "type": "object",
            "properties": {
                "task": {"type": "string", "description": "The specific task or context for this workflow run"},
                "context": {"type": "object", "description": "Additional context"},
            },
            "required": ["task"],
        },
        "output_schema": {
            "type": "object",
            "properties": {
                "result": {"type": "object", "description": "Workflow execution result"},
                "success": {"type": "boolean", "description": "Whether the workflow completed successfully"},
                "summary": {"type": "string", "description": "Summary of execution"},
                "outputs": {"type": "object", "description": "Named outputs from each step"},
            },
            "required": ["success"],
        },
        "variables": [],
        "error_config": {
            "retry_policy": {"max_retries": 2, "base_delay_ms": 2000, "max_delay_ms": 30000},
            "on_failure": "abort",
        },
        "tool_defs": [],
        "created_at": now_ms,
        "updated_at": now_ms,
    }

    return template


def main():
    parser = argparse.ArgumentParser(
        description="Generate workflow templates from agency-agents workflow process sections"
    )
    parser.add_argument(
        "--staging",
        default=".axagent/workflow-templates",
        help="Output directory for workflow template JSONs",
    )
    parser.add_argument(
        "--departments",
        default=None,
        help="Comma-separated list of departments (default: all with OPC relevance)",
    )
    parser.add_argument(
        "--src",
        default="agency-agents-src",
        help="Path to agency-agents source directory",
    )

    args = parser.parse_args()

    script_dir = Path(__file__).resolve().parent.parent
    src_dir = script_dir / args.src

    if not src_dir.exists():
        print(f"ERROR: Source directory {src_dir} not found.")
        return

    if args.departments:
        departments = [d.strip() for d in args.departments.split(",")]
    else:
        # Default: OPC-relevant departments
        departments = [
            "finance", "sales", "marketing", "project-management",
            "engineering", "specialized",
        ]

    dst_dir = script_dir / args.staging
    dst_dir.mkdir(parents=True, exist_ok=True)

    total = 0
    for dept in departments:
        dept_dir = src_dir / dept
        if not dept_dir.exists():
            print(f"  [SKIP] Department '{dept}' not found")
            continue

        md_files = sorted(dept_dir.glob("*.md"))
        dept_count = 0
        for md_file in md_files:
            content = md_file.read_text(encoding="utf-8")
            blocks = parse_workflow_section(content)
            if not blocks:
                continue

            template = generate_workflow_template(dept, md_file, blocks)

            # Write JSON
            output_name = f"wf-{dept}-{md_file.stem}.json"
            output_path = dst_dir / output_name
            output_path.write_text(json.dumps(template, indent=2, ensure_ascii=False), encoding="utf-8")

            phases = [b[0] for b in blocks]
            print(f"  [OK] {output_name} — {len(blocks)} phases: {' → '.join(phases)}")
            dept_count += 1
            total += 1

        print(f"  Department '{dept}': {dept_count} workflow(s)")
        print()

    print(f"Total: {total} workflow template(s) written to {dst_dir}")
    print()
    print("To import a template, run in AxAgent:")
    print("  import_workflow_template --file <path>")


if __name__ == "__main__":
    main()
