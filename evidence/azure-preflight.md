# Azure deployment preflight

Date 2026-12-23. Base revision 2620955 plus the deployment changes in this working tree.

| Check | Observation | Status |
|---|---|---|
| Offer and spending limit | User supplied Cloud Shell REST output `AzureForStudents_2018-01-01`, `On` | User-confirmed |
| Cost model | `node tools/azure-plan.mjs estimate 100` gives $65.18 subtotal, $13.04 contingency, $78.22 total and $21.78 remaining | Local calculation |
| Cost and template tests | `node --test tests/azure-plan.test.mjs` passed 3 tests; example parameters were rejected as intended | Local pass |
| Build and unit tests | `npm run build` passed. Final `npm test` passed 24 TypeScript tests and 3 Azure planning tests | Local pass |
| Compose rehearsal | Built Linux images, started isolated PostgreSQL, Redis, two web replicas, simulator, worker and frontend. Dependency health passed; demo advanced from seq 3 to 6 across replicas. Removed only the isolated test stack and its volumes and image tags. | Local pass |
| Traffic sample | Local WebSocket, 12 seconds, 5 ball messages totaling 1,909 bytes and 5 commentary messages totaling 439 bytes | Sample only |
| Local database size | 75,372,223 bytes with 37,522 balls and 38,727 jobs. This is one local snapshot. | Sample only |
| Azure validation | No deployment, what-if, quota or region validation was run. The template is structurally checked locally. | Pending authorization |
| Public verification | No public URL, TLS certificate, WSS load, real device push or hosted provider checks were run. The rehearsal disabled AI and omitted Caddy. | Pending deployment |

The estimate assumes $100 remaining credit, 50 continuously connected clients, 1,000 bytes per delivery including commentary, 25% traffic overhead and $0.12/GB without free egress. The 20% contingency covers unquoted transactions, backups and taxes. See [the runbook](../ops/azure/README.md) for limitations and actions if the available credit differs.
