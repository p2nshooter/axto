"""
Print master of a salon work (owner, 17 Dec 2026: „kualitas NFT nya tetep tinggi, ga pecah saat d cetak“).

Enlarges the painting ×4 with Real-ESRGAN x4plus (BSD-3-Clause; official weights, checked by SHA-256) on the free CPU of
the GitHub runner, tile by tile, then writes a print JPEG (quality 92, no chroma subsampling, 300 dpi) whose longer side
is at most MAKS pixels. Nothing is sent anywhere; the caller stores the file privately.

    python perbesar.py <input image> <output.jpg> <weights.pth> [longest side, default 7040]
"""
import hashlib, os, sys, time
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image

SHA = '4fa0d38905f75ac06eb49a7951b426670021be3018265fd191d2125df9d682f1'  # RealESRGAN_x4plus.pth, release v0.1.0


class RDB(nn.Module):
    def __init__(s, nf=64, gc=32):
        super().__init__()
        s.conv1 = nn.Conv2d(nf, gc, 3, 1, 1)
        s.conv2 = nn.Conv2d(nf + gc, gc, 3, 1, 1)
        s.conv3 = nn.Conv2d(nf + 2 * gc, gc, 3, 1, 1)
        s.conv4 = nn.Conv2d(nf + 3 * gc, gc, 3, 1, 1)
        s.conv5 = nn.Conv2d(nf + 4 * gc, nf, 3, 1, 1)
        s.lrelu = nn.LeakyReLU(0.2, True)

    def forward(s, x):
        x1 = s.lrelu(s.conv1(x))
        x2 = s.lrelu(s.conv2(torch.cat((x, x1), 1)))
        x3 = s.lrelu(s.conv3(torch.cat((x, x1, x2), 1)))
        x4 = s.lrelu(s.conv4(torch.cat((x, x1, x2, x3), 1)))
        return s.conv5(torch.cat((x, x1, x2, x3, x4), 1)) * 0.2 + x


class RRDB(nn.Module):
    def __init__(s, nf, gc=32):
        super().__init__()
        s.rdb1, s.rdb2, s.rdb3 = RDB(nf, gc), RDB(nf, gc), RDB(nf, gc)

    def forward(s, x):
        return s.rdb3(s.rdb2(s.rdb1(x))) * 0.2 + x


class RRDBNet(nn.Module):
    def __init__(s, nb=23, nf=64, gc=32):
        super().__init__()
        s.conv_first = nn.Conv2d(3, nf, 3, 1, 1)
        s.body = nn.Sequential(*[RRDB(nf, gc) for _ in range(nb)])
        s.conv_body = nn.Conv2d(nf, nf, 3, 1, 1)
        s.conv_up1 = nn.Conv2d(nf, nf, 3, 1, 1)
        s.conv_up2 = nn.Conv2d(nf, nf, 3, 1, 1)
        s.conv_hr = nn.Conv2d(nf, nf, 3, 1, 1)
        s.conv_last = nn.Conv2d(nf, 3, 3, 1, 1)
        s.lrelu = nn.LeakyReLU(0.2, True)

    def forward(s, x):
        f = s.conv_first(x)
        f = f + s.conv_body(s.body(f))
        f = s.lrelu(s.conv_up1(F.interpolate(f, scale_factor=2, mode='nearest')))
        f = s.lrelu(s.conv_up2(F.interpolate(f, scale_factor=2, mode='nearest')))
        return s.conv_last(s.lrelu(s.conv_hr(f)))


def muat(bobot):
    h = hashlib.sha256(open(bobot, 'rb').read()).hexdigest()
    if h != SHA:
        raise SystemExit('weights do not match the official release')
    m = RRDBNet()
    sd = torch.load(bobot, map_location='cpu', weights_only=True)
    m.load_state_dict(sd.get('params_ema', sd.get('params', sd)), strict=True)
    return m.eval()


@torch.inference_mode()
def perbesar(m, img, ubin=256, tepi=16):
    x = torch.from_numpy(np.asarray(img, dtype=np.float32) / 255.0).permute(2, 0, 1).unsqueeze(0)
    _, _, h, w = x.shape
    keluar = torch.zeros((1, 3, h * 4, w * 4))
    for y0 in range(0, h, ubin):
        for x0 in range(0, w, ubin):
            y1, x1 = min(y0 + ubin, h), min(x0 + ubin, w)
            ya, xa = max(y0 - tepi, 0), max(x0 - tepi, 0)
            yb, xb = min(y1 + tepi, h), min(x1 + tepi, w)
            o = m(x[:, :, ya:yb, xa:xb])
            keluar[:, :, y0 * 4:y1 * 4, x0 * 4:x1 * 4] = o[:, :, (y0 - ya) * 4:(y0 - ya + y1 - y0) * 4, (x0 - xa) * 4:(x0 - xa + x1 - x0) * 4]
    arr = (keluar.squeeze(0).clamp(0, 1).permute(1, 2, 0).numpy() * 255.0).round().astype(np.uint8)
    return Image.fromarray(arr)


def main():
    masuk, hasil, bobot = sys.argv[1:4]
    maks = int(sys.argv[4]) if len(sys.argv) > 4 else 7040
    torch.set_num_threads(os.cpu_count() or 4)
    t = time.time()
    img = Image.open(masuk).convert('RGB')
    besar = perbesar(muat(bobot), img)
    if max(besar.size) > maks:
        r = maks / max(besar.size)
        besar = besar.resize((round(besar.width * r), round(besar.height * r)), Image.LANCZOS)
    besar.save(hasil, 'JPEG', quality=92, subsampling=0, dpi=(300, 300), optimize=True)
    print(f'{img.width}x{img.height} -> {besar.width}x{besar.height} in {time.time() - t:.0f}s, {os.path.getsize(hasil) / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
