<#
  process-media.ps1
  ------------------
  Transcodes the raw phone footage in /videos into web-optimized assets in
  /public/videos, and exports candidate poster frames into /videos/_candidates
  for a human to choose the "hero still" (and trim points) from.

  Design notes / why these settings:
    * Source clips are vertical 720x1280 phone footage, already H.264 and fairly
      lean. We re-encode to 30fps + faststart at a capped bitrate so the result
      is SMALLER than the source and streams well (moov atom up front), without
      throwing away visible quality.
    * H.264 mp4 plays in every browser, so it's the only full-length format we
      ship. (An untuned VP9 webm came out larger than the mp4, so it's not worth it.)
    * Background loops are OPTIONAL in the design. We trim them to a short window
      around the chosen poster moment, downscale to 540x960, and strip audio, so
      each is well under ~1MB.
    * We never touch the originals in /videos.

  Re-runnable: skips a target that already exists unless -Force is passed.
  Usage:  pwsh ./scripts/process-media.ps1 [-Force]
#>
param([switch]$Force)

$ErrorActionPreference = "Stop"
$root    = Split-Path -Parent $PSScriptRoot
$srcDir  = Join-Path $root "videos"
$outDir  = Join-Path $root "public/videos"
$candDir = Join-Path $srcDir "_candidates"

New-Item -ItemType Directory -Force -Path $outDir  | Out-Null
New-Item -ItemType Directory -Force -Path $candDir | Out-Null

# --- locate ffmpeg/ffprobe (PATH may not be refreshed after a winget install) ---
function Resolve-Tool($name) {
  $cmd = Get-Command $name -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $pkg = Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Packages"
  $hit = Get-ChildItem -Path $pkg -Recurse -Filter "$name.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($hit) { return $hit.FullName }
  throw "$name not found. Install with: winget install Gyan.FFmpeg"
}
$ffmpeg  = Resolve-Tool "ffmpeg"
$ffprobe = Resolve-Tool "ffprobe"
Write-Host "ffmpeg:  $ffmpeg"

# --- map raw sources -> clean output basenames ---------------------------------
# Basenames are neutral because a human picks which send looks best.
# Optional per-clip trim of the full proof clip: set TrimStart/TrimDur (seconds)
# to focus a long clip; leave $null to keep the whole attempt.
$clips = @(
  @{ src = "Nigel Hall - 2026-06-23 18.49.19.mp4"; base = "send-01"; TrimStart = $null; TrimDur = $null },
  @{ src = "Nigel Hall - 2026-06-23 18.49.26.mp4"; base = "send-02"; TrimStart = $null; TrimDur = $null },
  @{ src = "Nigel Hall - 2026-06-23 18.50.05.mp4"; base = "send-03"; TrimStart = $null; TrimDur = $null }
)

function Need($path) { return ($Force -or -not (Test-Path $path)) }
function Run($argList) {
  & $ffmpeg @argList 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "ffmpeg failed: $($argList -join ' ')" }
}

foreach ($clip in $clips) {
  $src = Join-Path $srcDir $clip.src
  if (-not (Test-Path $src)) { Write-Warning "missing source: $src"; continue }
  $base = $clip.base
  Write-Host "`n=== $($clip.src)  ->  $base ==="

  $dur = [double](& $ffprobe -v error -show_entries format=duration -of csv=p=0 $src)
  $poster_t = [math]::Round($dur * 0.6, 2)   # default poster ~60% through the clip

  # optional trim for the full proof clip
  $trimArgs = @()
  if ($null -ne $clip.TrimStart) { $trimArgs += @("-ss", "$($clip.TrimStart)") }
  if ($null -ne $clip.TrimDur)   { $trimArgs += @("-t",  "$($clip.TrimDur)") }

  # 1) optimized click-to-play mp4 (native 720x1280, 30fps, capped bitrate, faststart)
  $mp4 = Join-Path $outDir "$base.mp4"
  if (Need $mp4) {
    Write-Host "  -> $base.mp4"
    Run (@("-y") + $trimArgs + @("-i", $src,
      "-c:v", "libx264", "-profile:v", "high", "-crf", "29", "-preset", "slow",
      "-maxrate", "1200k", "-bufsize", "2400k", "-pix_fmt", "yuv420p",
      "-vf", "scale=-2:1280", "-r", "30",
      "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", $mp4))
  }

  # 2) poster frame (jpg + webp) at ~60%
  $pjpg = Join-Path $outDir "$base-poster.jpg"
  if (Need $pjpg) {
    Write-Host "  -> $base-poster.jpg @ ${poster_t}s"
    Run @("-y", "-ss", "$poster_t", "-i", $src, "-frames:v", "1", "-q:v", "3", $pjpg)
  }
  $pwebp = Join-Path $outDir "$base-poster.webp"
  if (Need $pwebp) {
    Write-Host "  -> $base-poster.webp @ ${poster_t}s"
    Run @("-y", "-ss", "$poster_t", "-i", $src, "-frames:v", "1", "-c:v", "libwebp", "-quality", "82", $pwebp)
  }

  # 3) optional ambient loop: ~8s around the poster moment, 540x960, muted, tiny
  $loopStart = [math]::Max(0, [math]::Round($poster_t - 3, 2))
  $loopDur   = [math]::Min(8, [math]::Round($dur - $loopStart, 2))
  $loopmp4 = Join-Path $outDir "$base-loop.mp4"
  if (Need $loopmp4) {
    Write-Host "  -> $base-loop.mp4 (muted ${loopDur}s @540x960)"
    Run @("-y", "-ss", "$loopStart", "-t", "$loopDur", "-i", $src, "-an",
      "-c:v", "libx264", "-crf", "30", "-preset", "slow",
      "-maxrate", "800k", "-bufsize", "1600k", "-pix_fmt", "yuv420p",
      "-vf", "scale=-2:960", "-r", "30", "-movflags", "+faststart", $loopmp4)
  }
  $loopwebm = Join-Path $outDir "$base-loop.webm"
  if (Need $loopwebm) {
    Write-Host "  -> $base-loop.webm (muted ${loopDur}s @540x960)"
    Run @("-y", "-ss", "$loopStart", "-t", "$loopDur", "-i", $src, "-an",
      "-c:v", "libvpx-vp9", "-crf", "40", "-b:v", "0", "-deadline", "good",
      "-cpu-used", "3", "-row-mt", "1", "-vf", "scale=-2:960", "-r", "30", $loopwebm)
  }

  # 4) candidate poster frames at 20/40/60/80% for a human to choose from
  foreach ($pct in 20, 40, 60, 80) {
    $t = [math]::Round($dur * ($pct / 100.0), 2)
    $label = "{0:000}" -f $pct
    $cand = Join-Path $candDir ("{0}_p{1}.jpg" -f $base, $label)
    if (Need $cand) {
      Write-Host "  -> candidate $base @ ${pct}% (${t}s)"
      Run @("-y", "-ss", "$t", "-i", $src, "-frames:v", "1", "-q:v", "2", $cand)
    }
  }
}

Write-Host "`nDONE."
Get-ChildItem $outDir -File | Sort-Object Name |
  ForEach-Object { "{0,-26} {1,8:N0} KB" -f $_.Name, ($_.Length / 1KB) }
