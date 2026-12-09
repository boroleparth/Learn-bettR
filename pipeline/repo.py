"""Where things live in the repository."""
from __future__ import annotations

import os
from pathlib import Path


class Repo:
    def __init__(self, root: Path | str | None = None):
        self.root = Path(root or Path(__file__).resolve().parent.parent)
        self.syllabus_dir = self.root / "syllabus"
        self.content_dir = self.root / "content"
        self.reviews_dir = self.root / "reviews"
        self.build_dir = self.root / "build"
        self.template_path = self.root / "docs" / "CARD-TEMPLATE.md"
        self.providers_path = self.root / "pipeline" / "providers.yaml"

    def pack_path(self, concept_id: str) -> Path:
        domain = concept_id.split(".", 1)[0]
        return self.content_dir / domain / f"{concept_id}.yaml"

    def review_path(self, concept_id: str) -> Path:
        domain = concept_id.split(".", 1)[0]
        return self.reviews_dir / domain / f"{concept_id}.json"

    def failed_path(self, concept_id: str) -> Path:
        return self.reviews_dir / "failed" / f"{concept_id}.yaml"

    def load_dotenv(self) -> None:
        """Load KEY=VALUE lines from <root>/.env into the environment (never overrides)."""
        env = self.root / ".env"
        if not env.exists():
            return
        for line in env.read_text().splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))
