"""Run background Blender after checking Metal availability on macOS."""
import ctypes
import os
import sys


def has_metal_device():
    metal = ctypes.CDLL('/System/Library/Frameworks/Metal.framework/Metal')
    create = metal.MTLCreateSystemDefaultDevice
    create.restype = ctypes.c_void_p
    create.argtypes = []
    return bool(create())


if __name__ == '__main__':
    if sys.platform == 'darwin' and not has_metal_device():
        sys.exit('当前进程无法获取 Metal 设备，已跳过 Blender 启动。'
                 '请在允许访问 GPU 的环境中重新运行此命令。')
    os.execvp('blender', ['blender', '-b', *sys.argv[1:]])
