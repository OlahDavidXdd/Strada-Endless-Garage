"""Assemble and verify a reproducible Windows portable ZIP from pinned Electron."""
from pathlib import Path, PurePosixPath
import hashlib
import json
import os
import shutil
import stat
import struct
import sys
import tempfile
import zipfile


TOP = "Strada-Endless-Garage/"
APP = "resources/app/"
WRAPPER = ("main.cjs", "assets.cjs", "package.json")
EPOCH = (2000, 1, 1, 0, 0, 0)


def require(check, message):
    if not check:
        raise ValueError(message)


def safe_entry(name):
    relative = PurePosixPath(name)
    return (relative.parts and not relative.is_absolute() and ".." not in relative.parts
            and not any(part.endswith((" ", ".")) for part in relative.parts)
            and not any(char in name for char in "\\:\x00"))


def windows_binary(data):
    require(data[:2] == b"MZ" and len(data) >= 64, "Not a Windows executable")
    header, = struct.unpack_from("<I", data, 0x3C)
    require(64 <= header <= len(data) - 96, "Invalid PE header offset")
    require(data[header:header + 4] == b"PE\0\0", "Missing PE signature")
    machine, = struct.unpack_from("<H", data, header + 4)
    magic, = struct.unpack_from("<H", data, header + 24)
    subsystem, = struct.unpack_from("<H", data, header + 24 + 68)
    require((machine, magic, subsystem) == (0x8664, 0x20B, 2),
            "Expected an x86-64 PE32+ Windows GUI executable")


def put(archive, name, source, executable=False):
    info = zipfile.ZipInfo(TOP + name, EPOCH)
    info.create_system = 3
    info.external_attr = (stat.S_IFREG | (0o755 if executable else 0o644)) << 16
    info.compress_type = zipfile.ZIP_DEFLATED
    with archive.open(info, "w") as target:
        shutil.copyfileobj(source, target, 1024 * 1024)


def verified_hash(archive, name, reference):
    with archive.open(TOP + name) as packed, reference.open("rb") as original:
        require(hashlib.file_digest(packed, "sha256").digest() ==
                hashlib.file_digest(original, "sha256").digest(),
                f"Packaged file mismatch: {name}")


def package(runtime, dist, wrapper, guide, version, output):
    with tempfile.NamedTemporaryFile(prefix=".strada-win-", suffix=".zip", dir=output.parent,
                                     delete=False) as handle:
        scratch = Path(handle.name)
    try:
        assets = [path for path in sorted(dist.rglob("*")) if path.is_file()]
        with zipfile.ZipFile(runtime) as base, zipfile.ZipFile(scratch, "w") as archive:
            for entry in sorted(base.infolist(), key=lambda item: item.filename):
                name = entry.filename
                require(safe_entry(name), f"Invalid runtime ZIP entry: {name}")
                require(not stat.S_ISLNK(entry.external_attr >> 16), f"Unexpected runtime ZIP symlink: {name}")
                if entry.is_dir() or name == "resources/default_app.asar":
                    continue
                require(not name.casefold().startswith(APP), f"Runtime already contains {name}")
                with base.open(entry) as source:
                    put(archive, "Strada.exe" if name == "electron.exe" else name, source, name.endswith(".exe"))

            for name in WRAPPER:
                with (wrapper / name).open("rb") as source:
                    put(archive, APP + name, source)
            for asset in assets:
                relative = asset.relative_to(dist).as_posix()
                require(safe_entry(relative) and not asset.is_symlink(),
                        f"Unexpected web asset path: {relative}")
                with asset.open("rb") as source:
                    put(archive, APP + "game/" + relative, source)
            with guide.open("rb") as source:
                put(archive, "START-HERE.md", source)

        with zipfile.ZipFile(scratch) as archive:
            entries = archive.namelist()
            require(all(safe_entry(name) and name.startswith(TOP) for name in entries), "Invalid archive filename")
            require(len({name.casefold() for name in entries}) == len(entries), "Duplicate Windows archive path")
            require(archive.testzip() is None, "ZIP CRC check failed")
            for name in ("Strada.exe", "chrome_100_percent.pak", "icudtl.dat", "ffmpeg.dll",
                         "dxcompiler.dll", "vk_swiftshader.dll", "locales/en-US.pak", "LICENSE",
                         "LICENSES.chromium.html", "version", "START-HERE.md"):
                require(TOP + name in entries, f"Missing runtime payload: {name}")
            require(archive.read(TOP + "version").decode().strip().lstrip("v") == version,
                    "Unexpected Electron runtime version")
            with archive.open(TOP + "Strada.exe") as binary:
                windows_binary(binary.read(4096))
            manifest = json.loads(archive.read(TOP + APP + "package.json"))
            require(manifest["main"] == "main.cjs", "Incorrect Electron application entry point")
            for name in WRAPPER:
                verified_hash(archive, APP + name, wrapper / name)
            for asset in assets:
                verified_hash(archive, APP + "game/" + asset.relative_to(dist).as_posix(), asset)
        os.replace(scratch, output)
        print(f"Checked PE32+ x86-64 GUI executable, ZIP structure and CRC, and all {len(assets)} web assets.")
        print(output)
    finally:
        scratch.unlink(missing_ok=True)


if __name__ == "__main__":
    runtime, dist, wrapper, guide, electron_version, output = sys.argv[1:]
    package(*map(Path, (runtime, dist, wrapper, guide)), electron_version, Path(output))
