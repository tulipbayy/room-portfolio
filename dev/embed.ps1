Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot -Parent
$html = Join-Path $root 'index.html'

# key -> file, and per-key max dimension
$map = [ordered]@{
  portrait   = '5431702405063054823.jpg'
  ggbridge   = '5431702405063054828.jpg'
  astana     = '5431702405063054838.jpg'
  smith      = '5431702405063054818.jpg'
  burabay    = '5431702405063054864.jpg'
  chicago    = '5431702405063054907.jpg'
  dance      = '5431702405063054845.jpg'
  camera     = '5431702405063054906.jpg'
  greenhouse = '5431702405063054908.jpg'
  whisker    = 'videoframe_399.png'
  duopotter  = 'duopotter.gif'
  hackholyoke= '5431702405063054941.jpg'
  club       = '5431702405063054922.jpg'
}

$maxDim = 640
$quality = 72L
$jpgCodec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$encParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$encParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, $quality)

$parts = @()
foreach ($k in $map.Keys) {
  $path = Join-Path $root ('photos/' + $map[$k])
  if (-not (Test-Path $path)) { Write-Host "MISSING $($map[$k])"; continue }
  if ($map[$k].ToLower().EndsWith('.gif')) {
    # keep gif animation — embed raw
    $bytes = [System.IO.File]::ReadAllBytes($path)
    $b64 = [Convert]::ToBase64String($bytes)
    $parts += "$k`:`"data:image/gif;base64,$b64`""
    Write-Host ("{0,-11} gif  {1,6:N0} KB" -f $k, ($b64.Length/1024))
    continue
  }
  $img = [System.Drawing.Image]::FromFile($path)
  $scale = [Math]::Min(1.0, $maxDim / [Math]::Max($img.Width, $img.Height))
  $nw = [int]($img.Width * $scale); $nh = [int]($img.Height * $scale)
  $bmp = New-Object System.Drawing.Bitmap($nw, $nh)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($img, 0, 0, $nw, $nh)
  $ms = New-Object System.IO.MemoryStream
  $bmp.Save($ms, $jpgCodec, $encParams)
  $b64 = [Convert]::ToBase64String($ms.ToArray())
  $parts += "$k`:`"data:image/jpeg;base64,$b64`""
  Write-Host ("{0,-11} {1}x{2}  {3,6:N0} KB" -f $k, $nw, $nh, ($b64.Length/1024))
  $g.Dispose(); $bmp.Dispose(); $img.Dispose(); $ms.Dispose()
}

$obj = 'var PHOTOS={' + ($parts -join ',') + '};/*__PHOTOS__*/'
$text = [System.IO.File]::ReadAllText($html)
$pattern = 'var PHOTOS=\{[^\r\n]*\};/\*__PHOTOS__\*/'
$text = [System.Text.RegularExpressions.Regex]::Replace($text, $pattern, [System.Text.RegularExpressions.MatchEvaluator]{ param($m) $obj })
[System.IO.File]::WriteAllText($html, $text)
$kb = ((Get-Item $html).Length/1024)
Write-Host ("--- injected {0} photos, index.html now {1:N0} KB ---" -f $parts.Count, $kb)
