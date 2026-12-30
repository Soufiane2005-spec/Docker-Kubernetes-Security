# Falco Runtime Detection

## 1. Objectif

Falco est un outil de sécurité permettant de détecter les comportements suspects pendant l'exécution des workloads (*Runtime Security*).

Contrairement à Trivy, qui analyse les images et leurs vulnérabilités, Falco surveille les événements système et peut générer des alertes lorsqu'une règle de sécurité est déclenchée.

## 2. Installation

Falco a été installé dans le cluster Minikube `securekube-netpol` à l'aide de Helm.

Configuration utilisée :

- Helm chart : `falcosecurity/falco`
- Chart version : `9.2.2`
- Falco version : `0.45.2`
- Namespace : `falco`
- Driver : `modern_ebpf`

Commande utilisée :

```cmd
helm install falco falcosecurity/falco --namespace falco --create-namespace --version 9.2.2 --set driver.kind=modern_ebpf --set tty=true --wait --timeout 5m
```

## 3. Vérification du déploiement

Le DaemonSet Falco a été déployé avec succès.

Résultats observés :

- DaemonSet : `1/1` Ready.
- Pod Falco : `2/2` Running.
- Aucun redémarrage observé lors de la vérification.
- Version Falco : `0.45.2`.
- Source d'événements `syscall` activée.
- Le moteur utilise le driver Modern eBPF.

Les logs confirment également le chargement des règles et la validation de la configuration.

## 4. Test de détection runtime

Un test a été effectué en ouvrant un shell interactif dans le Pod `frontend` du namespace `netpol-lab`.

Commande utilisée :

```cmd
kubectl exec -it -n netpol-lab frontend -- sh
```

À l'intérieur du conteneur, la commande `id` a permis de vérifier l'identité de l'utilisateur, puis le shell a été fermé avec `exit`.

Les logs Falco ont ensuite été consultés :

```cmd
kubectl logs -n falco falco-5kqvd -c falco --since=3m
```

### Alerte observée

Falco a détecté l'événement :

`A shell was spawned in a container with an attached terminal`

Les informations associées identifiaient notamment :

- Événement : `execve`
- Processus : `sh`
- Utilisateur : `root`
- Conteneur : `frontend`
- Namespace Kubernetes : `netpol-lab`
- Image : `nginx:1.27-alpine`

Cette alerte confirme que Falco collecte les événements système et déclenche une règle lorsqu'un shell interactif est lancé dans un conteneur.

**Remarque :** ce test a volontairement utilisé le Pod frontend de laboratoire, qui fonctionne en root, afin de démontrer la détection. Il ne faut pas interpréter ce test comme une preuve que ce workload est durci. En production, il est recommandé d'exécuter les applications avec un utilisateur non privilégié.

## 5. Rôle et limites de Falco

Falco fournit une capacité de détection runtime. Il permet d'identifier des comportements suspects à partir de règles, mais ne bloque pas automatiquement toutes les actions détectées.

Il complète donc les autres mécanismes du projet :

- Trivy : analyse des vulnérabilités des images.
- Docker Hardening : réduction des privilèges et des capacités du conteneur.
- Kubernetes SecurityContext : restrictions au niveau des Pods.
- RBAC : contrôle des permissions.
- NetworkPolicies : segmentation réseau.
- Falco : détection des comportements suspects pendant l'exécution.

## 6. Conclusion

L'installation et le test de Falco ont été réalisés avec succès dans le cluster Kubernetes.

La détection effective de l'ouverture d'un shell interactif confirme le fonctionnement de la surveillance runtime et complète les mécanismes de prévention mis en place dans le projet.