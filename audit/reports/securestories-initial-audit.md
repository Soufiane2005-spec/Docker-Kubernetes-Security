# SecureStories - Rapport d'audit initial

## 1. Objectif

Ce rapport présente les résultats de l'audit de sécurité de 
l'infrastructure Docker et Kubernetes de SecureStories avant
la phase de durcissement.

Date : 31 décembre 2026

## 2. Environnement technique

- Application : SecureStories
- Frontend : HTML, CSS, JavaScript et Nginx
- Backend : Python, Flask et Gunicorn
- Base de données : PostgreSQL 16
- Conteneurisation : Docker
- Orchestration : Kubernetes avec Minikube
- Outil d'audit : Trivy 0.77.0
- Namespace : securestories

## 3. Audit des images Docker

Le scan des images porte sur les vulnérabilités HIGH et CRITICAL.

| Image | HIGH | CRITICAL | Total |
|---|---:|---:|---:|
| Backend | 54 | 0 | 54 |
| Frontend | 9 | 0 | 9 |
| PostgreSQL | 32 | 1 | 33 |
| Total | 95 | 1 | 96 |

Trivy renseigne un correctif disponible pour 42 occurrences.
Pour les 54 restantes, aucun correctif n'est renseigné.

### Vulnérabilité critique

- Identifiant : CVE-2025-68121
- Composant : Go standard library
- Binaire : /usr/local/bin/gosu
- Version installée : 1.24.6
- Versions corrigées : 1.24.13, 1.25.7, 1.26.0-rc.3
- Risque : validation incorrecte des certificats TLS
- Exploitabilité dans SecureStories : non vérifiée

Référence :
https://pkg.go.dev/vuln/GO-2026-4337

## 4. Audit des Dockerfiles

Quatre mauvaises configurations ont été détectées :

- Utilisation de l'utilisateur root : HIGH (2)
- Absence de HEALTHCHECK : LOW (2)

Recommandations :

- Utiliser des utilisateurs non-root.
- Ajouter des contrôles de santé.
- Réduire la surface d'attaque des images.

## 5. Audit des manifestes Kubernetes

| Criticité | Nombre |
|---|---:|
| HIGH | 12 |
| MEDIUM | 13 |
| LOW | 40 |
| Total | 65 |

Principales mauvaises configurations :

- Exécution des conteneurs en root.
- SecurityContext insuffisant.
- Système de fichiers racine modifiable.
- Élévation de privilèges autorisée.
- Capabilities non restreintes.
- Absence de profil Seccomp explicite.
- Absence de limites CPU et mémoire.

## 6. Audit RBAC

Les quatre Pods utilisent le ServiceAccount default.

Les tests effectués montrent que la lecture des secrets,
la création des Pods et la suppression des Deployments
sont refusées pour cette identité.

Cependant, les tokens ServiceAccount sont automatiquement
montés dans les quatre Pods.

Recommandations :

- Créer des ServiceAccounts dédiés.
- Désactiver le montage automatique des tokens inutiles.
- Appliquer le principe du moindre privilège.

## 7. Audit réseau

Aucune NetworkPolicy n'est configurée dans le namespace
securestories.

| Communication | Résultat |
|---|---|
| Frontend vers Backend | Autorisée |
| Backend vers PostgreSQL | Autorisée |
| Frontend vers PostgreSQL | Autorisée |

L'accès TCP direct du frontend à PostgreSQL est inutile.

Recommandations :

- Vérifier la compatibilité du CNI avec les NetworkPolicies.
- Appliquer une politique Default Deny.
- Autoriser uniquement les communications nécessaires.
- Bloquer l'accès direct du frontend à PostgreSQL.

## 8. Audit des secrets

Les informations sensibles sont référencées depuis
le Secret Kubernetes securestories-secrets.

- DATABASE_URL : Secret Kubernetes.
- POSTGRES_PASSWORD : Secret Kubernetes.
- SECRET_KEY : Secret Kubernetes.
- Fichier .env : ignoré et non suivi par Git.

Recommandations :

- Vérifier le chiffrement des secrets au repos.
- Limiter les permissions d'accès aux secrets.
- Prévoir une procédure de rotation.

## 9. Synthèse des résultats

| Audit | CRITICAL | HIGH | MEDIUM | LOW | Total |
|---|---:|---:|---:|---:|---:|
| Images Docker | 1 | 95 | 0 | 0 | 96 |
| Dockerfiles | 0 | 2 | 0 | 2 | 4 |
| Kubernetes | 0 | 12 | 13 | 40 | 65 |
| Total | 1 | 109 | 13 | 42 | 165 |

Ces chiffres représentent des occurrences de vulnérabilités
et de mauvaises configurations, pas des CVE uniques.

## 10. Plan de remédiation

| Action | Priorité |
|---|---|
| Corriger la vulnérabilité critique de PostgreSQL | Critique |
| Mettre à jour les images et dépendances | Haute |
| Utiliser des conteneurs non-root | Haute |
| Configurer les SecurityContexts | Haute |
| Mettre en place les NetworkPolicies | Haute |
| Configurer les ServiceAccounts et RBAC | Haute |
| Renforcer la gestion des secrets | Haute |
| Configurer les limites de ressources | Moyenne |
| Configurer Falco | Haute |

## 11. Preuves d'audit

Les résultats JSON, les informations du cluster et les
manifestes Kubernetes initiaux sont conservés dans :

audit/scans/before/securestories/

## 12. Conclusion

L'infrastructure SecureStories est fonctionnelle, mais
présente plusieurs vulnérabilités et mauvaises configurations.

La prochaine phase consiste à durcir l'infrastructure,
renforcer l'isolation des composants et mettre en place
la détection des menaces avec Falco.

Un second audit permettra de mesurer les améliorations
obtenues après le durcissement.