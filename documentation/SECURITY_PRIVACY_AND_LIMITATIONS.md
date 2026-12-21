# Security monitoring privacy and limitations

Collection is limited to the backend host. The local page reads system type, release and version, current CPU and RAM percentages from the existing sampler, and aggregate psutil network byte counters. Counters may reset or include multiple interfaces. They reveal no packet content. Unavailable readings stay null. CPU at least 90 percent or RAM at least 85 percent produces a display warning only.

Windows PowerShell runs a fixed local query without profiles, interactive prompts or elevation. Non-Windows systems report Windows-specific checks as unsupported. Access failures are reported as restricted where identifiable, otherwise unavailable. No system policy, device configuration or security software settings are changed.

* [Get-NetFirewallProfile](https://learn.microsoft.com/en-us/powershell/module/netsecurity/get-netfirewallprofile) reads three ActiveStore profile flags.
* [Get-MpComputerStatus](https://learn.microsoft.com/en-us/powershell/module/defender/get-mpcomputerstatus) returns Defender antivirus and real-time protection flags. Other vendors are outside scope.
* [Windows Update Agent](https://learn.microsoft.com/en-us/windows/win32/api/wuapi/nf-wuapi-iupdatesearcher-put_online) uses Online false and the Security Updates software classification. This count depends on cached metadata. It does not verify patch compliance.
* [Get-WinEvent](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.diagnostics/get-winevent) counts local Security log events 4624 and 4625 from the past hour. Only totals and a truncation flag leave the query. The newest 500 matches count, with one extra event checked to detect truncation. Audit policy, retention and permissions affect coverage. These include service logons. No event messages, names, addresses or sign-in secrets are retained.

The application stores minimized observations in existing local SQLite. No automatic deletion is added. Existing backups may contain observation history. Protect the application data directory and CSV files. Loopback and Origin checks are local access boundaries without individual user authentication. The collector does not scan remote devices, inspect traffic contents, request additional privileges or take remediation actions.
