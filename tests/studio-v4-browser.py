"""Compatibility entry point. The V4.1 UI supersedes the V4.0 setup modal."""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).with_name('studio-v41-browser.py')),run_name='__main__')
