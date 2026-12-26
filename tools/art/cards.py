"""Trim shots/card-<id>.png (from cards.cjs) into src/assets/cards/<id>.webp, and print a contact sheet to shots/cards.jpg"""
import glob, os, sys
from PIL import Image, ImageFilter
os.makedirs('src/assets/cards', exist_ok=True); fs = sorted(glob.glob('shots/card-*.png')); W, H = 488, 460
sheet = Image.new('RGB', (W * 5, H * ((len(fs) + 4) // 5))); total = 0
for i, f in enumerate(fs):
    n = os.path.basename(f)[5:-4]; im = Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.0, 40, 2)); out = f'src/assets/cards/{n}.webp'; im.save(out, quality=80, method=6); total += os.path.getsize(out); sheet.paste(im, ((i % 5) * W, i // 5 * H))
sheet.save('shots/cards.jpg', quality=90); print(len(fs), total // 1024, 'KB')
