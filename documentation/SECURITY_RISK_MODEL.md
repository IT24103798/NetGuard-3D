# Security risk model · edu-1.0

The score is an educational review priority for a Phase 24 synthetic alert. It estimates neither compromise probability nor device safety. No host CPU, RAM, network telemetry, resource notice or availability flag is scored. Only matching simulation records are eligible.

## Calculation

All four inputs are strict integers from 0 through 100. The weights are nonnegative integer percentages totaling 100. The backend rejects extra, missing, non-integer and out-of-range inputs. Change the deployment defaults in backend/security/risk_engine.py using Weights and bump VERSION before deploying changed assumptions. calculate also accepts a validated alternate Weights object. The API accepts no client-supplied points or weights.

| Input | Default weight | Derivation |
|---|---:|---|
| Indicator severity | 40% | Fixed teaching priority by rule, independent of the legacy alert severity |
| Evidence strength | 25% | Position of the validated observation between the rule threshold and scenario maximum |
| Device importance | 20% | Role from the eligible Phase 20 virtual inventory |
| Related event frequency | 15% | Distinct previous matching simulation sessions on the same device and rule in 24 hours |

For input value v and percentage w, the contribution is v × w / 100 points. Add the four products before dividing. Round the final total half up using integer arithmetic. The bounds and weight sum guarantee a result in 0–100.

### Indicator and evidence

| Rule | Indicator | Metric | Inclusive threshold | Maximum |
|---|---:|---|---:|---:|
| NG-001 | 65 | rejected_sign_ins | 8 | 15 |
| NG-002 | 95 | flagged_items | 1 | 3 |
| NG-003 | 45 | concurrent_connections | 220 | 300 |
| NG-004 | 60 | policy_denials | 2 | 5 |
| NG-005 | 75 | changed_fields | 1 | 4 |
| NG-006 | 15 | cpu_percent | 95 | 100 |
| NG-007 | 70 | outbound_mib | 350 | 500 |

These choices prioritize the fictional file indicator and configuration changes above nonspecific load observations. They are uncalibrated educational assumptions. Evidence strength = 50 + round-half-up(50 × (observation − threshold) / (maximum − threshold)). It ranges from 50 for a validated threshold match to 100 at the catalog maximum. It describes magnitude within a model, not independent corroboration. No minimum points are granted when evidence is missing.

The alert must link to its original simulation event, matching evaluation, registered rule ID and version, category and exactly one associated evidence record. Strict Phase 23 validation requires the synthetic boolean, scenario, session UUID, sequence, expected metric and valid integer observation. Missing or inconsistent evidence, unavailable device importance or incompatible rule versions produce a saved unclassified result with a reason, null score and null factors.

### Device and frequency

| Virtual device type | Importance |
|---|---:|
| Firewall | 100 |
| Router | 95 |
| Server | 90 |
| Switch | 80 |
| Access Point | 60 |
| Workstation | 35 |

Shared infrastructure receives higher priority because it serves more endpoints. The inventory uses stable IDs and excludes grouped, disabled and unknown devices. Eligibility at evaluation time does not assert current reachability.

Frequency = 25 × min(4, distinct qualifying previous sessions). The window starts 24 hours before the event, inclusive, and ends at the event time, exclusive. The source, device, category, rule, scenario and metric must agree. Only earlier matched observations with valid linked evidence count. One batch uses one session ID. All records from the current session are excluded. A single previous session adds at most 3.75 weighted points regardless of batch size. A previously resolved observation can still contribute historical context within this window. Resolved alerts never participate in the active maximum.

## Classification

| Score | Severity |
|---|---|
| null | unclassified |
| 0 | none · no active scored risk |
| 1–29 | low |
| 30–59 | medium |
| 60–79 | high |
| 80–100 | critical |

The highest scored active or acknowledged alert determines device priority. No outstanding alerts yields zero with severity none. Only unclassified outstanding alerts yields null. A mixed group reports its scored maximum and a separate unclassified count. Device and source are grouped together. Neither zero nor an empty list verifies security.

## Worked examples

These illustrative values are independent of the live database.

| Synthetic case | Indicator | Evidence | Device | Frequency | Contributions in points | Result |
|---|---:|---:|---:|---:|---|---|
| Workstation, NG-006 at 96% CPU, no prior session | 15 | 60 | 35 | 0 | 6 + 15 + 7 + 0 | 28 low |
| Workstation, NG-002 with two flagged items, no prior session | 95 | 75 | 35 | 0 | 38 + 18.75 + 7 + 0 | 64 high |
| Server, NG-002 with three flagged items, no prior session | 95 | 100 | 90 | 0 | 38 + 25 + 18 + 0 | 81 critical |
| Alert missing linked evidence | — | — | — | — | unavailable | unclassified |

The same workstation with active scores 28 and 64 has priority 64. Resolving the higher alert leaves 28. Neither produces an incident or a confirmed compromise claim.
