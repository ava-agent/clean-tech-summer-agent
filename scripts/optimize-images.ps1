$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing

$root = Resolve-Path (Join-Path $PSScriptRoot '..')
$outputDir = Join-Path $root 'assets\optimized'
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null

function Save-OptimizedJpeg {
  param(
    [Parameter(Mandatory = $true)][string]$Source,
    [Parameter(Mandatory = $true)][string]$Output,
    [Parameter(Mandatory = $true)][int]$MaxWidth,
    [int]$Quality = 82
  )

  $sourcePath = Join-Path $root $Source
  $outputPath = Join-Path $root $Output

  $image = [System.Drawing.Image]::FromFile($sourcePath)
  try {
    $scale = [Math]::Min(1.0, $MaxWidth / [double]$image.Width)
    $width = [Math]::Max(1, [int][Math]::Round($image.Width * $scale))
    $height = [Math]::Max(1, [int][Math]::Round($image.Height * $scale))

    $bitmap = New-Object System.Drawing.Bitmap $width, $height, ([System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
    try {
      $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
      try {
        $graphics.Clear([System.Drawing.Color]::White)
        $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $graphics.DrawImage($image, 0, 0, $width, $height)
      } finally {
        $graphics.Dispose()
      }

      $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() |
        Where-Object { $_.MimeType -eq 'image/jpeg' } |
        Select-Object -First 1
      $encoder = [System.Drawing.Imaging.Encoder]::Quality
      $parameters = New-Object System.Drawing.Imaging.EncoderParameters 1
      $parameters.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter $encoder, ([long]$Quality)
      $bitmap.Save($outputPath, $codec, $parameters)
      $parameters.Dispose()
    } finally {
      $bitmap.Dispose()
    }
  } finally {
    $image.Dispose()
  }

  $size = (Get-Item -LiteralPath $outputPath).Length
  Write-Host "$Output $width x $height $size bytes"
}

$items = @(
  @{ Source = 'assets\2026-07-01-shopping-type-guide\anycap\tops-buy-types.png'; Output = 'assets\optimized\tops-buy-types-720.jpg'; MaxWidth = 720; Quality = 80 },
  @{ Source = 'assets\2026-07-01-shopping-type-guide\anycap\bottoms-buy-types.png'; Output = 'assets\optimized\bottoms-buy-types-720.jpg'; MaxWidth = 720; Quality = 80 },
  @{ Source = 'assets\2026-07-01-shopping-type-guide\anycap\shoes-buy-types.png'; Output = 'assets\optimized\shoes-buy-types-720.jpg'; MaxWidth = 720; Quality = 82 },
  @{ Source = 'assets\2026-07-01-shopping-type-guide\anycap\accessories-buy-types.png'; Output = 'assets\optimized\accessories-buy-types-720.jpg'; MaxWidth = 720; Quality = 82 },
  @{ Source = 'assets\2026-07-01-shopping-type-guide\anycap\avoid-types.png'; Output = 'assets\optimized\avoid-types-720.jpg'; MaxWidth = 720; Quality = 82 },
  @{ Source = 'assets\agent\silver-running-shoe.png'; Output = 'assets\optimized\silver-running-shoe-820.jpg'; MaxWidth = 820; Quality = 84 },
  @{ Source = 'assets\2026-07-01-summer-tryon\summer-tryon-contact-sheet.png'; Output = 'assets\optimized\summer-tryon-contact-sheet-1100.jpg'; MaxWidth = 1100; Quality = 82 },
  @{ Source = 'assets\2026-07-13-anycap-campaign\clean-tech-summer-agent-hero.jpg'; Output = 'assets\optimized\clean-tech-summer-agent-hero-1600.jpg'; MaxWidth = 1600; Quality = 82 }
)

foreach ($item in $items) {
  Save-OptimizedJpeg @item
}
