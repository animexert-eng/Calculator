# Calculator v2.0 (Windows Desktop Edition)

A modern, self-contained Windows x64 desktop calculator built with Python 3 and Tkinter. End users can install it with the Windows setup wizard or run the portable executable directly — **no Python, Node.js, or developer tools required**.

---

## Features

- **Dual-line Display:** Expression preview line and formatted result display.
- **Standard & Scientific Operations:** `+`, `−`, `×`, `÷`, `sin`, `cos` (degrees), `√` (square root), and `±` sign toggle.
- **Memory Functions:** `MC` (Memory Clear), `MR` (Memory Recall), and `M+` (Memory Add).
- **Full Keyboard Input:**
  - `0`–`9`, `.` — Enter digits and decimals
  - `+`, `-`, `*`, `/` — Arithmetic operators
  - `Enter` / `Numpad Enter` — Evaluate (`=`)
  - `Backspace` — Delete last character
  - `Esc` — Clear (`C`)
- **Safe Expression Evaluation:** Uses Python's `ast` module (`safe_eval_arithmetic`) with no `eval()` calls.

---

## Installation (Windows 10 / 11 x64)

### Option 1: Windows Installer (`Calculator-v2.0-Setup.exe`)

1. Download **`Calculator-v2.0-Setup.exe`** from the [GitHub Releases](https://github.com/animexert-eng/Calculator/releases) page.
2. Double-click **`Calculator-v2.0-Setup.exe`** to launch the Setup Wizard.
   *(If Windows SmartScreen shows a prompt for an unsigned community release, click **More info** → **Run anyway**.)*
3. Follow the on-screen steps (optionally check **Create a desktop shortcut**).
4. Launch **Calculator** from the Start Menu or Desktop shortcut.

- **Silent Install (Optional):**
  ```powershell
  .\Calculator-v2.0-Setup.exe /VERYSILENT /NORESTART
  ```
- **Uninstall:** Open **Windows Settings → Apps → Installed apps → Calculator → Uninstall**, or run `unins000.exe` in the installation folder.

---

### Option 2: Portable Edition (No Installation Required)

1. Download **`Calculator-v2.0-Portable-x64.exe`** (or extract **`Calculator-v2.0-Portable-x64.zip`**).
2. Double-click **`Calculator-v2.0-Portable-x64.exe`** to run immediately from any folder or USB drive.

---

## Project Structure

```text
calculator/
├── app.py                              # Tkinter desktop application & AST evaluator
├── assets/
│   └── calculator.ico                  # Multi-resolution Windows app icon
├── packaging/
│   ├── generate_icon.py                # Generates assets/calculator.ico via Pillow
│   ├── version_info.txt                # Windows PE version & publisher metadata
│   └── calculator.iss                  # Inno Setup 6 script for Calculator-v2.0-Setup.exe
├── tests/
│   └── test_app.py                     # Unit tests for safe_eval_arithmetic
├── release/                            # Staged GitHub Release assets & SHA-256 checksums
├── index.html, style.css, script.js    # Preserved web version assets
└── js/, tests/calculator.test.mjs      # Web version modules & Node tests
```

---

## Building from Source (Developers)

Requirements on Windows x64:
- **Python 3.12 (64-bit)** with Tkinter (`pillow` and `pyinstaller` packages)
- **Inno Setup 6** (`ISCC.exe`)

```powershell
# 1. Run unit tests
python -m unittest tests/test_app.py -v

# 2. Generate the application icon
python packaging/generate_icon.py

# 3. Build the onedir executable (used by the installer)
python -m PyInstaller --noconfirm --clean --windowed --onedir --name Calculator `
  --icon "assets\calculator.ico" --version-file "packaging\version_info.txt" `
  --add-data "assets\calculator.ico;assets" --workpath "build\onedir" app.py

# 4. Build the single-file portable executable
python -m PyInstaller --noconfirm --clean --windowed --onefile --name Calculator-v2.0-Portable-x64 `
  --icon "assets\calculator.ico" --version-file "packaging\version_info.txt" `
  --add-data "assets\calculator.ico;assets" --workpath "build\onefile" app.py

# 5. Build Calculator-v2.0-Setup.exe
& "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe" "packaging\calculator.iss"
```
