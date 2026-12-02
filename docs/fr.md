# STIHL iMOW

Surveillez et pilotez vos robots tondeuses STIHL iMOW depuis Gladys, via le cloud STIHL.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le catalogue des intégrations externes.
2. Cherchez **STIHL iMOW** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Saisissez l'**e-mail** et le **mot de passe** du compte utilisé dans l'application STIHL iMOW, puis enregistrez. L'intégration se connecte au cloud STIHL (accès internet nécessaire, rien n'est local) et affiche l'état de la connexion. Le bouton **Tester la connexion** compte les tondeuses trouvées. L'intervalle de rafraîchissement est d'une minute au minimum.

Le mot de passe est conservé par Gladys et jamais écrit dans les logs.

## Utilisation

Ouvrez l'onglet **Découverte** et ajoutez vos tondeuses. Chacune a trois fonctions : **Batterie** (%), **Tonte** (activé lance la tonte, désactivé renvoie la tondeuse à sa base) et **Statut** (tonte, retour, à la base, en charge, en pause, erreur).

## Scènes et tableaux de bord

- **Déclencheurs** : _Tonte démarrée_, _Tondeuse revenue à la base_, _Erreur de la tondeuse_, _Batterie faible_ (20 % ou moins). Chacun se filtre par tondeuse.
- **Actions** : _Démarrer la tonte_, _Retourner à la base_, _Rafraîchir les tondeuses_.
- **Widget** _Tondeuses_ : batterie, état et bouton de retour à la base pour chaque tondeuse.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-stihl-imow/issues).

STIHL ne publie pas d'API officielle : l'intégration suit celle de l'application web STIHL iMOW, qui peut changer sans préavis.
