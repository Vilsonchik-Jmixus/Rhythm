[CmdletBinding()]
param(
    [string] $Tools = (Join-Path $PSScriptRoot '.tools'),
    [string] $AndroidSdk = $env:ANDROID_HOME,
    [string] $JavaHome = $env:JAVA_HOME,
    [string] $Output = (Join-Path $PSScriptRoot 'build/Ritm.apk'),
    [string] $KeyStore,
    [string] $KeyAlias,
    [string] $PasswordFile,
    [switch] $Release
)
$ErrorActionPreference = 'Stop'
function Invoke-RhythmBuildStep {
    param([string] $Program)
    & $Program @args
    if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)" }
}
# Support both the Android SDK and extracted build-tools / platform archives.
if (Test-Path -LiteralPath (Join-Path $Tools 'android-15/aapt.exe')) {
    $bin = (Resolve-Path -LiteralPath (Join-Path $Tools 'android-15')).Path
    $android = Join-Path $Tools 'android-35/android.jar'
} else {
    if (!$AndroidSdk) { $AndroidSdk = $env:ANDROID_SDK_ROOT }
    if (!$AndroidSdk) { throw 'Set ANDROID_HOME or specify -AndroidSdk' }
    $bin = (Get-ChildItem -LiteralPath (Join-Path $AndroidSdk 'build-tools') -Directory -Filter '35.*' |
        Sort-Object Name -Descending | Select-Object -First 1).FullName
    $android = Join-Path $AndroidSdk 'platforms/android-35/android.jar'
}
if (!$bin -or !(Test-Path -LiteralPath $android)) { throw 'Android build-tools 35 and platform 35 required' }
if (!$JavaHome -or !(Test-Path -LiteralPath (Join-Path $JavaHome 'bin/javac.exe'))) {
    if (Test-Path -LiteralPath $Tools) {
        $JavaHome = (Get-ChildItem -LiteralPath $Tools -Recurse -Filter javac.exe |
            Select-Object -First 1).Directory.Parent.FullName
    }
}
if (!$JavaHome) { throw 'Set JAVA_HOME to JDK 17' }
$android = (Resolve-Path -LiteralPath $android).Path
$build = Join-Path $PSScriptRoot ('build/tmp-' + [guid]::NewGuid().ToString('N'))
$Output = [IO.Path]::GetFullPath($Output)
if ($Release) {
    if (!$KeyStore -or !(Test-Path -LiteralPath $KeyStore)) { throw 'Release requires an existing -KeyStore' }
    $KeyStore = (Resolve-Path -LiteralPath $KeyStore).Path
    if ($PasswordFile) { $PasswordFile = (Resolve-Path -LiteralPath $PasswordFile).Path }
    if (!$PasswordFile -and !$env:RHYTHM_STORE_PASSWORD) { throw 'Missing RHYTHM_STORE_PASSWORD' }
}
$previousHome = $env:JAVA_HOME
$previousPath = $env:Path
$previousPassword = $env:RHYTHM_STORE_PASSWORD
Push-Location $PSScriptRoot
try {
    $env:JAVA_HOME = $JavaHome
    $env:Path = "$JavaHome\bin;$bin;$previousPath"
    New-Item -ItemType Directory -Force -Path "$build/classes", (Split-Path -Parent $Output) | Out-Null
    Copy-Item -LiteralPath 'res' -Destination "$build/res" -Recurse
    New-Item -ItemType Directory -Force -Path "$build/res/drawable-nodpi" | Out-Null
    Copy-Item -LiteralPath 'assets/art/reef.png' -Destination "$build/res/drawable-nodpi/reef.png"
    # aapt 1 cannot open a platform archive via a non-ASCII Windows path.
    if ($android -match '[^\x00-\x7F]') {
        Copy-Item -LiteralPath $android -Destination "$build/android.jar"
        $android = "$build/android.jar"
    }
    New-Item -ItemType Directory -Force -Path "$build/generated" | Out-Null
    Invoke-RhythmBuildStep aapt.exe package -m -J "$build/generated" -f -M AndroidManifest.xml -I $android -S "$build/res" -A assets -F "$build/base.apk"
    $sources = Get-ChildItem -File -Filter '*.java' | Where-Object { $_.Name -notlike '*Test.java' } |
        ForEach-Object { $_.Name }
    Invoke-RhythmBuildStep javac.exe -encoding UTF-8 -source 8 -target 8 -bootclasspath "$android;$bin\core-lambda-stubs.jar" -d "$build/classes" "$build/generated/fit/ritm/daily/R.java" @sources
    Invoke-RhythmBuildStep jar.exe cf "$build/src.jar" -C "$build/classes" .
    Invoke-RhythmBuildStep d8.bat --lib $android --min-api 26 --output $build "$build/src.jar"
    Push-Location $build
    try { Invoke-RhythmBuildStep aapt.exe add base.apk classes.dex } finally { Pop-Location }
    Invoke-RhythmBuildStep zipalign.exe -f 4 "$build/base.apk" "$build/aligned.apk"
    if ($Release) {
        if ($PasswordFile) {
            $secure = Get-Content -LiteralPath $PasswordFile | ConvertTo-SecureString
            $env:RHYTHM_STORE_PASSWORD = [System.Net.NetworkCredential]::new('', $secure).Password
        }
    } else {
        $KeyStore = Join-Path $PSScriptRoot 'build/debug.p12'
        $KeyAlias = 'androiddebugkey'
        $env:RHYTHM_STORE_PASSWORD = 'android'
        if (!(Test-Path -LiteralPath $KeyStore)) {
            Invoke-RhythmBuildStep keytool.exe -genkeypair -keystore $KeyStore '-storepass:env' RHYTHM_STORE_PASSWORD -alias $KeyAlias -keyalg RSA -validity 10000 -dname 'CN=Rhythm Debug'
        }
    }
    $signOptions = @('--ks', $KeyStore, '--ks-pass', 'env:RHYTHM_STORE_PASSWORD')
    if ($KeyAlias) { $signOptions += @('--ks-key-alias', $KeyAlias) }
    Invoke-RhythmBuildStep apksigner.bat sign @signOptions --v4-signing-enabled false --out "$build/signed.apk" "$build/aligned.apk"
    Invoke-RhythmBuildStep apksigner.bat verify --verbose --print-certs "$build/signed.apk"
    Invoke-RhythmBuildStep zipalign.exe -c 4 "$build/signed.apk"
    Copy-Item -LiteralPath "$build/signed.apk" -Destination $Output -Force
    Get-FileHash -LiteralPath $Output -Algorithm SHA256
} finally {
    $env:RHYTHM_STORE_PASSWORD = $previousPassword
    $env:JAVA_HOME = $previousHome
    $env:Path = $previousPath
    Pop-Location
    $parent = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'build'))
    $target = [IO.Path]::GetFullPath($build)
    if ((Split-Path $target -Parent) -eq $parent -and (Split-Path $target -Leaf) -match '^tmp-[0-9a-f]{32}$' -and (Test-Path -LiteralPath $target)) {
        Remove-Item -LiteralPath $target -Recurse -Force
    }
}
