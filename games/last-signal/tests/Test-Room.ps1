[CmdletBinding()]
param(
    [ValidateSet('socket','public')] [string]$Mode='socket',
    [string]$GameDirectory=(Join-Path $PSScriptRoot '../build/windows')
)
$ErrorActionPreference='Stop'
$game=Join-Path (Resolve-Path -LiteralPath $GameDirectory) 'Last Signal.exe'
$compiler=Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$driver=Join-Path (Split-Path $game) 'RoomJourney.exe'
& $compiler /nologo /optimize+ /platform:x64 /r:System.Drawing.dll /r:System.Windows.Forms.dll "/r:$game" "/out:$driver" (Join-Path $PSScriptRoot 'RoomJourney.cs')
if($LASTEXITCODE){throw 'Could not compile the network test'}
$scratch=Join-Path ([IO.Path]::GetTempPath()) ('last-signal-room-'+[guid]::NewGuid().ToString('N'))
& $driver $Mode $scratch
if($LASTEXITCODE){
    Get-ChildItem -LiteralPath $scratch -Filter 'failure-*.txt' -ErrorAction SilentlyContinue | ForEach-Object {Get-Content -LiteralPath $_.FullName -Tail 8}
    throw "Room journey failed in $Mode mode"
}
$mobile = Join-Path (Split-Path $game) 'Test-Mobile.exe'
& $compiler /nologo /optimize+ /platform:x64 /main:TestMobile /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll "/r:$game" "/out:$mobile" (Join-Path $PSScriptRoot 'Test-Mobile.cs') (Join-Path $PSScriptRoot 'OnlinePipe.cs')
if($LASTEXITCODE){throw 'Could not compile the mobile room test'}
& $mobile $Mode
if($LASTEXITCODE){throw "Mobile room journey failed in $Mode mode"}
if($Mode -eq 'socket'){
    & $mobile managed-socket
    if($LASTEXITCODE){throw 'Managed arena lifecycle failed'}
    $nativeSources=(Get-ChildItem -LiteralPath (Join-Path (Split-Path $game) 'Source') -Filter '*.cs').FullName
    $localChecks=Join-Path (Split-Path $game) 'LocalPlayChecks.exe'
    & $compiler /nologo /optimize+ /platform:x64 /main:LocalPlayChecks /r:System.Web.Extensions.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll "/out:$localChecks" $nativeSources (Join-Path $PSScriptRoot 'LocalPlayChecks.cs')
    if($LASTEXITCODE){throw 'Could not compile local controller checks'}
    & $localChecks
    if($LASTEXITCODE){throw 'Local controller checks failed'}
    $rockChecks=Join-Path (Split-Path $game) 'RockMovementChecks.exe'
    & $compiler /nologo /optimize+ /platform:x64 /main:RockMovementChecks /r:System.Web.Extensions.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll "/out:$rockChecks" $nativeSources (Join-Path $PSScriptRoot 'RockMovementChecks.cs')
    if($LASTEXITCODE){throw 'Could not compile rock movement checks'}
    & $rockChecks
    if($LASTEXITCODE){throw 'Rock movement checks failed'}

    $traversalChecks=Join-Path (Split-Path $game) 'TraversalChecks.exe'
    & $compiler /nologo /optimize+ /platform:x64 /main:TraversalChecks /r:System.Web.Extensions.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll "/out:$traversalChecks" $nativeSources (Join-Path $PSScriptRoot 'TraversalChecks.cs')
    if($LASTEXITCODE){throw 'Could not compile traversal checks'}
    & $traversalChecks
    if($LASTEXITCODE){throw 'Traversal and repeat building checks failed'}

    $wildFortChecks=Join-Path (Split-Path $game) 'WildFortChecks.exe'
    & $compiler /nologo /optimize+ /platform:x64 /main:WildFortChecks /r:System.Web.Extensions.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll "/out:$wildFortChecks" $nativeSources (Join-Path $PSScriptRoot 'WildFortChecks.cs')
    if($LASTEXITCODE){throw 'Could not compile fort checks'}
    & $wildFortChecks
    if($LASTEXITCODE){throw 'Fort placement and support checks failed'}

    $nativeChecks=Join-Path (Split-Path $game) 'ManagedNativeChecks.exe'
    & $compiler /nologo /optimize+ /platform:x64 /main:ManagedNativeChecks /r:System.Web.Extensions.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll "/out:$nativeChecks" $nativeSources (Join-Path $PSScriptRoot 'ManagedNative.cs') (Join-Path $PSScriptRoot 'OnlinePipe.cs')
    if($LASTEXITCODE){throw 'Could not compile native Server Manager checks'}
    & $nativeChecks socket
    if($LASTEXITCODE){throw 'Native Server Manager checks failed'}

    $armory = Join-Path (Split-Path $game) 'ArmoryChecks.exe'
    $checks = 'ArmoryChecks.cs','ShieldChecks.cs','CrossbowChecks.cs','WorkbenchChecks.cs' | ForEach-Object { Join-Path $PSScriptRoot $_ }
    & $compiler /nologo /optimize+ /platform:x64 /main:ArmoryChecks /r:System.Drawing.dll /r:System.Windows.Forms.dll "/r:$game" "/out:$armory" $checks
    if($LASTEXITCODE){throw 'Could not compile the armory checks'}
    & $armory
    if($LASTEXITCODE){throw 'Arena weapon checks failed'}
    $harvest=Join-Path (Split-Path $game) 'NetworkHarvest.exe'
    & $compiler /nologo /optimize+ /platform:x64 /main:NetworkHarvest /r:System.Drawing.dll /r:System.Windows.Forms.dll "/r:$game" "/out:$harvest" (Join-Path $PSScriptRoot 'NetworkHarvest.cs') (Join-Path $PSScriptRoot 'OnlinePipe.cs')
    if($LASTEXITCODE){throw 'Could not compile the shared harvest test'}
    foreach($map in 0,1,2){
        & $harvest tcp $map
        if($LASTEXITCODE){throw "Shared tree and stone checks failed for arena $map"}
    }
}
