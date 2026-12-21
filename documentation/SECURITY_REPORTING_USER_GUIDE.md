# Security reporting guide

1. Open [Security Analytics and Reports](http://localhost:5173/?mode=security&tab=analytics) in Security Operations. Select Simulation or Real local. A mixed SOC view defaults to simulation here.
2. Choose the last 24 hours, 7, 30 or 90 days. For custom dates select both dates in UTC. The final calendar day is included. The maximum is 366 days.
3. Narrow by severity, security category, stable device ID, faculty or zone and incident status. Changing source clears device, category and zone. The filters apply to charts and downloads. Refresh to move the rolling window forward.
4. Expand Interval counts for accessible UTC values. Review the alert and rule distributions, ranked devices, case outcomes and recent virtual responses. Unavailable means the measurement cannot be supported by the selected data.
5. In Report Center expand Preview columns. Choose CSV beside the desired report. Zero matches produce a column header without data rows. The executive summary contains one aggregate row. Narrow the range if more than 5,000 records match. Use Print executive summary to open the browser print dialog.
6. If reading or exporting fails, check that the local backend is running and use Refresh or Retry. Use the dashboard to download reports so local Origin checks can run.

## Report fields

| Report | Included information |
|---|---|
| Events | Event ID and time, device, zone, category, evaluation outcome and evidence ID |
| Alerts | Alert ID and time, status, severity, score, device, zone, category, linked event, evidence, case, rule and model references |
| Device risk | Device ID, zone, active alert count, peak score and classification |
| Incident investigation | Case ID, creation time, current status and severity, matching devices, latest resolution and durations |
| Virtual response | Action ID, timestamp, actual target, alert and case references, state change, outcome and audit ID |
| Executive summary | Totals, resolution counts, measured case count, duration averages and response totals |

Each data row also includes UTC generation time and the source and filter values. Blank measured values indicate missing information. Import identifiers as text in spreadsheet applications.
