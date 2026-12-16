$ErrorActionPreference = 'Stop'
$version = '22.16.0'
$root = Split-Path -Parent $PSScriptRoot
$tools = Join-Path $root '.tools'
$archive = Join-Path $tools "node-v$version-win-x64.zip"
$destination = Join-Path $tools 'node'
New-Item -ItemType Directory -Force -Path $tools, $destination | Out-Null
if (-not (Test-Path (Join-Path $destination "node-v$version-win-x64\node.exe"))) {
  if (-not (Test-Path $archive)) {
    Invoke-WebRequest -Uri "https://nodejs.org/dist/v$version/node-v$version-win-x64.zip" -OutFile $archive
  }
  Expand-Archive -Path $archive -DestinationPath $destination -Force
}
& (Join-Path $destination "node-v$version-win-x64\node.exe") --version
