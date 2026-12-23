Add-Type -AssemblyName System.Drawing

$dir = 'C:\lf\apps\mobile\screenshorts'
$out = Join-Path $dir 'rustore-1080x1920'
New-Item -ItemType Directory -Path $out -Force | Out-Null

$W = 1080
$H = 1920

foreach ($f in Get-ChildItem -LiteralPath $dir -Filter *.png -File) {
  $src = [System.Drawing.Image]::FromFile($f.FullName)
  $scale = $H / $src.Height
  $newW = [int][Math]::Round($src.Width * $scale)
  $pad = $W - $newW
  $padL = [int][Math]::Floor($pad / 2)
  $padR = $pad - $padL

  $bmp = New-Object System.Drawing.Bitmap $W, $H, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality

  # Поля слева и справа — сплошной белый фон приложения.
  $g.Clear([System.Drawing.Color]::White)

  $dst = New-Object System.Drawing.Rectangle $padL, 0, $newW, $H
  $srcRect = New-Object System.Drawing.Rectangle 0, 0, $src.Width, $src.Height
  $g.DrawImage($src, $dst, $srcRect, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()

  $dest = Join-Path $out $f.Name
  $bmp.Save($dest, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  $src.Dispose()

  "$($f.Name): ${newW}x${H} + поля $padL/$padR -> $dest"
}
