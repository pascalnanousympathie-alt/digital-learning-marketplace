#!/usr/bin/env python3
"""Create harmless, synthetic media fixtures plus the standard EICAR test string.

No user uploads or real executable payloads are used by this test.
"""
from pathlib import Path
import sys
import zipfile

root = Path(sys.argv[1])
root.mkdir(parents=True, exist_ok=True)
fixtures = {
    "sample.pdf": b"%PDF-1.7\n% synthetic test fixture\n%%EOF\n",
    "sample.mp4": b"\x00\x00\x00\x18ftypisom" + b"\x00" * 16,
    "sample.webm": b"\x1a\x45\xdf\xa3" + b"synthetic-webm",
    "sample.rar": b"Rar!\x1a\x07\x00" + b"synthetic-rar-header",
    "sample.exe": b"MZ" + b"\x00" * 62 + b"synthetic-pe-fixture",
    "sample.wav": b"RIFF" + (36).to_bytes(4, "little") + b"WAVEfmt " + b"\x10\x00\x00\x00",
    "sample.mp3": b"ID3\x04\x00\x00\x00\x00\x00\x00synthetic-mp3",
    "sample.png": b"\x89PNG\r\n\x1a\n" + b"synthetic-png",
    "sample.jpg": b"\xff\xd8\xff\xd9",
    "unknown.bin": b"Acad\xc3\xa9mie Num\xc3\xa9rique synthetic unknown format",
}
for name, data in fixtures.items():
    (root / name).write_bytes(data)
for name in ("sample.zip", "sample.apk", "sample.docx", "sample.odt"):
    with zipfile.ZipFile(root / name, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("fixture.txt", "Synthetic harmless archive member.")
        if name == "sample.apk":
            archive.writestr("AndroidManifest.xml", "<manifest package='test.fixture'/>")
        elif name == "sample.docx":
            archive.writestr("[Content_Types].xml", "<Types/>")
        elif name == "sample.odt":
            archive.writestr("mimetype", "application/vnd.oasis.opendocument.text")
(root / "eicar.com").write_text(
    "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*",
    encoding="ascii",
)
print(f"Created {len(fixtures) + 5} synthetic fixtures in {root}")
