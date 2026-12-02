# Calculator v2.0 (Windows x64)

Self-contained Windows x64 desktop calculator built with Python 3.12 and Tkinter. No Python, Node.js, or extra runtime installation is required.

## Downloads

| File | Description |
| --- | --- |
| `Calculator-v2.0-Setup.exe` | Standard Windows x64 installer with Start Menu / optional Desktop shortcut and clean uninstaller |
| `Calculator-v2.0-Portable-x64.exe` | Single-file portable x64 executable (run without installing) |
| `Calculator-v2.0-Portable-x64.zip` | Zipped portable package containing `Calculator-v2.0-Portable-x64.exe` and `README.md` |
| `SHA256SUMS.txt` | SHA-256 verification checksums for all release artifacts |

## What's Included
- Dual-line expression and result display
- Arithmetic (`+`, `−`, `×`, `÷`), trig (`sin`, `cos` in degrees), square root (`√`), sign toggle (`±`), and memory (`MC`, `MR`, `M+`)
- Full keyboard shortcuts (`0-9`, `.`, `+`, `-`, `*`, `/`, `Enter`, `Backspace`, `Esc`)
- Safe AST-based arithmetic evaluation (no `eval()`)
- Embedded application icon, PE version metadata (`2.0.0.0`), and publisher info (`Adil (animexert-eng)`)

## Verify Checksums (PowerShell)
```powershell
Get-FileHash .\Calculator-v2.0-Setup.exe -Algorithm SHA256
Get-FileHash .\Calculator-v2.0-Portable-x64.exe -Algorithm SHA256
```
