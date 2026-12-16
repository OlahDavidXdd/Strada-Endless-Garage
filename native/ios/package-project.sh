#!/usr/bin/env bash
set -euo pipefail

ios="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
"$ios/prepare.sh" "$@"
out="$ios/build"
mkdir -p "$out"
# Archive the generated Web folder too so a recipient only needs Xcode.
python3 - "$ios" "$out/Strada-iOS-Xcode-Project.zip" <<'PY'
import os
from pathlib import Path
import sys
import zipfile

ios, output = map(Path, sys.argv[1:])
temporary = output.with_suffix('.tmp')
try:
    with zipfile.ZipFile(temporary, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for folder in ('StradaIOS', 'StradaIOS.xcodeproj'):
            for path in sorted((ios / folder).rglob('*')):
                if path.is_file() and not any(part in ('xcuserdata', '.DS_Store') or part.endswith('.xcuserstate')
                                              for part in path.relative_to(ios).parts):
                    archive.write(path, 'Strada-iOS/' + path.relative_to(ios).as_posix())
        for file in ('README.md', 'Package.swift', 'xtool.yml', 'build-unsigned-ipa.sh', 'verify-unsigned-ipa.py'):
            archive.write(ios / file, 'Strada-iOS/' + file)
    os.replace(temporary, output)
finally:
    temporary.unlink(missing_ok=True)
PY
printf 'Xcode project with offline assets (not an IPA): %s\n' "$out/Strada-iOS-Xcode-Project.zip"
