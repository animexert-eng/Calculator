"""Generate a multi-resolution Windows .ico icon for Calculator v2.0."""

from pathlib import Path
from PIL import Image, ImageDraw


def build_icon(output_path: Path) -> None:
    size = 512
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Outer dark rounded squircle body
    margin = 28
    draw.rounded_rectangle(
        [margin, margin, size - margin, size - margin],
        radius=96,
        fill=(30, 30, 46, 255),
        outline=(137, 180, 250, 90),
        width=8,
    )

    # Display window at top
    draw.rounded_rectangle(
        [72, 74, size - 72, 174],
        radius=28,
        fill=(24, 24, 37, 255),
    )

    # Subtle expression accent bar inside display
    draw.rounded_rectangle(
        [240, 112, size - 98, 138],
        radius=12,
        fill=(205, 214, 244, 235),
    )

    # 3x3 + tall equals key grid
    cols = [72, 186, 300]
    rows = [204, 294, 384]
    btn_w = 94
    btn_h = 72

    for r_idx, y in enumerate(rows):
        for c_idx, x in enumerate(cols):
            # Bottom-right spans or accent colors
            if r_idx == 2 and c_idx == 2:
                color = (166, 227, 161, 255)  # '=' green
            elif c_idx == 2:
                color = (137, 180, 250, 255)  # operator blue
            elif r_idx == 0 and c_idx == 0:
                color = (243, 139, 168, 255)  # clear pink
            else:
                color = (49, 50, 68, 255)  # digit key

            draw.rounded_rectangle(
                [x, y, x + btn_w, y + btn_h],
                radius=20,
                fill=color,
            )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    sizes = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
    img.save(output_path, format="ICO", sizes=sizes)


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    target = root / "assets" / "calculator.ico"
    build_icon(target)
    print(f"Generated {target}")
