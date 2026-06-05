$p = [System.Environment]::GetEnvironmentVariable('Path', 'User')
$cargoPath = Join-Path $env:USERPROFILE '.cargo\bin'
if ($p -notlike '*.cargo\bin*') {
    [System.Environment]::SetEnvironmentVariable('Path', "$cargoPath;$p", 'User')
    Write-Host '  Added cargo to user PATH permanently'
} else {
    Write-Host '  cargo already in user PATH'
}
