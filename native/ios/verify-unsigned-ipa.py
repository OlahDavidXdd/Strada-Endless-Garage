"""Check an xtool IPA contains a real arm64 iOS executable and offline assets."""
import plistlib
import struct
import sys
import zipfile


def require(condition, message):
    if not condition:
        raise ValueError(message)


with zipfile.ZipFile(sys.argv[1]) as ipa:
    require(ipa.testzip() is None, "IPA CRC validation failed")
    names = set(ipa.namelist())
    plists = [name for name in names if name.startswith("Payload/") and name.endswith(".app/Info.plist")
              and name.count("/") == 2]
    require(len(plists) == 1, "IPA must contain one Payload app")
    info = plistlib.loads(ipa.read(plists[0]))
    require(info.get("CFBundleIdentifier") == "org.strada.endlessgarage", "Unexpected bundle identifier")
    require("iPhoneOS" in info.get("CFBundleSupportedPlatforms", ()), "Not an iPhoneOS build")
    prefix = plists[0].removesuffix("Info.plist")
    for item in ("Web/index.html", "Web/models/0.car", "Web/STRADA-LICENSE.txt"):
        require(prefix + item in names, f"Missing offline asset: {item}")
    require(prefix + "embedded.mobileprovision" not in names, "This verifier expects an unprovisioned archive")
    executable = ipa.read(prefix + info["CFBundleExecutable"])
    require(len(executable) >= 32, "Truncated iOS executable")
    magic, arch, _, filetype, count, command_bytes, _, _ = struct.unpack_from("<8I", executable)
    require((magic, arch, filetype) == (0xFEEDFACF, 0x0100000C, 2), "Not a thin arm64 Mach-O executable")
    require(count <= command_bytes // 8 and 32 + command_bytes <= len(executable), "Invalid load commands")
    device = False
    offset = 32
    for _ in range(count):
        command, length = struct.unpack_from("<II", executable, offset)
        require(length >= 8 and offset + length <= 32 + command_bytes, "Invalid Mach-O command length")
        if command == 0x32 and length >= 24:  # LC_BUILD_VERSION
            device |= struct.unpack_from("<I", executable, offset + 8)[0] == 2  # PLATFORM_IOS
        device |= command == 0x25 and length >= 16  # LC_VERSION_MIN_IPHONEOS (legacy)
        offset += length
    require(device, "Executable does not target an iOS device")
print("Checked arm64 iPhoneOS executable, bundle metadata, offline assets, and ZIP CRC.")
