"""Usage: python build_commands.py PATH_TO_ZIG_0.13.0"""
import subprocess,sys
from pathlib import Path
zig=sys.argv[1]
root=Path(__file__).resolve().parents[2]
for suffix,opts in [('', ['-msimd128']),('-base',[])]:
    f=root/'assets/audio'/('commands'+suffix+'.wasm')
    subprocess.run([zig,'cc','-target','wasm32-freestanding','-nostdlib','-O3','-ffast-math','-ffp-contract=off','-Wl,--no-entry','-Wl,--export-memory','-Wl,--strip-all',*opts,root/'native/commands.c','-o',f],check=True)
    print(f,Path(f).stat().st_size)
