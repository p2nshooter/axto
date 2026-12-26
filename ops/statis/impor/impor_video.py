# Import of the founder's videos from a public Drive folder into the atelier album "Senja di Pematang" (owner, 26 Dec 2026).
# Every new video is a 1/1 work at US$50,000, and the album's existing videos get the same price. Identical videos (same
# bytes, or the same picture at five moments and the same length) are taken once. Files over 25 MiB (Cloudflare Pages
# limit) are re-encoded; all others are stored as they are. Run by .github/workflows/atelier-impor.yml.
import hashlib, json, os, re, shutil, subprocess, tempfile, urllib.request

ALBUM, DIR = "mahakarya/atelier/senja-di-pematang.json", "mahakarya/atelier/senja-di-pematang"
UJI = "ops/statis/test/atelier-foto.test.mjs"
HARGA, BATAS = 50000, 24 * 1024 * 1024
daftar = json.load(open("ops/statis/impor/senja-video.json", encoding="utf-8"))
tmp = tempfile.mkdtemp()


def sh(*a):
    return subprocess.run(a, check=True, capture_output=True).stdout


def info(p):
    j = json.loads(sh("ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                      "stream=width,height:stream_side_data=rotation:format=duration", "-of", "json", p))
    s = j["streams"][0]
    w, h = s["width"], s["height"]
    if any(abs(int(x.get("rotation", 0))) in (90, 270) for x in s.get("side_data_list", [])):
        w, h = h, w
    return float(j["format"]["duration"]), w, h


def sidik(p, d):
    out = []
    for f in (0.1, 0.3, 0.5, 0.7, 0.9):
        raw = sh("ffmpeg", "-v", "error", "-ss", f"{d * f:.2f}", "-i", p, "-frames:v", "1", "-vf", "scale=16:16,format=gray", "-f", "rawvideo", "-")
        raw = raw[:256] if len(raw) >= 256 else bytes(256)
        m = sum(raw) / 256
        out.append([b > m for b in raw])
    return out


def sama(a, b):
    if abs(a["d"] - b["d"]) > 0.6 or (a["w"] > a["h"]) != (b["w"] > b["h"]):
        return False
    return sum(sum(x != y for x, y in zip(p, q)) for p, q in zip(a["s"], b["s"])) / 5 <= 10


def lama_video(p):
    d, w, h = info(p)
    return {"d": d, "w": w, "h": h, "s": sidik(p, d)}


album = json.load(open(ALBUM, encoding="utf-8"))
ada = [dict(lama_video(f"{DIR}/{k['berkas']}.mp4"), nama=k["judul"][0], lama=True) for k in album["karya"] if k.get("video")]
baru, md5s = [], set()
for n, f in enumerate(daftar, 1):
    p = f"{tmp}/{n}.mp4"
    with urllib.request.urlopen(f"https://drive.google.com/uc?export=download&id={f['id']}", timeout=900) as r, open(p, "wb") as o:
        shutil.copyfileobj(r, o)
    md5 = hashlib.md5(open(p, "rb").read()).hexdigest()
    assert md5 == f["md5"], f"md5 beda: {f['judul'][0]}"
    if md5 in md5s:
        print(f"duplikat persis, dilewati: {f['judul'][0]}")
        continue
    md5s.add(md5)
    d, w, h = info(p)
    v = {"d": d, "w": w, "h": h, "s": sidik(p, d), "p": p, "md5": md5, "nama": f["judul"][0], "judul": f["judul"], "besar": os.path.getsize(p)}
    mirip = next((x for x in ada + baru if sama(v, x)), None)
    if mirip:
        print(f"mirip, dilewati: {v['nama']} ≈ {mirip['nama']}")
        if not mirip.get("lama") and (w * h, v["besar"]) > (mirip["w"] * mirip["h"], mirip["besar"]):
            mirip.update({k: v[k] for k in ("p", "md5", "d", "w", "h", "s", "besar")})
        continue
    baru.append(v)

for v in baru:
    berkas = v["md5"][:8]
    tujuan = f"{DIR}/{berkas}.mp4"
    if v["besar"] > BATAS:
        rate = int((BATAS * 8 / v["d"] - 96000) * 0.95)
        log = f"{tmp}/pass"
        sh("ffmpeg", "-v", "error", "-y", "-i", v["p"], "-c:v", "libx264", "-preset", "slow", "-b:v", str(rate), "-pass", "1", "-passlogfile", log, "-an", "-f", "null", os.devnull)
        sh("ffmpeg", "-v", "error", "-y", "-i", v["p"], "-c:v", "libx264", "-preset", "slow", "-b:v", str(rate), "-pass", "2", "-passlogfile", log, "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", tujuan)
        assert os.path.getsize(tujuan) < 25 * 1024 * 1024, "masih di atas 25 MiB"
        print(f"dikompres untuk batas 25 MiB: {v['nama']} {v['besar'] // 1048576} MB -> {os.path.getsize(tujuan) // 1048576} MB")
    else:
        shutil.copyfile(v["p"], tujuan)
    sh("ffmpeg", "-v", "error", "-y", "-ss", f"{min(1.0, v['d'] / 2):.2f}", "-i", v["p"], "-frames:v", "1", "-q:v", "2", f"{DIR}/{berkas}.jpg")
    detik = max(1, round(v["d"]))
    lama_id = f"{detik} detik" if detik < 60 else f"{round(detik / 60)} menit"
    lama_en = f"{detik}-second" if detik < 60 else f"{round(detik / 60)}-minute"
    tid, ten = v["judul"]
    orid, oren = ("tegak", "vertical") if v["h"] > v["w"] else ("mendatar", "horizontal")
    album["karya"].append({"berkas": berkas, "video": True, "durasi": detik, "resolusi": [v["w"], v["h"]], "harga": HARGA, "judul": [tid, ten], "narasi": [
        f"{tid}. Film sepanjang {lama_id} tentang sawah dan alam pedesaan, format {orid} {v['w']}×{v['h']}. Satu karya, satu edisi.",
        f"{ten}. A {lama_en} film of rice fields and the countryside, {oren} {v['w']}×{v['h']}. One of one."]})

for k in album["karya"]:
    if k.get("video"):
        k["harga"] = HARGA
jumlah = sum(1 for k in album["karya"] if k.get("video"))
album["desk"][0] = re.sub(r"dan [\w ]+? video dari", f"dan {jumlah} video dari", album["desk"][0])
album["desk"][1] = re.sub(r"and [\w-]+ videos of", f"and {jumlah} videos of", album["desk"][1])
json.dump(album, open(ALBUM, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
open(ALBUM, "a").write("\n")
s = open(UJI, encoding="utf-8").read()
s = re.sub(r"assert\.equal\(senja\.karya\.length, \d+\);", f"assert.equal(senja.karya.length, {len(album['karya'])});", s)
s = re.sub(r"(senja\.karya\.filter\(\(k\) => k\.video\)\.length, )\d+", rf"\g<1>{jumlah}", s)
open(UJI, "w", encoding="utf-8").write(s)
print(f"HASIL: {len(daftar)} berkas, {len(baru)} video baru, {jumlah} video total, {len(album['karya'])} karya")
