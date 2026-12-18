"""Open exported DXF files with ezdxf, an independent CAD library, and report anything a CAD program would
complain about. Usage: python3 tools/check-dxf.py file.dxf [...]. Exits 1 on any problem.
Not part of `npm test` (needs Python and ezdxf); run it on the DXF files the browser suites save."""
import sys, math
import ezdxf
from ezdxf import recover

bad = 0
for path in sys.argv[1:]:
    doc, auditor = recover.readfile(path)
    msp = doc.modelspace()
    kinds = {}
    nums = []
    for e in msp:
        kinds[e.dxftype()] = kinds.get(e.dxftype(), 0) + 1
        for attr in ('start', 'end', 'center', 'insert'):
            if e.dxf.hasattr(attr):
                nums.extend(e.dxf.get(attr))
        if e.dxftype() in ('LWPOLYLINE',):
            nums.extend(v for p in e.get_points('xy') for v in p)
        if e.dxftype() == 'POLYLINE':
            nums.extend(v for p in e.points() for v in p)
    nonfinite = sum(1 for v in nums if not math.isfinite(v))
    units = doc.header.get('$INSUNITS', 0)
    problems = []
    if auditor.has_errors: problems.append(f'{len(auditor.errors)} audit errors')
    if auditor.has_fixes: problems.append(f'{len(auditor.fixes)} items ezdxf had to repair')
    if nonfinite: problems.append(f'{nonfinite} non-finite coordinates')
    if not len(msp): problems.append('empty model space')
    print(f'{path}: DXF {doc.dxfversion}, $INSUNITS={units}, {len(msp)} entities {dict(sorted(kinds.items()))}' + (f'  PROBLEMS: {"; ".join(problems)}' if problems else '  OK'))
    if problems:
        bad += 1
        for err in auditor.errors[:10]: print('   ', err.message)
        for fix in auditor.fixes[:10]: print('   fixed:', fix.message)
sys.exit(1 if bad else 0)
