# Emit only aggregate values. Run in the backend's existing permission context.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$WarningPreference = 'SilentlyContinue'
$result = @{}
function Read-LocalObservation($key, $query) {
    try {
        $result[$key] = & $query
    } catch {
        $result[$key] = if ($_.Exception -is [UnauthorizedAccessException] -or
            $_.Exception.HResult -eq -2147024891 -or $_.CategoryInfo.Category -eq 'PermissionDenied') {
            'restricted'
        } else { 'unavailable' }
    }
    $result | ConvertTo-Json -Depth 3 -Compress
}
Read-LocalObservation firewall {
    $profiles = @{}
    foreach ($p in Get-NetFirewallProfile -PolicyStore ActiveStore) {
        if ($p.Name -in 'Domain','Private','Public' -and [string]$p.Enabled -in 'True','False') {
            $profiles[$p.Name] = ([string]$p.Enabled -eq 'True')
        }
    }
    if ($profiles.Count -ne 3) { return 'unavailable' }
    return $profiles
}
Read-LocalObservation antivirus {
    $mp = Get-MpComputerStatus
    return @{enabled=$mp.AntivirusEnabled; realtime=$mp.RealTimeProtectionEnabled}
}
Read-LocalObservation authentication {
    $ok = 0
    $failed = 0
    $truncated = $false
    try {
        Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4624,4625; StartTime=(Get-Date).AddHours(-1)} -MaxEvents 501 |
          ForEach-Object {
            if ($ok + $failed -lt 500) {
                if ($_.Id -eq 4624) { $ok++ } else { $failed++ }
            } else { $truncated = $true }
          }
    } catch {
        if ($_.FullyQualifiedErrorId -notlike 'NoMatchingEventsFound*') { throw }
    }
    return @{success=$ok; failure=$failed; capped=$truncated}
}
Read-LocalObservation updates {
    $session = New-Object -ComObject Microsoft.Update.Session
    $searcher = $session.CreateUpdateSearcher()
    $searcher.Online = $false
    $found = $searcher.Search("IsInstalled=0 and Type='Software' and CategoryIDs contains '0FA1201D-4330-4FA8-8AE9-B877473B6441'")
    if ($found.ResultCode -ne 2) { return 'unavailable' }
    return $found.Updates.Count
}
$result | ConvertTo-Json -Depth 3 -Compress
