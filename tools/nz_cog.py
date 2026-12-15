"""Read native GeoTIFF byte ranges using the version pinned by the LINZ catalogue."""
from contextlib import contextmanager
import io
import os
from pathlib import Path

import rasterio
import requests


class PinnedRangeReader(io.RawIOBase):
    """Seekable input for GDAL. A stalled response resumes at the next byte."""

    def __init__(self,session,url,tag,size):
        super().__init__()
        self.session,self.url,self.tag,self.size=session,url,tag,size
        self.pos=0

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self,offset,whence=os.SEEK_SET):
        base={os.SEEK_SET:0,os.SEEK_CUR:self.pos,os.SEEK_END:self.size}[whence]
        if offset+base<0:
            raise ValueError("Negative offset")
        self.pos=offset+base
        return self.pos

    def readinto(self,buffer):
        start=self.pos
        end=min(start+len(buffer),start+1024*1024,self.size)
        if end<=start:
            return 0
        for attempt in range(3):
            span=f"{self.pos}-{end-1}"
            headers={"Range":"bytes="+span,"If-Match":self.tag,"Accept-Encoding":"identity"}
            try:
                with self.session.get(self.url,headers=headers,stream=True,timeout=(15,35)) as response:
                    if (response.status_code!=206 or response.headers.get("ETag")!=self.tag or
                            response.headers.get("Content-Range")!=f"bytes {span}/{self.size}"):
                        raise OSError("LINZ 图幅版本或字节范围不匹配")
                    for chunk in response.iter_content(32768):
                        n=len(chunk)
                        if self.pos+n>end:
                            raise OSError("LINZ 响应超出请求范围")
                        buffer[self.pos-start:self.pos-start+n]=chunk
                        self.pos+=n
            except requests.RequestException as exc:
                if attempt==2:
                    raise OSError("LINZ 数据传输中断") from exc
            if self.pos==end:
                return end-start
        raise OSError("LINZ 图幅数据不完整")


@contextmanager
def pinned_cog(session,asset,tag,size):
    """Keep Python IO exceptions out of GDAL's native file callbacks."""
    error=None
    name=Path(asset.key).name

    class Input(io.BufferedReader):
        def read(self,*args):
            nonlocal error
            if error is not None:
                return b""
            try:
                return super().read(*args)
            except BaseException as exc:
                # A Python exception escaping this callback can abort GDAL.
                # Signal EOF, then propagate the failure before publishing.
                error=exc
                return b""

    def opener(filename,mode="rb"):
        if Path(filename).name!=name:
            raise FileNotFoundError(filename)
        return Input(PinnedRangeReader(session,asset.url,tag,size),buffer_size=65536)

    try:
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"), \
                rasterio.open(name,opener=opener) as src:
            asset.validate(src)
            yield src
    finally:
        if isinstance(error,OSError):
            raise rasterio.errors.RasterioIOError(str(error)) from error
        if error is not None:
            raise error
