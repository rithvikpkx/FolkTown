"""Fetch USGS 3DEP bare-earth DEM (1 m where published, 3DEP ImageServer exportImage, float32 GeoTIFF in EPSG:4326)
for the alt extent and cache it under data/raw/alt-world/dem/.

Our world projection is equirectangular around the Bell Tower (x linear in lon, z linear in lat). The server returns
square-degree pixels over a grown extent, so tiles are resampled through their geotransforms (see grid()).
  fine:  x -3470..920, z -1580..2570 (detailed area + 120 m) at 1 m, in tiles
  ring:  x -4400..1850, z -2510..3500 at 6 m, one request
Run: uv run --with numpy --with tifffile --with scipy python packages/map-tools/src/alt-fetch-dem.py
"""
import io, json, math, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np, tifffile

ROOT = Path(__file__).resolve().parents[3]
RAW = ROOT / 'data/raw/alt-world/dem'
LAT0, LON0 = 40.42729, -86.91407
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110574
URL = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'


def ll(x, z):
    return LON0 + x / KX, LAT0 - z / KZ


def fetch(x0, z0, x1, z1, w, h, name):
    f = RAW / (name + '.tif')
    if f.exists():
        return f
    lo0, la1 = ll(x0, z1)  # south-west
    lo1, la0 = ll(x1, z0)  # north-east
    q = dict(bbox=f'{lo0},{la1},{lo1},{la0}', bboxSR=4326, imageSR=4326, size=f'{w},{h}', format='tiff', pixelType='F32',
             noDataInterpretation='esriNoDataMatchAny', interpolation='RSP_BilinearInterpolation', f='image')
    for i in range(6):
        try:
            req = urllib.request.Request(URL + '?' + urllib.parse.urlencode(q), headers={'User-Agent': 'FolkTown-map-bake/1.0'})
            raw = urllib.request.urlopen(req, timeout=180).read()
            a = tifffile.imread(io.BytesIO(raw))
            assert a.shape == (h, w), a.shape
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_bytes(raw)
            print('ok', name, a.shape, float(np.nanmin(a)), float(np.nanmax(a)), flush=True)
            return f
        except Exception as e:
            print('retry', name, e, flush=True)
            time.sleep(3 * (i + 1))
    raise SystemExit('failed ' + name)


def grid(x0, z0, x1, z1, d, tile, prefix):
    """Fetch [x0,x1]x[z0,z1] at d metres as tiles of `tile` px; returns (array rows=z, cols=x, meta)."""
    nx, nz = int(round((x1 - x0) / d)), int(round((z1 - z0) / d))
    jobs = []
    for tj in range(0, nz, tile):
        for ti in range(0, nx, tile):
            w, h = min(tile, nx - ti), min(tile, nz - tj)
            # pixel (i, j) covers [x0 + i d, x0 + (i+1) d]; its centre is x0 + (i + .5) d
            jobs.append((x0 + ti * d, z0 + tj * d, x0 + (ti + w) * d, z0 + (tj + h) * d, w, h, f'{prefix}_{ti}_{tj}', ti, tj))
    out = np.zeros((nz, nx), np.float32)
    with ThreadPoolExecutor(4) as ex:
        files = list(ex.map(lambda j: fetch(*j[:7]), jobs))
    # exportImage forces square pixels in degrees and grows the extent to fit, so every tile must be resampled through
    # its own GeoTIFF geotransform (ModelTiepoint + ModelPixelScale) onto the requested metre grid.
    from scipy import ndimage
    for j, f in zip(jobs, files):
        t = tifffile.TiffFile(f)
        pg = t.pages[0]
        a = pg.asarray().astype(np.float64)
        sx, sy = pg.tags['ModelPixelScaleTag'].value[:2]
        tp = pg.tags['ModelTiepointTag'].value
        lon0, lat0 = tp[3] - tp[0] * sx, tp[4] + tp[1] * sy  # lon/lat of pixel (0,0) corner
        ti, tj, w, h = j[7], j[8], j[4], j[5]
        xc = x0 + (ti + np.arange(w) + 0.5) * d
        zc = z0 + (tj + np.arange(h) + 0.5) * d
        lon, lat = ll(xc, 0)[0], ll(0, zc)[1]
        ci = (lon - lon0) / sx - 0.5
        rj = (lat0 - lat) / sy - 0.5
        R, C = np.meshgrid(rj, ci, indexing='ij')
        out[tj:tj + h, ti:ti + w] = ndimage.map_coordinates(a, [R, C], order=1, mode='nearest')
    return out, dict(x0=x0 + d / 2, z0=z0 + d / 2, dx=d, dz=d, nx=nx, nz=nz)


if __name__ == '__main__':
    fine, fm = grid(-3470, -1580, 920, 2570, 1.0, 1100, 'fine1m')
    np.save(RAW / 'fine1m.npy', fine); (RAW / 'fine1m.json').write_text(json.dumps(fm))
    ring, rm = grid(-4400, -2510, 1850, 3500, 6.0, 1100, 'ring6m')
    np.save(RAW / 'ring6m.npy', ring); (RAW / 'ring6m.json').write_text(json.dumps(rm))
    print('fine', fine.shape, fine.min(), fine.max(), 'ring', ring.shape, ring.min(), ring.max())
