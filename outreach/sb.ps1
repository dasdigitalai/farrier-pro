# Windows version of ./sb. Use it through sb.cmd:   sb farritech status
param(
  [Parameter(Position = 0)][string]$Workspace,
  [Parameter(ValueFromRemainingArguments = $true)][string[]]$Rest
)
# Native tools (py, git, pip) write progress and warnings to stderr; Windows PowerShell 5.1
# turns that into a fatal error under 'Stop'. Exit codes are checked explicitly instead.
$ErrorActionPreference = 'Continue'
if ($Workspace -notin 'farritech', 'doorstax') {
  Write-Host 'usage: sb <farritech|doorstax> <command> [args]'; exit 2
}
$exe = Join-Path $PSScriptRoot '.venv\Scripts\sellbird.exe'
if (-not (Test-Path $exe)) { Write-Host 'Run setup.cmd first.' -ForegroundColor Red; exit 1 }
$env:SELLBIRD_HOME = Join-Path $PSScriptRoot $Workspace
Set-Location $env:SELLBIRD_HOME
& $exe @Rest
exit $LASTEXITCODE
