"""Rebuild the ink and coordinate-search modules. Set WASI_SDK_PATH to WASI SDK 35."""
from pathlib import Path as P
import os,sys,subprocess
sdk=P(os.environ['WASI_SDK_PATH'])
cc=sdk/'bin'/('clang.exe' if os.name=='nt' else 'clang')
root=P(__file__).resolve().parents[1]
targets={'search':('train.c','input audit letters init check quick_sweep center fine_sweep restore pair_sweep check_warm',524288)}
for k in ['inkwasm','inkwide']:
    targets[k]=('ink.c','ink_blob ink_input ink_output ink_setup ink_run',262144)
for label in sys.argv[1:] or targets:
    source,names,stack=targets[label]
    flags=['--target=wasm32-wasip1','--sysroot='+str(sdk/'share/wasi-sysroot'),'-O3','-mbulk-memory','-mexec-model=reactor','-Wl,-z,stack-size='+str(stack)]
    flags+=['-ffp-contract=off'] if label=='search' else ['-ffast-math']
    if label=='inkwide':flags+=['-DINK_WIDE']
    flags+=['-Wl,--export='+n for n in names.split()]
    for portable in [False,True]:
        dest=root/'assets/ink'/(label+('Base'if portable else '')+'.wasm')
        subprocess.run([cc,*flags,'-mno-simd128' if portable else '-msimd128','-s',root/'native'/source,'-o',dest],check=True)
        print(dest.name,dest.stat().st_size)
