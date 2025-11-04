# endpoint-load-tester

Un CLI de load testing pour tester la performance de vos endpoints HTTP. Permet de contrôler précisément le nombre de requêtes par seconde et d'analyser les résultats en temps réel.

## Installation

```bash
bun install
```

## Utilisation

```bash
bun index.ts test --endpoint <URL> [options]
```

### Options

- `-e, --endpoint <URL>` : L'URL de l'endpoint à tester **(requis)**
- `-b, --batch <number>` : Nombre de requêtes par batch (défaut: 10)
- `-r, --rate <number>` : Nombre maximum de requêtes par seconde (défaut: 100)
- `-t, --total <number>` : Nombre total de requêtes à envoyer (défaut: 1000)

### Exemples

```bash
# Test simple avec les valeurs par défaut (1000 requêtes à 100 req/s)
bun index.ts test -e https://api.example.com/endpoint

# Test intensif : 5000 requêtes à 200 req/s, par batches de 50
bun index.ts test -e https://api.example.com/endpoint -b 50 -r 200 -t 5000

# Test avec rate limiting strict (10 req/s)
bun index.ts test -e https://api.example.com/endpoint -b 5 -r 10 -t 100

# Test rapide de 100 requêtes
bun index.ts test -e https://api.example.com/health -t 100

# Afficher l'aide
bun index.ts test --help
```

## Fonctionnalités

### Rate Limiting Précis
Le CLI respecte strictement le nombre maximum de requêtes par seconde configuré. Il calcule automatiquement le délai entre les batches pour maintenir le rate souhaité.

### Statistiques en Temps Réel
Pendant l'exécution, vous voyez en temps réel :
- Progression (requêtes envoyées / total)
- Nombre de succès et taux de réussite (%)
- Nombre d'échecs
- Temps de réponse moyen
- Rate actuel (requêtes/seconde)

### Rapport Final Détaillé
À la fin du test, un rapport complet affiche :
- **Total de requêtes** envoyées
- **Taux de succès** (pourcentage)
- **Durée totale** du test
- **Rate réel** atteint
- **Temps de réponse** :
  - Moyenne
  - Minimum
  - Maximum
- **Détail des erreurs** par type (HTTP status codes, erreurs réseau)

## Comment ça fonctionne

### Architecture

Le load tester fonctionne en 3 étapes principales :

1. **Calcul du délai** : Basé sur le rate limit et la taille des batches
   ```
   délai = 1000ms / (maxRequestsPerSecond / batchSize)
   ```

2. **Envoi par batches** : Les requêtes sont envoyées en parallèle par groupes (batches)
   - Chaque batch contient N requêtes simultanées
   - Le CLI attend que toutes les requêtes du batch soient terminées
   - Un délai est appliqué avant le prochain batch pour respecter le rate limit

3. **Collecte des statistiques** : Pour chaque requête
   - Mesure du temps de réponse (avec `performance.now()`)
   - Enregistrement du status (succès/échec)
   - Catégorisation des erreurs (HTTP status ou erreur réseau)

### Exemple de flux

Pour `-b 10 -r 100 -t 1000` :
- 100 requêtes seront envoyées en 10 batches de 10 requêtes
- Délai entre batches : 100ms (pour maintenir 100 req/s)
- Temps total théorique : ~10 secondes

### Gestion des erreurs

Le CLI capture et catégorise deux types d'erreurs :
- **Erreurs HTTP** : Codes status non-2xx (ex: `HTTP 404`, `HTTP 500`)
- **Erreurs réseau** : Timeouts, connexions refusées, DNS failures

Toutes les erreurs sont comptabilisées et affichées dans le rapport final.
