# Docker Image Hardening

## 1. Objectif

L'objectif de cette étape est de réduire la surface d'attaque des images Docker en appliquant des bonnes pratiques de sécurité.

Deux images ont été créées afin de comparer une configuration vulnérable avec une configuration renforcée.

## 2. Image Docker vulnérable

Fichier : `hardening/docker/Dockerfile.vulnerable`

Cette image utilise Alpine Linux et installe curl sans définir d'utilisateur spécifique.

En l'absence de directive `USER`, le conteneur s'exécute par défaut avec les privilèges root.

### Vérification

Commande :

```cmd
docker exec vulnerable-demo id
```

Résultat observé :

```text
uid=0(root) gid=0(root)
```

Ce résultat confirme que le processus s'exécute avec les privilèges root.

## 3. Image Docker sécurisée

Fichier : `hardening/docker/Dockerfile.secure`

Les mesures appliquées sont :

- Utilisation d'une version récente d'Alpine Linux.
- Mise à jour des paquets installés.
- Installation de curl sans conserver le cache APK.
- Création d'un utilisateur non privilégié `appuser`.
- Exécution du processus avec la directive `USER appuser`.

### Analyse des vulnérabilités

L'image a été analysée avec Trivy :

```cmd
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest --timeout 30m image --image-src docker securekube-hardened
```

Résultat observé :

```text
securekube-hardened (alpine 3.25.1)
Total vulnerabilities: 0
```

Aucune vulnérabilité n'a été détectée par Trivy dans les composants analysés au moment du scan.

## 4. Renforcement au runtime

Un conteneur de validation a été lancé avec plusieurs restrictions :

```cmd
docker run -d --name secure-final-325 --read-only --cap-drop ALL --security-opt no-new-privileges:true --memory 128m --cpus 0.5 securekube-hardened
```

Mesures appliquées :

| Paramètre | Protection |
|---|---|
| `--read-only` | Empêche l'écriture dans le système de fichiers racine |
| `--cap-drop ALL` | Supprime toutes les Linux capabilities |
| `no-new-privileges:true` | Empêche l'acquisition de privilèges supplémentaires |
| `--memory 128m` | Limite la mémoire à 128 Mio |
| `--cpus 0.5` | Limite le CPU à 0,5 cœur |

### Vérification

Commande :

```cmd
docker inspect secure-final-325 --format "User={{.Config.User}} Readonly={{.HostConfig.ReadonlyRootfs}} CapDrop={{json .HostConfig.CapDrop}} SecurityOpt={{json .HostConfig.SecurityOpt}} Memory={{.HostConfig.Memory}} NanoCPUs={{.HostConfig.NanoCpus}}"
```

Résultat observé :

```text
User=appuser
Readonly=true
CapDrop=["ALL"]
SecurityOpt=["no-new-privileges:true"]
Memory=134217728
NanoCPUs=500000000
```

Toutes les restrictions configurées ont été confirmées par Docker Inspect.

## 5. Conclusion

Le durcissement Docker a permis de réduire les privilèges du conteneur, de limiter ses ressources et de renforcer son système de fichiers.

Le scan Trivy n'a détecté aucune vulnérabilité dans l'image analysée. Ce résultat représente l'état de l'image au moment du scan et ne constitue pas une garantie d'absence absolue de vulnérabilités.