# 新西兰高程打包缓存

脚本将 LINZ 全国 1 米 DEM 和 DSM 的 GeoTIFF 压缩字节范围保存在 SQLite 数据库。每个范围记录源 URL、ETag、位置、长度和 SHA-256。读取前核对 SHA-256。联网时使用 HEAD 获取当前 ETag，范围请求使用 If-Match。源数据变更后会下载新版本，不覆盖旧版本。中断后重跑会复用已完成的范围。

79 的缓存位于 `/Volumes/直接128/nz-steep-road-survey/packed-cache/cache.sqlite`。SQLite 使用完整同步和回滚日志。数据库及其日志均须保留在同一硬盘。一次使用一个进程，避免下载和结果文件互相争用。79 的内置盘可供系统临时文件使用。缓存不会自动删除旧版本，空间不足时应先检查数据库再决定清理方式。

在 79 上运行以下命令可按 NZTM2000 米坐标获取一个矩形。依次填写站点名称、西、南、东、北。脚本同时生成 DEM、DSM 裁片及来源清单。

```sh
cd /Volumes/直接128/nz-steep-road-survey
NODE_PATH=/Users/junhao/humble-racing-sim/node_modules /opt/homebrew/bin/node nz-packed-dem-cache.cjs crop-bbox my-site 1781054,5677879,1781281,5678214 packed-cache
```

在命令末尾加入 `--offline` 可强制仅使用已有缓存。首次读取某个范围需联网。若该范围尚未缓存，离线模式会报错。

已有的 25 处清单可批量重跑。重跑会校验并复用已下载的压缩范围。

```sh
cd /Volumes/直接128/nz-steep-road-survey
nohup env NODE_PATH=/Users/junhao/humble-racing-sim/node_modules TMPDIR=/tmp /opt/homebrew/bin/node nz-packed-dem-cache.cjs crop-plan plan.json packed-cache > packed-cache-run.log 2>&1 < /dev/null &
```

输出目录中的 `manifests/` 按请求内容保存清单，`crops/` 保存裁片。日志中 `downloaded` 是本次进程的网络下载字节，`hits` 是本次读取的缓存范围数。

当前工具读取 LINZ 全国合成 DEM、DSM。它不会自动加入各地区单独发布的更新图幅。需要更高时效的区域图幅时，应另外核对来源和版本。
