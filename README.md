# Carnet Tractions

Appli web pour iPhone : suivre un programme de tractions, dips et pompes sur 4 semaines, avec deux exercices d'abdos progressifs.

- **Séances** : touche une série pour la valider, touche-la à nouveau pour corriger le chiffre. Le repos se lance tout seul.
- **Abdos** : relevés suspendu et gainage, 3 séries par séance. Les 3 séries réussies, l'objectif monte (+1 répétition ou +5 secondes), puis l'exercice devient plus difficile.
- **Évolution** : total par séance et tests de max.
- **Hors ligne** : l'appli s'ouvre sans connexion après la première visite.

## Installer sur l'iPhone

1. Ouvre la page du site dans Safari.
2. Partager, puis « Sur l'écran d'accueil ».
3. Ouvre l'appli depuis l'icône et importe le fichier du programme.

## Données

Les séances restent sur le téléphone. Pour les garder ou changer d'appareil : Réglages, Exporter une sauvegarde.

Le programme n'est pas dans ce dépôt : chacun importe le sien.

## Format d'un programme

```json
{
  "format": "carnet-tractions/1",
  "nom": "Mon programme",
  "semaines": [
    [
      { "blocs": [{ "nom": "Tractions", "repos": 120, "series": [[{ "ex": "pu", "n": 5 }], [{ "ex": "pu", "n": "max" }]] }] },
      { "blocs": [] },
      { "blocs": [] }
    ]
  ]
}
```

Chaque semaine contient 3 séances. Exercices : `pu` tractions, `mu` tractions prise muscle-up, `di` dips, `po` pompes, `db` dips sur barre. Ajoute `"u": "s"` pour une durée en secondes et `lib` pour un autre nom.
