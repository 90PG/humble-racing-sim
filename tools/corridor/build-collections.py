"""一次性：扫公开桶全部测区清单（17 大区 → 含 dem_1m/2193 的测区前缀），存静态索引。

产出 .map-cache/nz-corr/collections.json（测区按名内年份新→旧排序，烘焙按序 first-wins）。
fetch-lidar.py 默认加载此文件；两台机器共用同一份。
"""
import re, json, sys, time, urllib.request, urllib.error
from pathlib import Path
from urllib.parse import quote

BUCKET = "https://nz-elevation.s3-ap-southeast-2.amazonaws.com/"

def list_prefixes(prefix):
    """一层子前缀（delimiter=/）；S3 需要 URL 编码，偶发 5xx 退避重试"""
    out, token = [], None
    while True:
        url = f"{BUCKET}?list-type=2&delimiter=/&prefix={quote(prefix, safe='/')}"
        if token: url += f"&continuation-token={quote(token)}"
        for attempt in range(4):
            try:
                with urllib.request.urlopen(url, timeout=60) as r:
                    body = r.read().decode()
                break
            except (urllib.error.HTTPError, urllib.error.URLError) as ex:
                code = getattr(ex, 'code', 0) or 0
                if code not in (400, 403, 404) and attempt < 3:
                    time.sleep(2 * (attempt + 1)); continue
                if code in (400, 403, 404): return []   # 前缀不存在/非法 → 无覆盖
                raise
        out += re.findall(r"<CommonPrefixes><Prefix>([^<]+)</Prefix>", body)
        m = re.search(r"<NextContinuationToken>([^<]+)</NextContinuationToken>", body)
        if not m: break
        token = m.group(1)
    return out

def has_keys(prefix):
    """该前缀下是否直接存在对象（dem_1m/2193/ 下是平铺 tiff，没有子前缀）"""
    url = f"{BUCKET}?list-type=2&max-keys=1&prefix={quote(prefix, safe='/')}"
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return "<Key>" in r.read().decode()
        except (urllib.error.HTTPError, urllib.error.URLError) as ex:
            code = getattr(ex, 'code', 0) or 0
            if code in (400, 403, 404): return False
            if attempt < 3: time.sleep(2 * (attempt + 1)); continue
            raise
    return False

def main():
    regions = [p for p in list_prefixes("") if p != "new-zealand/"]  # new-zealand/ 是全国性产品（等高线等），非 LiDAR 测区
    out = []
    for reg in regions:
        for coll in list_prefixes(reg):
            if has_keys(coll + "dem_1m/2193/"):
                out.append(coll + "dem_1m/2193/")
        print(f"{reg.split('/')[0]:20s} {len([o for o in out if o.startswith(reg)])} 测区", file=sys.stderr)
    # 新期优先：按测区名里最近年份倒排（无年份的最旧垫底）
    def year(p):
        ys = re.findall(r"(20\d\d)", p)
        return max(int(y) for y in ys) if ys else 0
    out.sort(key=lambda p: -year(p))
    dst = Path(".map-cache/nz-corr/collections.json")
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(json.dumps(out, indent=1))
    print(f"共 {len(out)} 测区 → {dst}")

if __name__ == "__main__":
    main()
