param([long]$WindowHandle)
$ErrorActionPreference = 'Stop'
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class IslandWindow {
  [DllImport("user32.dll", EntryPoint="GetWindowLongPtrW")] public static extern IntPtr GetWindowLongPtr(IntPtr h, int index);
  [DllImport("user32.dll", EntryPoint="SetWindowLongPtrW")] public static extern IntPtr SetWindowLongPtr(IntPtr h, int index, IntPtr value);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int width, int height, uint flags);
}
'@
$handle = [IntPtr]$WindowHandle
$style = [IslandWindow]::GetWindowLongPtr($handle, -20).ToInt64()
$style = ($style -bor 0x80) -band (-bnot 0x40000)
[void][IslandWindow]::SetWindowLongPtr($handle, -20, [IntPtr]$style)
[void][IslandWindow]::SetWindowPos($handle, [IntPtr]::Zero, 0, 0, 0, 0, 0x37)
