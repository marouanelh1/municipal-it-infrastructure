# Access Desk · Commune d’Oujda

**Merouane Lahmar** · Arabe, anglais et français

[English](README.md) · [العربية](README.ar.md) · [Deutsch](README.de.md)

J’ai développé Access Desk comme preuve de concept (PoC) pour la commune d’Oujda, au Maroc. Pendant mon stage au service informatique, je participais à l’assistance aux utilisateurs. Je voulais vérifier deux points après une mutation. L’agent peut-il ouvrir les dossiers de son nouveau service ? Peut-il encore modifier les fichiers de son ancien service ?

Access Desk compare les droits prévus avec les accès constatés sur un poste de travail. La version publique fonctionne hors ligne avec 50 comptes de test répartis entre six services, deux rapports CSV et le domaine de test `oujda.test`.

![Effectifs des six services et plan du réseau](docs/preview.png)

## Reproduire le problème

1. Ouvrez [index.html](index.html) sur votre ordinateur et sélectionnez **Français**.
2. Cliquez sur **Préparer une mutation**. Transférez `ojd-acc001` du service **Accueil** au service **Informatique** et cliquez sur **Appliquer**.
3. Dans **Contrôle des accès**, chargez [after-transfer.csv](docs/transfer/after-transfer.csv). Deux écarts apparaissent. L’agent peut toujours modifier `OJD-ACC` et n’a aucun accès à `OJD-IT`.
4. Chargez [after-recheck.csv](docs/transfer/after-recheck.csv). Les sept contrôles de ce compte sont conformes. Les 343 autres combinaisons restent à vérifier.

Dans **Personnel**, vous pouvez annuler la dernière opération. Utilisez **Exporter en JSON** pour garder une copie du plan.

## Tester le réseau

Sous Windows, lancez **Start Lab.cmd** pour créer le plan dans `build`. Pour réutiliser votre plan, enregistrez le fichier exporté sous `config/lab.local.json` avant de lancer le script. La commande `.\tests\Run.ps1` exécute les tests hors ligne.

Le [guide d’installation](docs/deployment.md) et la [fiche de vérification](docs/verification.md) permettent de reproduire les tests sur un réseau virtuel isolé.

[Licence MIT](LICENSE) · [Mentions relatives aux tiers](THIRD_PARTY_NOTICES.md)
