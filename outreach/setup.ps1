# Windows version of setup.sh. Run it with:   setup.cmd
# Needs Python 3.11+ and git. Safe to re-run.
#   set SELLBIRD_REF=v0.5.0 && setup.cmd      pins upstream to a tag or commit
# Native tools (py, git, pip) write progress and warnings to stderr; Windows PowerShell 5.1
# turns that into a fatal error under 'Stop'. Exit codes are checked explicitly instead.
$ErrorActionPreference = 'Continue'
Set-Location $PSScriptRoot

$repo = if ($env:SELLBIRD_REPO) { $env:SELLBIRD_REPO } else { 'https://github.com/ethanplusai/sellbird.git' }
$ref  = if ($env:SELLBIRD_REF)  { $env:SELLBIRD_REF }  else { 'main' }

function Fail($msg) { Write-Host $msg -ForegroundColor Red; exit 1 }
function Check($what) { if ($LASTEXITCODE -ne 0) { Fail "$what failed." } }

if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Fail 'git is not installed. Get it from https://git-scm.com/download/win' }

# Find Python 3.11 or newer.
$py = $null
foreach ($c in @(@('py','-3.13'), @('py','-3.12'), @('py','-3.11'), @('python3'), @('python'))) {
  if (-not (Get-Command $c[0] -ErrorAction SilentlyContinue)) { continue }
  $extra = @(); if ($c.Count -gt 1) { $extra = $c[1..($c.Count - 1)] }
  & $c[0] @extra -c 'import sys; sys.exit(0 if sys.version_info >= (3,11) else 1)' *> $null
  if ($LASTEXITCODE -eq 0) { $py = $c; break }
}
if (-not $py) { Fail 'Need Python 3.11 or newer. Install it from https://www.python.org/downloads/ and tick "Add python.exe to PATH".' }
$pyExe = $py[0]; $pyArgs = @(); if ($py.Count -gt 1) { $pyArgs = $py[1..($py.Count - 1)] }

if (Test-Path '.upstream\.git') {
  git -C .upstream fetch --tags --quiet origin; Check 'git fetch'
} else {
  git clone --quiet $repo .upstream; Check 'git clone'
}
git -C .upstream checkout --quiet $ref; Check 'git checkout'
if ($ref -eq 'main') { git -C .upstream pull --ff-only --quiet }

if (-not (Test-Path '.venv')) { & $pyExe @pyArgs -m venv .venv; Check 'creating the virtual environment' }
& .\.venv\Scripts\python.exe -m pip install --quiet --upgrade pip; Check 'pip upgrade'
& .\.venv\Scripts\python.exe -m pip install --quiet -e .upstream; Check 'installing Sellbird'

foreach ($ws in 'farritech', 'doorstax') {
  foreach ($d in 'data', 'skills', 'prompts') { New-Item -ItemType Directory -Force -Path "$ws\$d" | Out-Null }
  # Stock prompts and skills from upstream. Never overwrite our own files.
  foreach ($f in Get-ChildItem .upstream\prompts\*) {
    if (-not (Test-Path "$ws\prompts\$($f.Name)")) { Copy-Item $f.FullName "$ws\prompts\" }
  }
  foreach ($f in Get-ChildItem .upstream\skills\*.md) {
    if (-not (Test-Path "$ws\skills\$($f.Name)")) { Copy-Item $f.FullName "$ws\skills\" }
  }
  if (-not (Test-Path "$ws\.env")) { Copy-Item "$ws\.env.example" "$ws\.env" }
}

$ver = git -C .upstream describe --tags --always
Write-Host ""
Write-Host "Sellbird $ver installed. Next: see README.md, step 2."
