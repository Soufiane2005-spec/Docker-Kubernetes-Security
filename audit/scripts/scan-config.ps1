param(
    [Parameter(Mandatory = $true)]
    [string]$Target,

    [ValidateSet("before", "after")]
    [string]$Phase = "before"
)

$root = Split-Path -Parent $PSScriptRoot
$outputDir = Join-Path $root "scans/$Phase"

New-Item -ItemType Directory -Path $outputDir -Force | Out-Null

if (-not (Test-Path $Target)) {
    throw "Target not found: $Target"
}

$outputFile = Join-Path $outputDir "config-scan.json"

Write-Host "Scanning configuration: $Target"

trivy config --timeout 30m `
    --severity HIGH,CRITICAL `
    --format json `
    --output "$outputFile" `
    "$Target"

if ($LASTEXITCODE -ne 0) {
    throw "Configuration scan failed."
}

$report = Get-Content $outputFile -Raw | ConvertFrom-Json

$issues = @(
    $report.Results |
    ForEach-Object { $_.Misconfigurations } |
    Where-Object { $_ }
)

Write-Host "`nScan summary"
Write-Host "Total: $($issues.Count)"

$issues | Group-Object Severity | Select-Object Name, Count

Write-Host "`nReport saved: $outputFile"