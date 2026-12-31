# SecureStories — Docker & Kubernetes Security

SecureStories is a containerized story management application
used to demonstrate infrastructure security, vulnerability
assessment, Kubernetes hardening and runtime threat detection.

## Project Overview

This project follows four main stages:

1. Deploy a functional baseline infrastructure.
2. Perform an initial security assessment with Trivy.
3. Harden Docker images and Kubernetes workloads.
4. Validate security improvements and detect runtime threats with Falco.

## Architecture

```mermaid
flowchart TD
    U[User] --> F[Nginx Frontend]
    F --> B[Flask Backend]
    B --> P[PostgreSQL]
    P --> V[Persistent Volume]
    T[Trivy] -.-> F
    T -.-> B
    T -.-> P
    C[Calico] -.-> F
    C -.-> B
    C -.-> P
    M[Falco] -.-> F
    M -.-> B
    M -.-> P
```

## Technologies

- Docker and Docker Compose
- Kubernetes and Minikube
- Python, Flask and Gunicorn
- Nginx, HTML, CSS and JavaScript
- PostgreSQL
- Trivy
- Calico
- Falco
- Helm

## Security Features

- Non-root containers
- Minimal container images
- Read-only root filesystems
- Restricted Linux capabilities
- Seccomp RuntimeDefault
- Dedicated Kubernetes ServiceAccounts
- Disabled automatic token mounting
- Kubernetes Secrets
- Network segmentation with Calico
- Pod Security Admission restricted
- PostgreSQL SCRAM-SHA-256 authentication
- Runtime detection with Falco
- Custom Falco security rules

## Security Results

| Assessment | Before | After |
|---|---:|---:|
| Docker image HIGH/CRITICAL findings | 96 | 0 |
| Application Dockerfile misconfigurations | 4 | 0 |
| Kubernetes misconfigurations | 65 | 2 |
| Total | 165 | 2 |

Overall reduction: 98.79% of detected findings.

The remaining two LOW findings relate to the native PostgreSQL
UID and GID (70).

These results reflect the tested scope and the available
Trivy vulnerability database. They do not guarantee
the complete absence of security vulnerabilities.

## Runtime Detection

Falco successfully detected:

- An interactive shell in the frontend container.
- A noninteractive shell in the backend container using a
  custom SecureStories rule.

Both alerts were recorded in JSON format.

## Project Structure

```text
Docker-Kubernetes-Security/
├── infrastructure/
│   ├── app/
│   ├── kubernetes/
│   └── docker-compose.yml
├── audit/
│   ├── scripts/
│   ├── scans/
│   │   ├── before/
│   │   └── after/
│   └── reports/
├── hardening/
│   ├── docker/
│   └── kubernetes/
├── monitoring/
│   └── falco/
├── docs/
└── README.md
```

## Installation

Requirements:

- Docker Desktop
- kubectl
- Minikube
- Trivy
- Helm
- PowerShell

Deployment instructions:

- [Baseline installation](INSTALLATION.md)
- [Hardened deployment](docs/hardening/deployment.md)

## Security Reports

- [Initial audit](audit/reports/securestories-initial-audit.md)
- [Final audit](audit/reports/securestories-final-audit.md)

Raw scan results, security tests and Falco alerts are
available in the audit directory.

## Team Contributions

- B: Infrastructure and application deployment.
- E: Security assessment and before/after validation.
- Z: Infrastructure hardening and runtime threat detection.

The SecureStories integration adapts the security configurations
developed by Soufiane for the group project.

## Limitations

This project is an academic security laboratory.
Additional measures are required before production deployment,
including HTTPS, secret rotation and verification of encryption
at rest.

## Academic Project

ENSA Khouribga

Computer Engineering — Security, Cloud & Software Engineering

Subject 9 — Docker and Kubernetes Infrastructure Security