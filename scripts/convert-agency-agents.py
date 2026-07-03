#!/usr/bin/env python3
"""
Convert agency-agents markdown files to AxAgent AgentDefinition format.

Reads from agency-agents-src/ and outputs to ~/.axagent/agents/
or a specified staging directory.

Usage:
    python scripts/convert-agency-agents.py [--staging DIR] [--departments DEPT,...]
"""

import argparse
import os
import re
import shutil
import sys
from pathlib import Path


# ── Domain-to-tools mapping ──────────────────────────────────────────────
# Tool names verified against AxAgent's builtin tools:
#   FileRead, FileWrite, FileEdit, Grep, Glob, Bash,
#   WebSearch, WebFetch, DatabaseQuery, ExportXlsx,
#   TodoWrite, CtxInspect, ListPeers

DOMAIN_TOOLS = {
    "finance": {
        "description": "财务/会计 Agent",
        "tools": ["DatabaseQuery", "FileRead", "FileWrite", "ExportXlsx", "Bash", "WebSearch", "WebFetch"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "sales": {
        "description": "销售 Agent",
        "tools": ["DatabaseQuery", "FileRead", "FileWrite", "WebSearch", "WebFetch", "Bash"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "marketing": {
        "description": "营销 Agent",
        "tools": ["WebSearch", "WebFetch", "FileRead", "FileWrite"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "paid-media": {
        "description": "付费媒体 Agent",
        "tools": ["WebSearch", "WebFetch", "FileRead", "FileWrite", "ExportXlsx", "Bash"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "product": {
        "description": "产品 Agent",
        "tools": ["WebSearch", "WebFetch", "FileRead", "FileWrite", "DatabaseQuery"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "project-management": {
        "description": "项目管理 Agent",
        "tools": ["DatabaseQuery", "FileRead", "FileWrite", "Bash", "WebSearch"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "engineering": {
        "description": "工程 Agent",
        "tools": ["FileRead", "FileWrite", "Grep", "Glob", "Bash", "DatabaseQuery", "WebSearch"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "design": {
        "description": "设计 Agent",
        "tools": ["FileRead", "FileWrite", "WebSearch", "WebFetch"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "support": {
        "description": "客服支持 Agent",
        "tools": ["DatabaseQuery", "WebSearch", "WebFetch", "FileRead"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "security": {
        "description": "安全 Agent",
        "tools": ["FileRead", "FileWrite", "Grep", "Glob", "Bash", "WebSearch"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "academic": {
        "description": "学术研究 Agent",
        "tools": ["WebSearch", "WebFetch", "FileRead", "FileWrite"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "game-development": {
        "description": "游戏开发 Agent",
        "tools": ["FileRead", "FileWrite", "Grep", "Glob", "Bash", "DatabaseQuery"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "gis": {
        "description": "GIS Agent",
        "tools": ["FileRead", "FileWrite", "Bash", "WebSearch"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "specialized": {
        "description": "专业领域 Agent",
        "tools": ["FileRead", "FileWrite", "WebSearch", "WebFetch", "DatabaseQuery"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
    "testing": {
        "description": "测试 Agent",
        "tools": ["FileRead", "FileWrite", "Grep", "Glob", "Bash", "DatabaseQuery"],
        "model": "pro",
        "background": False,
        "memory_scope": "project",
    },
}

DEFAULT_TOOLS = ["FileRead", "FileWrite", "WebSearch", "WebFetch", "Bash"]

# Color mapping from agency-agents color names to AxAgent AgentDefinition colors
COLOR_MAP = {
    "green": "green",
    "blue": "blue",
    "red": "red",
    "orange": "amber",
    "yellow": "amber",
    "purple": "purple",
    "pink": "pink",
    "teal": "teal",
    "gray": "gray",
    "grey": "gray",
    "white": "gray",
    "black": "gray",
    "cyan": "teal",
    "indigo": "purple",
    "violet": "purple",
}


def slugify(name: str) -> str:
    """Convert a name like 'Bookkeeper & Controller' to 'bookkeeper-controller'."""
    s = name.lower().strip()
    s = re.sub(r"[&/]", "-", s)
    s = re.sub(r"[^a-z0-9-]", "-", s)
    s = re.sub(r"-+", "-", s)
    s = s.strip("-")
    return s


def parse_frontmatter(content: str):
    """Extract YAML frontmatter fields and body from a markdown file."""
    content = content.strip()
    if not content.startswith("---"):
        return {}, content

    rest = content[3:]  # skip first ---
    end_idx = rest.find("\n---")
    if end_idx == -1:
        return {}, content

    frontmatter_text = rest[:end_idx]
    body = rest[end_idx + 4:].strip()

    fields = {}
    for line in frontmatter_text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if ":" in line:
            key, _, value = line.partition(":")
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            fields[key] = value

    return fields, body


def build_axagent_definition(
    depth: str,
    filename: str,
    fields: dict,
    body: str,
) -> tuple:
    """Build an AxAgent AgentDefinition markdown string.

    Returns (content_str, agent_type_str).
    """
    name = fields.get("name", Path(filename).stem)
    description = fields.get("description", "")
    color = fields.get("color", "")

    agent_type = slugify(name)
    # Avoid duplicate department prefix (e.g. "sales-sales-coach")
    depth_prefix = f"{depth}-"
    if agent_type.startswith(depth_prefix):
        agent_type = agent_type[len(depth_prefix):]
    agent_type = f"{depth}-{agent_type}"
    domain_config = DOMAIN_TOOLS.get(depth, {})
    tools = domain_config.get("tools", DEFAULT_TOOLS)
    model = domain_config.get("model", "pro")
    memory_scope = domain_config.get("memory_scope", "project")
    background = domain_config.get("background", False)

    # Truncate description if too long (frontmatter parser reads single line)
    if len(description) > 200:
        description = description[:197] + "..."

    # Map color
    ax_color = COLOR_MAP.get(color.lower(), "") if color else ""

    # Build frontmatter
    lines = ["---"]
    lines.append(f"name: {agent_type}")
    lines.append(f"description: {description}")
    if ax_color:
        lines.append(f"color: {ax_color}")
    tools_str = "[" + ", ".join(tools) + "]"
    lines.append(f"tools: {tools_str}")
    lines.append(f"model: {model}")
    lines.append(f"background: {'true' if background else 'false'}")
    lines.append(f"memoryScope: {memory_scope}")
    lines.append("---")
    lines.append("")
    lines.append(body)

    return "\n".join(lines), agent_type


def convert_department(
    src_dir: Path,
    dst_dir: Path,
    depth: str,
    dry_run: bool = False,
) -> list[Path]:
    """Convert all agent files in a department directory."""
    output_files = []
    dept_dir = src_dir / depth

    if not dept_dir.exists() or not dept_dir.is_dir():
        print(f"  [SKIP] Department '{depth}' not found at {dept_dir}")
        return output_files

    md_files = sorted(dept_dir.glob("*.md"))
    print(f"  Department '{depth}': {len(md_files)} agent(s)")

    for md_file in md_files:
        content = md_file.read_text(encoding="utf-8")
        fields, body = parse_frontmatter(content)

        # Skip files without frontmatter
        if not fields:
            print(f"    [SKIP] {md_file.name} — no frontmatter found")
            continue

        axagent_md, agent_type = build_axagent_definition(
            depth=depth,
            filename=md_file.name,
            fields=fields,
            body=body,
        )

        output_name = f"{agent_type}.md"
        output_path = dst_dir / output_name

        if dry_run:
            print(f"    [DRY-RUN] → {output_name}")
        else:
            output_path.write_text(axagent_md, encoding="utf-8")
            print(f"    [OK] {md_file.name} → {output_name}")

        output_files.append(output_path)

    return output_files


def main():
    parser = argparse.ArgumentParser(
        description="Convert agency-agents to AxAgent AgentDefinition format"
    )
    parser.add_argument(
        "--staging",
        default=None,
        help="Output directory (default: ~/.axagent/agents/)",
    )
    parser.add_argument(
        "--departments",
        default=None,
        help="Comma-separated list of departments to convert (default: all)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Print what would be done without writing files",
    )
    parser.add_argument(
        "--src",
        default="agency-agents-src",
        help="Path to agency-agents source directory (default: agency-agents-src)",
    )

    args = parser.parse_args()

    # Resolve paths
    script_dir = Path(__file__).resolve().parent.parent  # project root
    src_dir = script_dir / args.src

    if args.staging:
        dst_dir = Path(args.staging).resolve()
    else:
        dst_dir = Path.home() / ".axagent" / "agents"

    if args.departments:
        departments = [d.strip() for d in args.departments.split(",")]
    else:
        departments = list(DOMAIN_TOOLS.keys())

    print(f"AxAgent AgentDefinition Converter")
    print(f"  Source:      {src_dir}")
    print(f"  Destination: {dst_dir}")
    print(f"  Departments: {', '.join(departments)}")
    print(f"  Dry run:     {args.dry_run}")
    print()

    if not src_dir.exists():
        print(f"ERROR: Source directory {src_dir} not found.")
        print("Clone the agency-agents repo first:")
        print(f"  git clone https://github.com/msitarzewski/agency-agents.git {src_dir}")
        sys.exit(1)

    # Create output directory
    if not args.dry_run:
        dst_dir.mkdir(parents=True, exist_ok=True)

    total = 0
    for depth in departments:
        files = convert_department(src_dir, dst_dir, depth, dry_run=args.dry_run)
        total += len(files)

    print()
    if args.dry_run:
        print(f"Dry-run complete. Would convert {total} agent(s).")
    else:
        print(f"Conversion complete. {total} agent(s) written to {dst_dir}")


if __name__ == "__main__":
    main()
