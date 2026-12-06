$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Push-Location $projectRoot

try {
    if (-not (Test-Path -LiteralPath '.env')) {
        $template = Get-Content -LiteralPath '.env.example' -Raw

        function New-UrlSafeSecret {
            param([int]$ByteCount)

            $bytes = New-Object byte[] $ByteCount
            $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
            try {
                $random.GetBytes($bytes)
            }
            finally {
                $random.Dispose()
            }

            return [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
        }

        $databasePassword = New-UrlSafeSecret -ByteCount 32
        $jwtSecret = New-UrlSafeSecret -ByteCount 48
        $template = $template -replace '(?m)^POSTGRES_PASSWORD=.*$', "POSTGRES_PASSWORD=$databasePassword"
        $template = $template -replace '(?m)^JWT_SECRET_KEY=.*$', "JWT_SECRET_KEY=$jwtSecret"

        $utf8WithoutBom = New-Object System.Text.UTF8Encoding($false)
        [System.IO.File]::WriteAllText(
            (Join-Path $projectRoot '.env'),
            $template,
            $utf8WithoutBom
        )
        Write-Host 'Created .env with unique local database and JWT secrets.'
    }

    docker info *> $null
    if ($LASTEXITCODE -ne 0) {
        throw 'Docker Desktop is not running. Start Docker Desktop and run this command again.'
    }

    docker compose up --build --detach --wait --remove-orphans
    if ($LASTEXITCODE -ne 0) {
        throw 'Cuort did not start successfully. Review the Docker Compose output above.'
    }

    Write-Host 'Cuort is running at http://localhost:5173'
}
finally {
    Pop-Location
}
