"""Generate original crisp PNG decals (phone notice, laptop screen, poster, wall clock) using Pillow."""
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

PROJECT_ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = PROJECT_ROOT / "public" / "assets" / "models" / "_generated_tex"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def load_font(sz):
    for name in ("arialbd.ttf", "arial.ttf", "DejaVuSans-Bold.ttf", "C:\\Windows\\Fonts\\segoeuib.ttf"):
        try:
            return ImageFont.truetype(name, sz)
        except Exception:
            pass
    return ImageFont.load_default()


def generate_all():
    # Phone charging lockscreen showing 09:05 AM hackathon notice
    img = Image.new("RGBA", (440, 820), (10, 18, 36, 255))
    d = ImageDraw.Draw(img)
    d.text((220, 110), "09:05", fill=(255, 248, 225, 255), font=load_font(120), anchor="mm")
    d.text((220, 185), "TUE · DEC 22", fill=(245, 158, 11, 255), font=load_font(28), anchor="mm")
    d.rounded_rectangle([32, 260, 408, 470], radius=24, fill=(185, 28, 28, 240))
    d.text((220, 312), "HACKATHON NOTICE", fill=(254, 240, 138, 255), font=load_font(30), anchor="mm")
    d.text((220, 366), "Registration closes", fill=(255, 255, 255, 255), font=load_font(26), anchor="mm")
    d.text((220, 412), "in 29:42 !!", fill=(254, 202, 202, 255), font=load_font(38), anchor="mm")
    d.rounded_rectangle([32, 505, 408, 615], radius=20, fill=(30, 41, 59, 235))
    d.text((220, 540), "Karthik · 6 missed calls", fill=(56, 189, 248, 255), font=load_font(24), anchor="mm")
    d.text((220, 582), "\"Machan wake up!!\"", fill=(226, 232, 240, 255), font=load_font(23), anchor="mm")
    d.rounded_rectangle([130, 695, 310, 745], radius=12, fill=(22, 163, 74, 220))
    d.text((220, 720), "CHARGING 18%", fill=(255, 255, 255, 255), font=load_font(21), anchor="mm")
    img.save(OUT_DIR / "phone_notice.png")

    # Laptop screen
    img = Image.new("RGBA", (840, 500), (12, 20, 38, 255))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 840, 52], fill=(24, 34, 58, 255))
    d.text((34, 26), "24 HOURS TO WIN · CHENNAI HACKATHON", fill=(245, 158, 11, 255), font=load_font(24), anchor="lm")
    d.rounded_rectangle([40, 92, 800, 260], radius=18, fill=(23, 37, 68, 255), outline=(56, 189, 248, 255), width=3)
    d.text((420, 148), "XYZ COLLEGE OF ENGINEERING", fill=(241, 245, 249, 255), font=load_font(34), anchor="mm")
    d.text((420, 205), "REGISTRATION CLOSES AT 09:35 AM", fill=(251, 113, 133, 255), font=load_font(28), anchor="mm")
    d.text((52, 320), "Team slots remaining: 4 / 60", fill=(52, 211, 153, 255), font=load_font(26))
    d.text((52, 368), "Required: 3 teammates + 1 reserve", fill=(203, 213, 225, 255), font=load_font(24))
    img.save(OUT_DIR / "laptop_screen.png")

    # South Indian wall poster
    img = Image.new("RGBA", (512, 680), (124, 45, 18, 255))
    d = ImageDraw.Draw(img)
    d.rectangle([20, 20, 492, 660], outline=(251, 191, 36, 255), width=8)
    d.ellipse([166, 95, 346, 275], fill=(245, 158, 11, 255))
    d.text((256, 185), "24H", fill=(28, 25, 23, 255), font=load_font(72), anchor="mm")
    d.text((256, 355), "BUILD", fill=(254, 243, 199, 255), font=load_font(62), anchor="mm")
    d.text((256, 430), "SHIP", fill=(56, 189, 248, 255), font=load_font(62), anchor="mm")
    d.text((256, 505), "WIN.", fill=(251, 191, 36, 255), font=load_font(62), anchor="mm")
    d.text((256, 600), "CHENNAI · 2026", fill=(254, 215, 170, 255), font=load_font(28), anchor="mm")
    img.save(OUT_DIR / "wall_poster.png")

    # Wall clock 09:05
    img = Image.new("RGBA", (400, 400), (248, 244, 235, 255))
    d = ImageDraw.Draw(img)
    d.ellipse([8, 8, 392, 392], fill=(248, 244, 235, 255), outline=(92, 58, 33, 255), width=16)
    cx, cy = 200, 200
    for i in range(12):
        a = i * math.pi / 6 - math.pi / 2
        d.line([cx + math.cos(a) * 145, cy + math.sin(a) * 145, cx + math.cos(a) * 168, cy + math.sin(a) * 168], fill=(30, 41, 59, 255), width=8 if i % 3 == 0 else 4)
    d.line([cx, cy, cx - 95, cy - 8], fill=(15, 23, 42, 255), width=14)
    a_min = (5 / 60.0) * math.tau - math.pi / 2
    d.line([cx, cy, cx + math.cos(a_min) * 135, cy + math.sin(a_min) * 135], fill=(185, 28, 28, 255), width=8)
    d.ellipse([cx - 12, cy - 12, cx + 12, cy + 12], fill=(180, 83, 9, 255))
    img.save(OUT_DIR / "wall_clock.png")
    print("Generated all bedroom UI textures in", OUT_DIR)


if __name__ == "__main__":
    generate_all()
