# SecureKube — Integration Test Plan

## 1. Objective

Verify that the Frontend, Backend and PostgreSQL services communicate correctly in Docker and Kubernetes.

## 2. Docker Integration Tests

| Test | Expected result |
|---|---|
| Open frontend | HTTP 200 |
| Frontend to backend | API responds successfully |
| Backend health | `{"status":"healthy"}` |
| Backend to PostgreSQL | Database connected |
| PostgreSQL health | Healthy |
| Persistent database volume | Data survives container restart |
| Database persistence after restart | Test record successfully recovered |

## 3. Kubernetes Integration Tests

| Test | Expected result |
|---|---|
| Frontend Deployment | Pods Running |
| Backend Deployment | Pods Running |
| PostgreSQL Deployment | Pod Running |
| Kubernetes Services | Correct endpoints |
| Frontend to backend | Successful API request |
| Backend to PostgreSQL | Successful database connection |
| Readiness probes | Pods become Ready |
| Liveness probes | Unhealthy containers restarted |
| PVC | Persistent volume Bound |

## 4. Security Integration Tests

- Verify backend runs as non-root.
- Verify Kubernetes Secrets are used for database credentials.
- Verify NetworkPolicies restrict unauthorized communication.
- Verify RBAC follows least privilege.
- Verify Falco detects suspicious runtime activity.
- Verify containers have appropriate security contexts.

## 5. Final Acceptance Criteria

The system is considered integrated when:

- All application components are operational.
- Frontend, backend and database communicate correctly.
- Persistent storage works.
- Kubernetes health probes work.
- Security controls are enforced.
- Monitoring and runtime detection are operational.
- PostgreSQL data survives container restart.