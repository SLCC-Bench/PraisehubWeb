<#
.SYNOPSIS
  Regenerates releases.json from the GitHub Releases of SLCC-Bench/Praisehub.

.DESCRIPTION
  Needed because Praisehub is a private repo: browsers can't read its releases
  anonymously, so the site reads the generated releases.json instead.

  Token resolution order:
    1. -Token parameter
    2. $env:GITHUB_TOKEN
    3. Git Credential Manager (stored login for -Account, default "SLCC-Bench")

.EXAMPLE
  ./scripts/update-releases.ps1
#>
param(
  [string]$Repo = "SLCC-Bench/PraisehubWeb",
  [string]$Account = "SLCC-Bench",
  [string]$Token = $env:GITHUB_TOKEN,
  [string]$Out = (Join-Path $PSScriptRoot "..\releases.json")
)

$ErrorActionPreference = "Stop"

if (-not $Token) {
  $env:GCM_INTERACTIVE = "never"
  $env:GIT_TERMINAL_PROMPT = "0"
  $cred = "protocol=https`nhost=github.com`nusername=$Account`n`n" | git credential fill 2>$null
  $Token = ($cred | Where-Object { $_ -like "password=*" }) -replace "^password=", ""
}

$headers = @{ Accept = "application/vnd.github+json"; "X-GitHub-Api-Version" = "2022-11-28" }
if ($Token) { $headers.Authorization = "Bearer $Token" }

# Fetch all pages
$all = @()
$page = 1
do {
  $batch = Invoke-RestMethod -Headers $headers "https://api.github.com/repos/$Repo/releases?per_page=100&page=$page"
  $all += $batch
  $page++
} while (@($batch).Count -eq 100)

function Pick-Asset($assets, [string[]]$patterns) {
  foreach ($p in $patterns) {
    $hit = $assets | Where-Object { $_.name -match $p } | Select-Object -First 1
    if ($hit) { return [ordered]@{ file = $hit.name; url = $hit.browser_download_url; size = $hit.size } }
  }
  return $null
}

$releases = foreach ($r in ($all | Where-Object { -not $_.draft })) {
  $assets = @($r.assets)
  $win = Pick-Asset $assets @('\.exe$', '\.msi$')
  $mac = Pick-Asset $assets @('\.pkg$', '\.dmg$', 'mac\.zip$')

  $downloads = [ordered]@{}
  if ($win) { $downloads.windows = $win }
  if ($mac) { $downloads.mac = $mac }

  [ordered]@{
    version    = ($r.tag_name -replace '^v\.?', '')
    date       = $r.published_at
    prerelease = [bool]$r.prerelease
    notes      = [string]$r.body
    url        = $r.html_url
    downloads  = $downloads
  }
}

$json = [ordered]@{
  generated = (Get-Date).ToUniversalTime().ToString("o")
  repo      = $Repo
  releases  = @($releases)
} | ConvertTo-Json -Depth 6

[System.IO.File]::WriteAllText((Resolve-Path -LiteralPath (Split-Path $Out) | Join-Path -ChildPath (Split-Path $Out -Leaf)), $json, (New-Object System.Text.UTF8Encoding $false))

$withWin = @($releases | Where-Object { $_.downloads.windows }).Count
$withMac = @($releases | Where-Object { $_.downloads.mac }).Count
Write-Host "Wrote $(@($releases).Count) releases to $Out (Windows: $withWin, Mac: $withMac). Latest: v$($releases[0].version)"
