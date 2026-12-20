# Phase 24 · Synthetic detection rules

Version 1 applies only to validated Phase 23 simulation events. Thresholds are educational choices within the [scenario catalog](SECURITY_SCENARIO_CATALOG.md). They are neither calibrated baselines nor evidence of an actual compromise. Each comparison uses one synthetic record, without a time window.

| Rule ID | Scenario | Required category | Metric | Allowed integer range | Match at or above |
|---|---|---|---|---|---:|
| NG-001 | authentication | Authentication anomaly | rejected_sign_ins | 5–15 | 8 |
| NG-002 | malware | Malware indicator | flagged_items | 1–3 | 1 |
| NG-003 | network | Abnormal network activity | concurrent_connections | 150–300 | 220 |
| NG-004 | policy | Access policy violation | policy_denials | 1–5 | 2 |
| NG-005 | configuration | Unexpected configuration change | changed_fields | 1–4 | 1 |
| NG-006 | resource | Resource utilization anomaly | cpu_percent | 90–100 | 95 |
| NG-007 | outbound | Outbound traffic anomaly | outbound_mib | 200–500 | 350 |

## Evidence and decisions

The stored event must have source simulation and reference an eligible Phase 20 virtual device. The engine expects one linked security_evidence row with the same device and source. It checks the JSON boolean synthetic=true, scenario_id, UUID session_id, sequence 1–10, metric and integer value. Extra fields, category or metric mismatch, non-catalog values, and invalid or ineligible targets cannot produce alerts. Evidence provenance relies on the local database and validated application writer. It is not a cryptographic attestation.

| Outcome | Meaning |
|---|---|
| matched | Enabled registered rule, matching scenario and valid value meeting the inclusive threshold. One review alert |
| benign | Normal benign activity with routine_operations in 1–10. No alert |
| ambiguous | Missing or multiple evidence rows, or a valid observation below its threshold. No alert |
| invalid | Invalid record, unknown or currently ineligible device, malformed payload or inconsistent catalog fields. No alert |
| disabled | Applicable definition missing, disabled, draft or inconsistent with the code registry. No alert |

NG-006 reports only an educational review condition. No real CPU, RAM, utilization or resource warning is consumed. NG-003 and NG-007 similarly use synthetic counts or volume only. All alerts have unclassified risk and leave device assessment unassessed. The mandatory legacy severity field uses low as a fixed placeholder. No incident, response action or risk score is generated.

## Rule lifecycle

security_rules stores ID, name, source, creation time and status. security_rule_definitions supplies the registered category, version and description. Startup inserts missing built-ins and preserves existing rows, including disabled statuses. No rule editing API is exposed. A change of threshold should receive a reviewed definition migration and version increment. Processing is final for a given event, including disabled and ambiguous outcomes. Enabling a rule later affects pending and future events only.
