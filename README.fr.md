# Access Desk

**Merouane Lahmar** · Arabe, anglais et français

[English](README.md) · [العربية](README.ar.md) · [Deutsch](README.de.md)

Pendant mon stage au service informatique de la commune d’Oujda, j’ai participé à l’assistance aux utilisateurs. J’ai créé Access Desk pour reproduire un problème de droits après une mutation. Un agent peut encore écrire dans le dossier de son ancien service, mais il ne peut pas ouvrir celui du nouveau.

Pour mes essais, j’ai réparti 50 comptes fictifs entre six services de la ville de Falkenbrück. L’application fonctionne hors ligne.

![Effectifs des six services et plan du réseau](docs/preview.png)

## Reproduire le problème

1. Ouvrez [index.html](index.html) sur votre ordinateur et sélectionnez **Français**.
2. Cliquez sur **Préparer une mutation**. Transférez `fb-bue001` du Bürgerbüro au service **Informationstechnik** et cliquez sur **Appliquer**.
3. Dans **Contrôle des accès**, chargez [after-transfer.csv](docs/transfer/after-transfer.csv). Deux écarts apparaissent. L’agent peut toujours modifier `FB-BUE` et n’a aucun accès à `FB-IT`.
4. Chargez [after-recheck.csv](docs/transfer/after-recheck.csv). Les sept contrôles de ce compte sont conformes. Les 343 autres combinaisons restent à vérifier.

Les deux rapports sont fictifs. Dans **Personnel**, vous pouvez annuler la dernière opération. Utilisez **Exporter en JSON** pour garder une copie du plan.

## Tester le réseau

Sous Windows, lancez **Start Lab.cmd** pour créer le plan dans `build`. Pour réutiliser votre plan, enregistrez le fichier exporté sous `config/lab.local.json` avant de lancer le script. La commande `.\tests\Run.ps1` exécute les tests hors ligne.

Le [guide d’installation](docs/deployment.md) et la [fiche de vérification](docs/verification.md) décrivent les essais qui restent à réaliser sur les machines virtuelles du réseau isolé.

[Licence MIT](LICENSE) · [Mentions relatives aux tiers](THIRD_PARTY_NOTICES.md)
