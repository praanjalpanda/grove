# Draws the Grove launcher icon at every Android density. Rerun after `npx cap add android`.
Add-Type -AssemblyName System.Drawing
$res = "$PSScriptRoot\android\app\src\main\res"
$teal = [System.Drawing.ColorTranslator]::FromHtml('#17897c')
$leaf = [System.Drawing.ColorTranslator]::FromHtml('#e3f2ee')
$bark = [System.Drawing.ColorTranslator]::FromHtml('#e3a76f')

function Draw($size, $path, $withBg, $scale) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.Color]::Transparent)
  if ($withBg) { $g.FillEllipse((New-Object System.Drawing.SolidBrush $teal), 0, 0, $size, $size) }
  $u = $size * $scale / 64; $o = $size * (1 - $scale) / 2
  $pt = { param($x, $y) New-Object System.Drawing.PointF ($o + $x * $u), ($o + $y * $u) }
  $tree = @((& $pt 32 12), (& $pt 18 34), (& $pt 25 34), (& $pt 18 44), (& $pt 46 44), (& $pt 39 34), (& $pt 46 34))
  $g.FillPolygon((New-Object System.Drawing.SolidBrush $leaf), $tree)
  $g.FillRectangle((New-Object System.Drawing.SolidBrush $bark), $o + 29.5 * $u, $o + 44 * $u, 5 * $u, 9 * $u)
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

$sizes = @{ mdpi = 48; hdpi = 72; xhdpi = 96; xxhdpi = 144; xxxhdpi = 192 }
foreach ($d in $sizes.Keys) {
  $dir = "$res\mipmap-$d"
  $s = $sizes[$d]
  Draw $s "$dir\ic_launcher.png" $true 0.8
  Draw $s "$dir\ic_launcher_round.png" $true 0.8
  Draw ([int]($s * 2.25)) "$dir\ic_launcher_foreground.png" $false 0.5
}
Set-Content "$res\values\ic_launcher_background.xml" '<?xml version="1.0" encoding="utf-8"?><resources><color name="ic_launcher_background">#17897C</color></resources>'
'icons done'
