"""Install pinned upstream skills into this checkout using Codex's skill installer."""

import os
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
home = Path(os.environ.get("CODEX_HOME", Path.home() / ".codex"))
installer = home / "skills/.system/skill-installer/scripts/install-skill-from-github.py"
destination = root / ".agents/skills"

if not installer.is_file():
    sys.exit("Codex skill installer not found. Check CODEX_HOME.")


def install(repo, revision, names):
    paths = [f"skills/{name}" for name in names if not (destination / name / "SKILL.md").is_file()]
    if paths:
        subprocess.run(
            [sys.executable, str(installer), "--repo", repo, "--ref", revision,
             "--dest", str(destination), "--path", *paths],
            check=True,
        )


install("DietrichGebert/ponytail", "4b36f09c2754e7663f93afe1ee8b79b684e59356", ["ponytail"])
install("obra/superpowers", "522986dabe61efd8bee711a6ffe30df679cf6195", [
    "using-superpowers", "brainstorming", "writing-plans", "executing-plans",
    "test-driven-development", "systematic-debugging", "verification-before-completion",
    "requesting-code-review", "receiving-code-review", "using-git-worktrees",
    "finishing-a-development-branch", "dispatching-parallel-agents",
    "subagent-driven-development", "writing-skills", "diagnosing-superpowers",
])
