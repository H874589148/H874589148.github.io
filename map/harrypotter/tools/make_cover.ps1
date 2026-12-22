<#
.SYNOPSIS
  从整幅扫描图左右两端裁出封面面板，拼接为首屏用的折叠羊皮纸封面 cover.jpg。
  一次性离线工具；坐标为原图（29764×7016）像素值，可按需微调。
#>
param(
    [string]$Source = '.cache/marauders-original.jpg',
    [string]$Out = 'assets/img/cover.jpg',
    [int]$LeftX = 298,
    [int]$LeftW = 1785,
    [int]$RightX = 27681,
    [int]$RightW = 1708,
    [int]$OutHeight = 2000,
    [int]$TopY = 420,
    [int]$BottomCut = 350
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$src = New-Object System.Drawing.Bitmap((Resolve-Path $Source).Path)
$H = $src.Height - $TopY - $BottomCut

$cover = New-Object System.Drawing.Bitmap(($LeftW + $RightW), $H)
$g = [System.Drawing.Graphics]::FromImage($cover)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($src, (New-Object System.Drawing.Rectangle(0, 0, $LeftW, $H)), (New-Object System.Drawing.Rectangle($LeftX, $TopY, $LeftW, $H)), [System.Drawing.GraphicsUnit]::Pixel)
$g.DrawImage($src, (New-Object System.Drawing.Rectangle($LeftW, 0, $RightW, $H)), (New-Object System.Drawing.Rectangle($RightX, $TopY, $RightW, $H)), [System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose()

$outW = [int][Math]::Round($cover.Width * $OutHeight / $H)
$small = New-Object System.Drawing.Bitmap($outW, $OutHeight)
$g2 = [System.Drawing.Graphics]::FromImage($small)
$g2.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g2.DrawImage($cover, (New-Object System.Drawing.Rectangle(0, 0, $outW, $OutHeight)), (New-Object System.Drawing.Rectangle(0, 0, $cover.Width, $H)), [System.Drawing.GraphicsUnit]::Pixel)
$g2.Dispose()

$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]88)
New-Item -ItemType Directory -Force -Path (Split-Path $Out -Parent) | Out-Null
$small.Save((Join-Path (Get-Location) $Out), $codec, $ep)

$small.Dispose(); $cover.Dispose(); $src.Dispose()
Write-Output "Cover saved: $Out ($outW x $OutHeight)"
