\# Docker and Kubernetes Security Audit



\*\*Author:\*\* Mohamed El-Idrysy  

\*\*Date:\*\* 30/12/2026  

\*\*Phase:\*\* Initial security audit



\## 1. Objective



Identify vulnerabilities and security misconfigurations in a local Docker and Kubernetes test environment before hardening.



\## 2. Environment



\- Docker 29.9.3

\- Kubernetes 1.37.0

\- Minikube 1.39.0

\- Trivy 0.77.0

\- Image: nginx:1.25

\- Namespace: security-lab



\## 3. Docker Image Audit



| Severity | Findings |

|---|---:|

| Critical | 21 |

| High | 227 |

| Total | 248 |



The image contains outdated packages with known vulnerabilities. Updating the base image and reducing unnecessary dependencies are recommended.



\## 4. Kubernetes Configuration Audit



| ID | Finding | Severity |

|---|---|---|

| KSV-0014 | Writable root filesystem | HIGH |

| KSV-0118 | Default container security context | HIGH |

| KSV-0118 | Default workload security context | HIGH |



\## 5. RBAC Audit



| Permission | Result |

|---|---|

| Read secrets | Denied |

| Create pods | Denied |

| Delete deployments | Denied |



No excessive permissions were identified among the tested permissions. However, the application uses the default ServiceAccount.



\## 6. Network Audit



\- No NetworkPolicies configured.

\- No Service or Ingress configured.

\- Kindnet networking plugin detected.

\- NetworkPolicy enforcement must be verified.



\## 7. Secrets Audit



\- No Kubernetes Secrets found.

\- No explicit environment variables configured.

\- Automatic ServiceAccount token volume detected.

\- Secure secret storage has not been evaluated.



\## 8. Security Recommendations



\- Use an updated and minimal Docker image.

\- Run containers as a non-root user.

\- Enable a read-only root filesystem.

\- Disable privilege escalation.

\- Drop unnecessary Linux capabilities.

\- Configure CPU and memory limits.

\- Create a dedicated ServiceAccount.

\- Disable automatic token mounting.

\- Implement and test NetworkPolicies.

\- Configure secure secrets management.

\- Implement runtime threat detection with Falco.



\## 9. Conclusion



The initial audit identified 248 high and critical vulnerability findings and three high-severity Kubernetes misconfigurations.



These results establish a baseline for the hardening phase. The audit must be repeated on the complete project infrastructure before and after hardening to measure security improvements.

