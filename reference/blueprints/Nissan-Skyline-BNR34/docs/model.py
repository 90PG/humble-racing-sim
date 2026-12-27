"""Build the stock Skyline GT-R from this folder's four elevations."""
from pathlib import Path
import sys

folder = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(folder.parent))
from skyline_coupe import export

if __name__ == '__main__':
    export(folder,Path(sys.argv[sys.argv.index('--')+1]).resolve())
