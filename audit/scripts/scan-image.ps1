param(
    [Parameter(Mandatory = $true)]
    [string]$Image,

    [ValidateSet("before", "after")]
    [string]$Phase = "before"
)

$root = Split-Path -Parent $PSScriptRoot
$outputDir = Join-Path $root "scans/$Phase"

New-Item -ItemType Directory -Path $outputDir -Force | Out-Null

$imageName = $Image -replace '[^a-zA-Z0-9._-]', '-'
$outputFile = Join-Path $outputDir "$imageName.json"

Write-Host "Scanning image: $Image"

trivy image --timeout 30m `
    --scanners vuln `
    --severity HIGH,CRITICAL `
    --format json `
    --output "$outputFile" `
    "$Image"

if ($LASTEXITCODE -ne 0) {
    throw "Image scan failed."
}

$report = Get-Content $outputFile -Raw | ConvertFrom-Json

$vulns = @(
    $report.Results |
    ForEach-Object { $_.Vulnerabilities } |
    Where-Object { $_ }
)

Write-Host "`nScan summary"
Write-Host "Total: $($vulns.Count)"

$vulns | Group-Object Severity | Select-Object Name, Count

Write-Host "`nReport saved: $outputFile"