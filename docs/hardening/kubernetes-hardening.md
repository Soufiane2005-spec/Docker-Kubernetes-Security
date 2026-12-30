# Kubernetes Hardening

## 1. Objectif

L'objectif est de renforcer la sécurité des workloads Kubernetes en appliquant plusieurs mécanismes : RBAC, SecurityContext, NetworkPolicies et Secrets.

Les tests ont été réalisés principalement dans le cluster Minikube `securekube-netpol`.

## 2. RBAC — Contrôle des accès

Fichier : `hardening/kubernetes/rbac.yaml`

Une configuration RBAC a été créée pour appliquer le principe du moindre privilège (*Least Privilege*).

Le ServiceAccount `app-reader` dispose uniquement des permissions suivantes :
- `get`, `list` et `watch` sur les Pods et les Services.
- Aucun accès aux Secrets.
- Aucune permission de suppression des Pods.

L'option `automountServiceAccountToken: false` évite de monter automatiquement un token lorsque celui-ci n'est pas nécessaire.

### Tests effectués

| Opération | Résultat |
|---|---|
| Lire les Pods | Autorisé |
| Lister les Services | Autorisé |
| Lire les Secrets | Refusé |
| Supprimer les Pods | Refusé |

Ces résultats confirment que le compte dispose uniquement des permissions prévues.

## 3. SecurityContext — Sécurisation des conteneurs

Fichier : `hardening/kubernetes/security-context.yaml`

Le Pod `security-context-demo` a été configuré avec plusieurs protections :

- `runAsNonRoot: true` : interdit l'exécution avec l'UID root.
- `runAsUser: 10001` : définit un utilisateur non privilégié.
- `seccompProfile: RuntimeDefault` : applique le profil Seccomp par défaut du runtime.
- `allowPrivilegeEscalation: false` : empêche l'élévation de privilèges.
- `readOnlyRootFilesystem: true` : rend le système de fichiers racine en lecture seule.
- `capabilities.drop: ALL` : supprime toutes les Linux capabilities.
- `resources.requests` et `resources.limits` : définissent les ressources demandées et les limites du conteneur.

### Vérifications effectuées

La commande `id` a confirmé l'utilisation de l'UID `10001`, et une tentative de création de fichier dans le système de fichiers racine a échoué à cause du mode lecture seule.

Ces tests confirment l'application des restrictions configurées.

## 4. NetworkPolicies — Segmentation réseau

Les politiques réseau ont été testées dans le namespace `netpol-lab`, avec trois workloads :

- `frontend` : service de test Nginx.
- `backend` : service HTTP de test sur le port `8000`.
- `database` : service de test simulant une destination de base de données sur le port `5432`.

**Remarque :** le service `database` de ce laboratoire est une simulation réseau basée sur Nginx. Il ne s'agit pas d'une véritable instance PostgreSQL.

Le cluster utilise Calico comme CNI pour appliquer les NetworkPolicies.

### Politiques appliquées

- `backend-ingress-policy` : autorise uniquement le trafic entrant depuis le frontend vers le backend sur TCP `8000`.
- `database-ingress-policy` : autorise uniquement le trafic entrant depuis le backend vers la destination database sur TCP `5432`.
- `frontend-egress-policy` : autorise les requêtes DNS vers CoreDNS et le trafic du frontend vers le backend sur TCP `8000`.

### Résultats des tests

| Communication | Résultat attendu | Résultat |
|---|---|---|
| Frontend → Backend | Autorisée | Conforme |
| Backend → Database | Autorisée | Conforme |
| Frontend → Database | Bloquée | Conforme |
| Database → Backend | Bloquée | Conforme |
| Résolution DNS du frontend | Autorisée | Conforme |

Ces tests démontrent la segmentation du réseau et la limitation des communications entre les workloads.

Les NetworkPolicies Kubernetes fonctionnent principalement aux niveaux réseau et transport (L3/L4). Elles ne remplacent pas un contrôle applicatif HTTP.

## 5. Kubernetes Secrets — Gestion des informations sensibles

Fichier : `hardening/kubernetes/secret-demo.yaml`

Un Secret nommé `database-credentials` a été créé dans le namespace `netpol-lab`.

Il contient deux clés :
- `DB_USER`
- `DB_PASSWORD`

Le Pod `secret-demo` récupère ces valeurs à l'aide de `secretKeyRef` et les expose comme variables d'environnement dans le conteneur.

L'option `automountServiceAccountToken: false` désactive également le montage automatique du token du ServiceAccount.

### Vérifications effectuées

Les commandes de vérification ont confirmé :
- `DB_USER` est correctement injecté et contient `appuser`.
- `DB_PASSWORD` est défini dans l'environnement du conteneur.

La valeur du mot de passe n'a pas été affichée afin d'éviter d'exposer une information sensible.

### Limites et bonnes pratiques

Un Secret Kubernetes encode généralement ses données en Base64, ce qui ne constitue pas un chiffrement.

Il est donc recommandé de :
- Restreindre l'accès aux Secrets avec RBAC.
- Configurer le chiffrement des données au repos dans etcd.
- Éviter d'afficher les valeurs sensibles dans les logs.
- Limiter les accès aux conteneurs et aux commandes `kubectl exec`.

## 6. Conclusion

Les mécanismes mis en place renforcent plusieurs couches de sécurité de Kubernetes :

- RBAC limite les permissions des comptes.
- SecurityContext réduit les privilèges des conteneurs.
- NetworkPolicies contrôlent les communications réseau.
- Secrets permettent de fournir des informations sensibles sans les inscrire directement dans les fichiers de configuration des Pods.

Les tests réalisés confirment le fonctionnement des principales protections dans l'environnement de laboratoire.