# Déclaration des sources, dépendances et assistance

- **Projet :** CampusCircle (Application mobile pour clubs universitaires, groupes d'étude et communication étudiante)
- **Étudiants :** Eya Thebty & Baha Aoua
- **Encadrante :** Mme Safa Ezzehi — ISSAT Sousse
- **Date :** 26/11/2026

## 1. Bibliothèques et frameworks utilisés
- **React Native (`0.88.1`) & React (`19.3.0`)** — Interface mobile cross-plateforme.
- **Expo SDK 58 (`expo@58.0.26`) & Expo Router (`~58.0.32`)** — Environnement de build, démarrage Expo Go et routage racine.
- **React Navigation (`@react-navigation/native`, `native-stack`, `bottom-tabs` v7)** — Navigation par pile et barre d'onglets inférieure.
- **Firebase JS SDK (`firebase@12.6.0`)** — Authentification Email/Mot de passe et Firebase Realtime Database.
- **Modules Expo natifs** — `expo-notifications`, `expo-image`, `expo-image-picker`, `expo-document-picker`, `expo-file-system`, `expo-sharing`, `expo-haptics`, `expo-constants`, `@react-native-async-storage/async-storage`.
- **Qualité de code** — TypeScript (`~5.9.2`) et ESLint (`eslint-config-expo`).

## 2. Documentation et base réutilisée
- Documentation officielle Expo (`https://docs.expo.dev`), React Navigation (`https://reactnavigation.org`) et Firebase Realtime Database Security Rules (`https://firebase.google.com/docs/database/security`).
- Base initiale : squelette Expo/Firebase d'une application de messagerie de départ, entièrement restructuré et réécrit pour répondre au périmètre de **CampusCircle** (modèles TypeScript, découverte de communautés, approbation d'adhésion, séances d'étude avec RSVP, pièces jointes, compteurs non-lus et notifications).

## 3. Assistance IA et vérifications effectuées
Un outil d'assistance IA a été utilisé pour accompagner la structuration modulaire TypeScript, la migration d'Expo SDK 54 vers SDK 58, la rédaction des règles de sécurité Firebase (`database.rules.json`) et la rédaction de la documentation (`README.md`, `rapport.pdf`).

L'ensemble du code a été vérifié de manière concrète par :
1. Compilation TypeScript stricte : `npm run typecheck` (`tsc --noEmit`) — **0 erreur**.
2. Analyse statique ESLint : `npx eslint .` — **0 erreur, 0 avertissement**.
3. Bundling Metro complet : `npx expo export --platform web` — **1 744 modules** compilés sans erreur.
4. Déploiement réel des règles de sécurité sur Firebase (`masterclass-8d285`) et tests fonctionnels (T1 à T6) sur navigateur Web et smartphone Android via **Expo Go SDK 58**.
