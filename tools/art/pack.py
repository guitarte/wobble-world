"""Packs the painted layers for the game: colours are spread out under the clear parts so no dark rim can show,
then each picture is saved as webp. python3 tools/art/pack.py <folder of pngs> <out folder> [names] [--q 86] [--max 4096]"""
import sys, os, glob
import numpy as np
from PIL import Image
from scipy import ndimage
Image.MAX_IMAGE_PIXELS = None
def spread(im):
    a = np.asarray(im); al = a[..., 3]; rgb = a[..., :3]
    if al.min() > 250: return Image.fromarray(rgb)
    hole = al < 200; idx = ndimage.distance_transform_edt(hole, return_distances=False, return_indices=True); out = rgb.copy(); out[hole] = rgb[idx[0][hole], idx[1][hole]]; soft = np.asarray(Image.fromarray(out).resize((im.width // 8, im.height // 8), Image.BOX).resize(im.size, Image.BICUBIC)); far = al == 0; d = ndimage.distance_transform_edt(far); k = np.clip(d / 24, 0, 1)[..., None]; out = np.where(far[..., None], out * (1 - k) + soft * k, out).astype(np.uint8)
    return Image.fromarray(np.dstack([out, al]))
if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; src, dst = args[:2]; q = int(sys.argv[sys.argv.index('--q') + 1]) if '--q' in sys.argv else 84; args = [a for a in args if a != str(q)]; names = args[2:]; os.makedirs(dst, exist_ok=True)
    for f in sorted(glob.glob(src + '/*.png')):
        n = os.path.basename(f)[:-4]
        if names and n.split('-')[0] not in names: continue
        im = Image.open(f).convert('RGBA')
        if n.endswith('guide'): im = im.convert('RGB').resize((im.width // 2, im.height // 2), Image.BOX); im.save(f'{dst}/{n}.webp', quality=80, method=6)
        else: spread(im).save(f'{dst}/{n}.webp', quality=q, method=6, exact=True, alpha_quality=90)
        print(n, im.size, os.path.getsize(f'{dst}/{n}.webp') // 1024, 'KB', flush=True)
