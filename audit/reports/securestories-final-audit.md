# SecureStories - Rapport final de sécurité

## 1. Présentation

Projet : Sécurisation d'une infrastructure Docker/Kubernetes
Sujet : 9

Application : SecureStories

Objectif : réaliser un audit initial, durcir l'infrastructure,
mettre en place une détection des comportements suspects
et mesurer les améliorations avant et après sécurisation.

## 2. Environnement

- Frontend : Nginx, HTML, CSS et JavaScript
- Backend : Python, Flask et Gunicorn
- Base de données : PostgreSQL 16
- Conteneurisation : Docker
- Orchestration : Kubernetes avec Minikube
- Segmentation réseau : Calico
- Audit statique : Trivy 0.77.0
- Détection runtime : Falco 0.45.2
- Gestion des déploiements : Helm 4.3.3

## 3. Méthodologie

Deux environnements indépendants ont été utilisés :

- minikube : infrastructure initiale avec Kindnet.
- securestories-hardened : infrastructure sécurisée avec Calico.

Les images baseline et hardened ont été conservées
séparément pour permettre une comparaison.

Les informations enregistrées sur les bases Trivy sont
identiques avant et après les scans.

## 4. Résultats des images Docker

Les scans portent sur les vulnérabilités HIGH et CRITICAL.

| Image | Avant | Après | Réduction |
|---|---:|---:|---:|
| Backend | 54 | 0 | 100 % |
| Frontend | 9 | 0 | 100 % |
| PostgreSQL | 33 | 0 | 100 % |
| Total | 96 | 0 | 100 % |

Les résultats correspondent aux vulnérabilités détectées
par Trivy dans les conditions de nos scans.

### Taille des images

| Image | Baseline | Hardened |
|---|---:|---:|
| Backend | 220 MB | 111 MB |
| Frontend | 103 MB | 107 MB |
| PostgreSQL | 435 MB | 441 MB |

Le backend présente une réduction de taille de 49,5 %.

Les trois images sécurisées exécutent les processus avec
des utilisateurs non-root et possèdent un HEALTHCHECK.

La vulnérabilité critique CVE-2025-68121 associée au binaire
gosu n'est plus détectée dans l'image PostgreSQL sécurisée.

## 5. Résultats du durcissement Kubernetes

| Indicateur | Avant | Après |
|---|---:|---:|
| Mauvaises configurations | 65 | 2 |
| ServiceAccounts dédiés | 0 | 4 |
| Tokens automatiquement montés | 4 | 0 |
| NetworkPolicies | 0 | 6 |

Mesures appliquées :

- Exécution non-root.
- ServiceAccounts dédiés.
- Désactivation des tokens inutiles.
- Suppression des capabilities.
- Interdiction de l'élévation de privilèges.
- Systèmes de fichiers racine en lecture seule.
- Profil Seccomp RuntimeDefault.
- Limites et demandes CPU et mémoire.
- Pod Security Admission avec le niveau restricted.
- Séparation des Secrets.
- Authentification PostgreSQL SCRAM-SHA-256.

La création d'un Pod non conforme a été refusée par
Pod Security Admission lors d'un test dry-run.

## 6. Validation de la segmentation réseau

| Communication | Avant | Après |
|---|---|---|
| Frontend vers Backend | Autorisée | Autorisée |
| Backend vers PostgreSQL | Autorisée | Autorisée |
| Frontend vers PostgreSQL | Autorisée | Bloquée |

Les politiques réseau ont été testées avant et après
leur application dans le cluster Calico.

Les communications légitimes restent fonctionnelles.

## 7. Détection des menaces avec Falco

Falco a été déployé dans un namespace dédié avec Helm.

Configuration :

- Falco : 0.45.2
- Chart : 9.2.2
- Driver : Modern eBPF
- Source : syscall
- Format : JSON

### Scénarios de détection

| Scénario | Règle | Priorité | Résultat |
|---|---|---|---|
| Shell interactif frontend | Terminal shell in container | NOTICE | Détecté |
| Shell non interactif backend | SecureStories Noninteractive Shell | WARNING | Détecté |

Les alertes contiennent le contexte du conteneur,
du processus et du namespace Kubernetes.

Technique MITRE ATT&CK associée : T1059.

Falco détecte les événements. Il ne constitue pas,
dans notre configuration, un mécanisme de blocage automatique.

## 8. Tests fonctionnels

| Test | Résultat |
|---|---|
| Démarrage Docker sécurisé | Validé |
| Déploiement Kubernetes sécurisé | Validé |
| Healthchecks et probes | Validés |
| Communication frontend/backend | Validée |
| Communication backend/PostgreSQL | Validée |
| Authentification administrateur | Validée |
| Inscription utilisateur simple | Validée |
| Lecture des histoires | Validée |
| Création par un administrateur | Validée |
| Publication interdite à un utilisateur | HTTP 403 |
| Persistance après recréation du Pod | Validée |
| Segmentation réseau | Validée |
| Détection Falco | Validée |

## 9. Comparaison globale

| Criticité | Avant | Après |
|---|---:|---:|
| CRITICAL | 1 | 0 |
| HIGH | 109 | 0 |
| MEDIUM | 13 | 0 |
| LOW | 42 | 2 |
| Total | 165 | 2 |

Réduction globale des occurrences détectées : 98,79 %.

Cette comparaison inclut les vulnérabilités des images
et les mauvaises configurations des manifestes et
Dockerfiles applicatifs.

Le Dockerfile PostgreSQL ajouté après durcissement
a également été scanné et ne présente aucun problème
détecté.

## 10. Risques résiduels et limites

Deux alertes LOW sont conservées :

- KSV-0020 : UID inférieur ou égal à 10000.
- KSV-0021 : GID inférieur ou égal à 10000.

Elles concernent l'utilisateur PostgreSQL natif,
qui possède un UID et un GID de 70.

Cette exception est conservée pour maintenir la
compatibilité avec les permissions PostgreSQL.
Le processus reste non-root.

Autres limites :

- Trivy a signalé un avertissement concernant Alpine 3.25.
- Les scans ne garantissent pas l'absence de vulnérabilités.
- HTTPS n'est pas configuré dans ce laboratoire local.
- Le chiffrement des Secrets dans etcd reste à vérifier.
- La rotation des secrets reste à mettre en place.
- Un compte PostgreSQL applicatif non-superutilisateur
  dédié serait une amélioration supplémentaire.
- Falco nécessite des permissions système spécifiques.
- L'environnement est destiné à un laboratoire académique,
  et non à une mise en production immédiate.

## 11. Preuves

Audit initial :
audit/scans/before/securestories/

Audit final :
audit/scans/after/securestories/

Configurations sécurisées :
hardening/

Configuration et règles Falco :
monitoring/falco/

Le durcissement Kubernetes reprend et adapte les travaux
de Soufiane sur RBAC, SecurityContext et NetworkPolicies.

## 12. Conclusion

Le projet SecureStories démontre une démarche DevSecOps
complète appliquée à une infrastructure conteneurisée.

Le durcissement a réduit les problèmes détectés par Trivy
de 165 à 2 occurrences LOW, soit une réduction de 98,79 %,
tout en conservant les fonctionnalités testées.

La segmentation réseau limite les communications
inutiles et Falco détecte les comportements inhabituels
pendant l'exécution des conteneurs.

Les objectifs techniques principaux du sujet 9
ont été atteints dans notre environnement de laboratoire.