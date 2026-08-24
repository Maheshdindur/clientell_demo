"""Pytest configuration and path resolution fixture for CASCADE test suite."""

import sys
from pathlib import Path

# Automatically ensure backend directory and project root are in sys.path
# so test suites pass regardless of execution directory.
test_dir = Path(__file__).resolve().parent
backend_dir = test_dir.parent
root_dir = backend_dir.parent

for path in [str(backend_dir), str(root_dir)]:
    if path not in sys.path:
        sys.path.insert(0, path)
