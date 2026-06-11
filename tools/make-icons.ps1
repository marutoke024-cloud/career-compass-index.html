# =====================================================================
# POLARIS アプリアイコン生成（GDI+ / 依存ゼロ）
# 北極星モチーフ × 青→紫→金グラデーション。PWA 用 PNG を出力。
# =====================================================================
Add-Type -AssemblyName System.Drawing
$ErrorActionPreference = "Stop"

$outDir = Join-Path (Split-Path -Parent $PSScriptRoot) "assets"
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Force $outDir | Out-Null }

function New-Color([int]$a, [int]$rgb) {
  [System.Drawing.Color]::FromArgb($a, ($rgb -shr 16) -band 255, ($rgb -shr 8) -band 255, $rgb -band 255)
}

# 4点星（スパークル）のパスを作る
function Get-StarPath([single]$cx, [single]$cy, [single]$ro, [single]$ri) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $pts = New-Object System.Collections.Generic.List[System.Drawing.PointF]
  for ($i = 0; $i -lt 8; $i++) {
    $theta = [Math]::PI / 4 * $i
    $r = if ($i % 2 -eq 0) { $ro } else { $ri }
    $x = $cx + $r * [Math]::Sin($theta)
    $y = $cy - $r * [Math]::Cos($theta)
    $pts.Add((New-Object System.Drawing.PointF([single]$x, [single]$y)))
  }
  $path.AddPolygon($pts.ToArray())
  return $path
}

function Draw-Icon([int]$size, [string]$file, [single]$starFrac, [bool]$ring) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

  $cx = $size / 2.0
  $cy = $size / 2.0

  # --- 背景：放射状グラデ（中心=藍紫 → 縁=ほぼ黒） ---
  $bgPath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $bgPath.AddEllipse(-$size * 0.2, -$size * 0.2, $size * 1.4, $size * 1.4)
  $bgBrush = New-Object System.Drawing.Drawing2D.PathGradientBrush($bgPath)
  $bgBrush.CenterPoint = New-Object System.Drawing.PointF([single]($cx), [single]($cy * 0.82))
  $bgBrush.CenterColor = (New-Color 255 0x161d33)
  $bgBrush.SurroundColors = @((New-Color 255 0x0b0e16))
  $g.FillRectangle($bgBrush, 0, 0, $size, $size)

  # --- 散りばめた小さな星 ---
  $rnd = New-Object System.Random(7)
  for ($i = 0; $i -lt 26; $i++) {
    $x = $rnd.NextDouble() * $size
    $y = $rnd.NextDouble() * $size
    $rr = $rnd.NextDouble() * ($size * 0.006) + ($size * 0.003)
    $a = [int]($rnd.NextDouble() * 120 + 40)
    $sb = New-Object System.Drawing.SolidBrush((New-Color $a 0xcdd8ff))
    $g.FillEllipse($sb, [single]($x - $rr), [single]($y - $rr), [single]($rr * 2), [single]($rr * 2))
    $sb.Dispose()
  }

  $ro = $size * $starFrac
  $ri = $ro * 0.20

  # --- オービット（細い軌道リング）---
  if ($ring) {
    $pen = New-Object System.Drawing.Pen((New-Color 70 0x7aa2ff), [single]($size * 0.006))
    $rr = $ro * 1.32
    $g.DrawEllipse($pen, [single]($cx - $rr), [single]($cy - $rr), [single]($rr * 2), [single]($rr * 2))
    $pen.Dispose()
    # リング上の小さな金の点
    $dotB = New-Object System.Drawing.SolidBrush((New-Color 230 0xffd166))
    $dr = $size * 0.018
    $g.FillEllipse($dotB, [single]($cx + $rr - $dr), [single]($cy - $dr), [single]($dr * 2), [single]($dr * 2))
    $dotB.Dispose()
  }

  # --- 北極星のハロー（青みの外周 → 金の芯、引き締めて夜空を保つ） ---
  $haloPath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $hr = $ro * 1.30
  $haloPath.AddEllipse([single]($cx - $hr), [single]($cy - $hr), [single]($hr * 2), [single]($hr * 2))
  $halo = New-Object System.Drawing.Drawing2D.PathGradientBrush($haloPath)
  $halo.CenterColor = (New-Color 120 0x9fb6ff)
  $halo.SurroundColors = @((New-Color 0 0x9fb6ff))
  $g.FillPath($halo, $haloPath)
  $halo.Dispose(); $haloPath.Dispose()

  $halo2Path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $hr2 = $ro * 0.62
  $halo2Path.AddEllipse([single]($cx - $hr2), [single]($cy - $hr2), [single]($hr2 * 2), [single]($hr2 * 2))
  $halo2 = New-Object System.Drawing.Drawing2D.PathGradientBrush($halo2Path)
  $halo2.CenterColor = (New-Color 170 0xffd166)
  $halo2.SurroundColors = @((New-Color 0 0xffd166))
  $g.FillPath($halo2, $halo2Path)
  $halo2.Dispose(); $halo2Path.Dispose()

  # --- 星本体：縦グラデ（青→紫→金） ---
  $star = Get-StarPath ([single]$cx) ([single]$cy) ([single]$ro) ([single]$ri)
  $p1 = New-Object System.Drawing.PointF([single]$cx, [single]($cy - $ro))
  $p2 = New-Object System.Drawing.PointF([single]$cx, [single]($cy + $ro))
  $lg = New-Object System.Drawing.Drawing2D.LinearGradientBrush($p1, $p2, (New-Color 255 0x7aa2ff), (New-Color 255 0xffd166))
  $cb = New-Object System.Drawing.Drawing2D.ColorBlend(3)
  $cb.Colors = @((New-Color 255 0x8fb0ff), (New-Color 255 0xa78bfa), (New-Color 255 0xffd166))
  $cb.Positions = @([single]0.0, [single]0.52, [single]1.0)
  $lg.InterpolationColors = $cb
  $g.FillPath($lg, $star)
  $lg.Dispose()

  # --- 中心のきらめき（白） ---
  $cwr = $ro * 0.12
  $cwPath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $cwPath.AddEllipse([single]($cx - $cwr * 2), [single]($cy - $cwr * 2), [single]($cwr * 4), [single]($cwr * 4))
  $cw = New-Object System.Drawing.Drawing2D.PathGradientBrush($cwPath)
  $cw.CenterColor = (New-Color 255 0xffffff)
  $cw.SurroundColors = @((New-Color 0 0xffffff))
  $g.FillPath($cw, $cwPath)
  $cw.Dispose(); $cwPath.Dispose()
  $star.Dispose()

  $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  Write-Host "  ->" (Split-Path -Leaf $file) "(${size}px)"
}

Write-Host "POLARIS アイコン生成:"
Draw-Icon 512 (Join-Path $outDir "icon-512.png")          0.40 $true
Draw-Icon 192 (Join-Path $outDir "icon-192.png")          0.40 $true
Draw-Icon 180 (Join-Path $outDir "apple-touch-icon.png")  0.42 $false
Draw-Icon 512 (Join-Path $outDir "icon-512-maskable.png") 0.30 $false
Draw-Icon 32  (Join-Path $outDir "favicon-32.png")        0.46 $false
Write-Host "完了。"
