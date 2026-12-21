import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import coordinate as flow


class Workflow(unittest.TestCase):
    def test_ownership(self):
        for path, role in {
            "packages/game/src/apply.ts": "engine",
            "packages/game/test/a.ts": "qa",
            "apps/game/src/client/scene/camera.ts": "graphics",
            "apps/game/src/client/scenery.ts": "ui",
            "apps/game/e2e/hall.ts": "qa",
            "docs/adventure/ROADMAP.md": "review",
        }.items():
            self.assertEqual(flow.owner(path), role)
        with self.assertRaises(ValueError):
            flow.owner("packages/game/../../other")

    @patch("coordinate.subprocess.run")
    def test_stop_on_failure(self, run):
        run.return_value.returncode = 1
        self.assertEqual(flow.checks(), 1)
        self.assertEqual(run.call_count, 2)
        self.assertEqual(run.call_args.args[0][:2], ["git", "status"])

    @patch("coordinate.subprocess.run")
    def test_outputs_and_drift(self, run):
        run.return_value.returncode = 0
        source = flow.ROOT / ".claude/commands/checks.md"
        with tempfile.TemporaryDirectory() as temp, patch.object(flow, "ROOT", Path(temp)):
            spec = Path(temp) / ".claude/commands/checks.md"
            spec.parent.mkdir(parents=True)
            spec.write_bytes(source.read_bytes())
            with self.assertRaisesRegex(ValueError, "Missing"):
                flow.checks()
            dist = Path(temp) / "apps/game/dist"
            (dist / "client").mkdir(parents=True)
            (dist / "clicker").mkdir()
            (dist / "clicker/index.js").touch()
            self.assertEqual(flow.checks(), 0)
            spec.write_text("changed")
            with self.assertRaisesRegex(ValueError, "drift"):
                flow.checks()


if __name__ == "__main__":
    unittest.main()
