# SecureStories Hardened Deployment

## 1. Build the hardened images

Run from the repository root.

```powershell
docker build -f hardening/docker/backend/Dockerfile -t securestories-backend:hardened infrastructure/app/backend

docker build --build-context frontend-config=hardening/docker/frontend -f hardening/docker/frontend/Dockerfile -t securestories-frontend:hardened infrastructure/app/frontend

docker build -t securestories-postgres:hardened hardening/docker/postgres
```

## 2. Generate local secrets

Run these commands in PowerShell:

```powershell
function New-RandomSecret {
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $bytes = New-Object byte[] 32
    $rng.GetBytes($bytes)
    $rng.Dispose()
    [BitConverter]::ToString($bytes).Replace("-", "").ToLower()
}

if (-not (Test-Path "hardening/docker/.env")) {
    @(
        "POSTGRES_PASSWORD=$(New-RandomSecret)"
        "SECRET_KEY=$(New-RandomSecret)"
    ) | Set-Content hardening/docker/.env -Encoding ascii
}
```

Never commit the .env file.

## 3. Docker Compose deployment

```powershell
docker compose -f hardening/docker/docker-compose.yml --env-file hardening/docker/.env up -d --no-build
```

Create the administrator:

```powershell
docker compose -f hardening/docker/docker-compose.yml --env-file hardening/docker/.env exec backend python create_user.py admin admin
```

Open http://localhost:8089.

## 4. Kubernetes deployment

Stop unused local environments if additional resources are needed.

Create the hardened cluster:

```powershell
minikube start -p securestories-hardened --driver=docker --container-runtime=containerd --kubernetes-version=v1.37.0 --cni=calico --cpus=2 --memory=4096
```

Wait for Calico to become available:

```powershell
kubectl --context securestories-hardened rollout status daemonset/calico-node -n kube-system --timeout=600s
```

Load the hardened images:

```powershell
minikube -p securestories-hardened image load securestories-backend:hardened

minikube -p securestories-hardened image load securestories-frontend:hardened

minikube -p securestories-hardened image load securestories-postgres:hardened
```

## 5. Namespace and ConfigMaps

```powershell
kubectl --context securestories-hardened apply -f hardening/kubernetes/namespace.yaml

kubectl --context securestories-hardened apply -f hardening/kubernetes/configmap.yaml

kubectl --context securestories-hardened create configmap postgres-init `
    --from-file=01-stories.sql=infrastructure/app/database/init.sql `
    --from-file=02-users.sql=infrastructure/app/database/02-users.sql `
    -n securestories
```

## 6. Create Kubernetes Secrets

Run once for a fresh deployment.
Do not regenerate existing secrets without a rotation procedure.

```powershell
$dbPassword = New-RandomSecret
$secretKey = New-RandomSecret

$secrets = @(
    @{
        name = "postgres-credentials"
        values = @{
            POSTGRES_PASSWORD = $dbPassword
        }
    },
    @{
        name = "database-connection"
        values = @{
            DATABASE_URL = "postgresql://securestories:$dbPassword@postgres:5432/securestories"
        }
    },
    @{
        name = "backend-secret"
        values = @{
            SECRET_KEY = $secretKey
        }
    }
)

foreach ($secret in $secrets) {
    @{
        apiVersion = "v1"
        kind = "Secret"
        metadata = @{
            name = $secret.name
            namespace = "securestories"
        }
        type = "Opaque"
        stringData = $secret.values
    } | ConvertTo-Json -Depth 5 |
        kubectl --context securestories-hardened create -f -
}

Remove-Variable dbPassword, secretKey, secrets, secret
```

## 7. Deploy the workloads

```powershell
kubectl --context securestories-hardened apply -f hardening/kubernetes/rbac.yaml

kubectl --context securestories-hardened apply -f hardening/kubernetes/postgres.yaml

kubectl --context securestories-hardened rollout status statefulset/postgres -n securestories --timeout=300s

kubectl --context securestories-hardened apply -f hardening/kubernetes/migration-job.yaml

kubectl --context securestories-hardened wait --for=condition=complete job/securestories-migrate -n securestories --timeout=300s

kubectl --context securestories-hardened apply -f hardening/kubernetes/backend.yaml

kubectl --context securestories-hardened rollout status deployment/backend -n securestories --timeout=180s

kubectl --context securestories-hardened apply -f hardening/kubernetes/frontend.yaml

kubectl --context securestories-hardened rollout status deployment/frontend -n securestories --timeout=180s

kubectl --context securestories-hardened apply -f hardening/kubernetes/network-policies.yaml
```

## 8. Install Falco

```powershell
helm repo add falcosecurity https://falcosecurity.github.io/charts

helm repo update

kubectl --context securestories-hardened create namespace falco

kubectl --context securestories-hardened label namespace falco pod-security.kubernetes.io/enforce=privileged --overwrite

helm upgrade --install falco falcosecurity/falco `
    --kube-context securestories-hardened `
    --namespace falco `
    --version 9.2.2 `
    -f monitoring/falco/values.yaml `
    --wait `
    --timeout 10m
```

Falco requires a compatible Linux kernel and eBPF environment.

## 9. Access SecureStories

Create the administrator:

```powershell
kubectl --context securestories-hardened exec -it deployment/backend -n securestories -- python create_user.py admin admin
```

Start port forwarding:

```powershell
kubectl --context securestories-hardened port-forward -n securestories svc/frontend 8090:80
```

Keep this terminal open.

Open http://localhost:8090.

## 10. Stop the environment

Stop port forwarding with Ctrl+C.

```powershell
minikube stop -p securestories-hardened
```

Stop Docker Compose:

```powershell
docker compose -f hardening/docker/docker-compose.yml --env-file hardening/docker/.env stop
```

Persistent data is retained.

## Notes

These instructions reproduce the tested deployment procedure.
Image tags and vulnerability databases can change over time,
so future scan results may differ from the recorded results.

This deployment is intended for local academic testing.