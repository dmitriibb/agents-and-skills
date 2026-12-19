$ErrorActionPreference = 'Stop'

try {
    $node = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    $programFilesPath = if ($env:ProgramW6432) { $env:ProgramW6432 } else { $env:ProgramFiles }
    $systemNode = Join-Path $programFilesPath 'nodejs\node.exe'
    if (!$node -and !(Test-Path -LiteralPath $systemNode -PathType Leaf)) {
        $release = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'tools/bootstrap/node-release.txt')
        $version = $release[0]
        $architecture = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
        $arch = switch ($architecture) {
            'AMD64' { 'x64' }
            'ARM64' { 'arm64' }
            default { throw "Node.js bootstrap does not support Windows architecture $architecture." }
        }
        $asset = "node-v$version-$arch.msi"
        $checksumLine = $release | Where-Object { $_.EndsWith("  $asset") } | Select-Object -First 1
        if (!$checksumLine) { throw "Missing pinned SHA-256 for $asset." }

        $tempDirectory = Join-Path ([IO.Path]::GetTempPath()) ("agents-node-" + [guid]::NewGuid())
        New-Item -ItemType Directory -Path $tempDirectory | Out-Null
        $package = Join-Path $tempDirectory $asset
        try {
            Write-Host "Installing Node.js $version. Windows may ask for administrator approval."
            [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
            Invoke-WebRequest -UseBasicParsing -Uri "https://nodejs.org/dist/v$version/$asset" -OutFile $package
            if ((Get-FileHash -LiteralPath $package -Algorithm SHA256).Hash -ine $checksumLine.Split(' ')[0]) {
                throw "SHA-256 mismatch for $asset."
            }
            $installer = Start-Process -FilePath msiexec.exe -ArgumentList "/i `"$package`" /passive /norestart" -Verb RunAs -Wait -PassThru
            if ($installer.ExitCode -notin @(0, 3010)) { throw "Node.js installer exited with code $($installer.ExitCode)." }
        } finally {
            Remove-Item -LiteralPath $package -Force -ErrorAction SilentlyContinue
            Remove-Item -LiteralPath $tempDirectory -ErrorAction SilentlyContinue
        }
    }

    $nodePath = if ($node) { $node.Source } else { $systemNode }
    if (!(Test-Path -LiteralPath $nodePath -PathType Leaf)) { throw "Node.js was not found at $nodePath." }
    & $nodePath -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22||major===22&&minor>=18?0:1)"
    if ($LASTEXITCODE -ne 0) { throw "The setup requires Node.js 22.18 or later. Use a compatible Node.js on PATH." }
    & $nodePath (Join-Path $PSScriptRoot 'tools/setup.mts') @args
    exit $LASTEXITCODE
} catch {
    Write-Error -ErrorAction Continue $_
    exit 1
}
