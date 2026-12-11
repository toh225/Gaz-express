# GAZ EXPRESS — Prototype PWA

Prototype interactif complet basé sur le **Cahier des Charges UX/UI v2.0** et le **Design System GAZ EXPRESS**.

## 🚀 Démarrage rapide

### Option 1 : Serveur local (recommandé pour PWA)
```bash
cd C:\workspace\GAZ_EXPRESS_Brand\prototype

# Avec Python 3
python -m http.server 8080

# Ou avec Node.js (si installé)
npx serve .

# Ou avec PHP
php -S localhost:8080
```
Puis ouvrez **http://localhost:8080** dans votre navigateur.

### Option 2 : Ouverture directe (fonctionnalités limitées)
Double-cliquez sur `index.html` — *Note : Service Worker et install prompt ne fonctionneront pas en `file://`*

### Option 3 : VS Code Live Server
1. Ouvrez le dossier `prototype` dans VS Code
2. Installez l'extension "Live Server"
3. Clic droit sur `index.html` → "Open with Live Server"

---

## 📱 Écrans disponibles (P0 MVP)

| Écran | Route | Description |
|-------|-------|-------------|
| **Landing Public** | `#screen-landing` | Hero, value props, CTA principal |
| **Auth - Téléphone** | `#screen-auth-phone` | Input +229, envoi OTP |
| **Auth - OTP** | `#screen-auth-otp` | 6 chiffres, timer renvoi 60s |
| **Auth - Profil** | `#screen-auth-profile` | Nom, email, CGU (1re connexion) |
| **Accueil Client** | `#screen-client-home` | Localisation, 2 opérations, commandes récentes |
| **Capacité/Quantité** | `#screen-capacity` | Grille cartes 6/12/13/50kg, stepper quantité |
| **Adresse/Localisation** | `#screen-location` | GPS, adresse manuelle, adresses favorites |
| **Liste Stations** | `#screen-stations` | Cartes prix/distance/disponibilité, filtres |
| **Détail Station** | `#screen-station-detail` | Offres par capacité, conditions, choisir |
| **Mode Réception** | `#screen-reception` | Retrait (primaire) vs Livraison (conditionnelle) |
| **Récapitulatif** | `#screen-summary` | Lignes distinctes, total orange, rappel obligation |
| **Paiement** | `#screen-payment` | Radio cards Moov/MTN/Wave/Carte |
| **Paiement - Traitement** | `#screen-payment-processing` | Simulation vérification PSP (3-5s) |
| **Paiement - Succès** | `#screen-payment-success` | Gros code retrait, copie, partage, prochaines étapes |
| **Détail Commande** | `#screen-order-detail` | Timeline, code, infos station, reçu PDF |
| **Historique Commandes** | `#screen-orders` | 4 statuts : retirée, échec, en attente, retirée |
| **Notifications** | `#screen-notifications` | 5 types : succès, paiement, prêt, échec, info |
| **Mon Compte** | `#screen-account` | Profil, adresses, paiements, reçus, préférences, déconnexion |
| **Aide & Support** | `#screen-help` | Chat, téléphone, email, FAQ accordéon |

**Écrans secondaires** : Adresses, Ajouter adresse, Moyens de paiement, Reçus, Préférences

---

## 🎯 Parcours testables

### 1. Parcours nominal complet (Client)
```
Landing → Auth (téléphone → OTP → profil) → Accueil
→ Choix "Échange" → Capacité 6kg → Qté 1 → Adresse (GPS ou manuelle)
→ Stations → Choisir "Station Akpakpa" → Offre "Échange 6kg"
→ Réception "Retrait" → Récapitulatif → Paiement Moov Money
→ Traitement (simulation 4s) → Succès → Code retrait → Détail commande
```

### 2. Parcours achat sans échange
```
Accueil → Choix "Achat bouteille pleine" → Capacité 12kg → ...
→ Offre "Achat 12kg" → Rappel "Aucune bouteille vide requise"
```

### 3. Cas d'erreur
- **Stock insuffisant** : Station Fidjrossè (badge "Indisponible", bouton désactivé)
- **Paiement échoué** : Commande #GAZ-20261119-001 dans historique → "Réessayer"
- **Paiement en attente** : Commande #GAZ-20261118-002 → "Annuler"
- **Hors ligne** : Déconnecter le réseau → bannière jaune + toast

### 4. Livraison conditionnelle
```
Mode réception → "Livraison à domicile" (grisé, badge "Conditionnelle")
→ Tooltip explicatif : validation réglementaire, véhicules ADR, assurances, formations
```

---

## 🎨 Design System intégré

### Tokens utilisés (depuis `design-tokens.json`)
- **Couleurs** : `#F26B1D` (orange), `#14213D` (navy), `#168B55` (success), `#F2A900` (warning), `#D62828` (error), `#F7F7F5` (bg)
- **Typographie** : Inter (400/500/600/700), tailles responsive
- **Espacement** : Système 4px (4, 8, 16, 24, 32, 48, 64)
- **Rayons** : 4, 8, 12, 16, 24, full
- **Ombres** : sm, md, lg
- **Animations** : 150ms/250ms/350ms, cubic-bezier(0.4, 0, 0.2, 1)

### Composants
- **6 variantes boutons** : Primary, Outline, Secondary, Ghost, Destructive, Success
- **Inputs** : Label, placeholder, error state, focus ring, OTP 6 champs
- **Cartes** : Station, Commande, Capacité, Paiement
- **Badges** : 7 statuts (disponible, faible, indisponible, en attente, confirmé, échec, conditionnelle)
- **Navigation** : Header sticky, Bottom nav (mobile), Sidebar ready (desktop)
- **Modales** : Bottom sheet avec drag handle
- **Toasts** : 4 types, auto-dismiss, actions
- **Timeline** : Étapes commande avec marqueurs colorés
- **Steppers** : Quantité +/−
- **Radio cards** : Opérations, offres, paiements, adresses

---

## ♿ Accessibilité (WCAG 2.1 AA)

- ✅ Contraste ≥ 4.5:1 (texte), 3:1 (UI)
- ✅ Focus visible : `outline: 2px solid #F26B1D; outline-offset: 2px`
- ✅ Touch targets ≥ 48×48px
- ✅ Pas d'info couleur-seule (icônes + texte sur badges)
- ✅ `aria-live` sur toasts/erreurs
- ✅ Labels explicites sur tous inputs
- ✅ `aria-label` sur boutons icône-seuls
- ✅ Respect `prefers-reduced-motion`
- ✅ Ordre de tabulation logique
- ✅ Landmarks sémantiques (`<header>`, `<main>`, `<nav>`, `<footer>`, `<section>`)

---

## 📱 PWA Features

- **Manifest.json** : Nom, icônes, shortcuts, theme-color
- **Service Worker** : Cache-first (static), Network-first (API), Stale-while-revalidate (fonts)
- **Install Prompt** : Apparaît après 10s sur landing
- **Offline Banner** : Détection `navigator.onLine`
- **Push Notifications** : Structure prête (actions Voir/Fermer)
- **Background Sync** : Placeholders pour commandes/paiements
- **Share Target** : Partage code retrait via Web Share API

---

## 🌍 Localisation Bénin

- **Devise** : `2 500 FCFA` (espace insécable, sans décimales)
- **Téléphone** : `+229 97 12 34 56` (format XX XX XX XX)
- **Adresses** : Quartier + Rue + Repère (ex: "Akpakpa, Rue 123, Face école primaire")
- **Mobile Money** : Moov Money (🟡), MTN Mobile Money (🟠), Wave (🟣)
- **Langue** : Français (Fon/Yoruba/Bariba prévus V2)

---

## 🔧 Personnalisation

### Changer les couleurs
Modifiez les variables CSS dans `:root` (ligne ~15 de `index.html`) :
```css
:root {
  --gaz-orange: #F26B1D;      /* Primary action */
  --gaz-navy: #14213D;        /* Trust/Navigation */
  --gaz-success: #168B55;     /* Success states */
  --gaz-warning: #F2A900;     /* Warning states */
  --gaz-error: #D62828;       /* Error states */
  --gaz-bg: #F7F7F5;          /* Background */
}
```

### Ajouter des écrans
1. Ajoutez `<section class="screen" id="screen-nouveau">...</section>`
2. Ajoutez navigation dans le bottom nav ou header
3. Utilisez `data-screen="screen-nouveau"` sur les déclencheurs

### Modifier les données
Éditez l'objet `state` en haut du `<script>` pour changer :
- Stations, offres, prix
- Commandes historiques
- Notifications
- Utilisateur par défaut

---

## 🧪 Tests recommandés

### Mobile (Chrome DevTools → Device Toolbar)
- iPhone SE / 12 Pro / 14 Pro Max
- Android (Pixel 5, Galaxy S21)
- Testez : touch targets, bottom nav, bottom sheets, scroll

### Desktop
- 1920×1080, 1366×768, 1440×900
- Testez : responsive breakpoints (768px, 1024px)

### Accessibilité
- NVDA / JAWS / VoiceOver
- Navigation clavier seule (Tab, Enter, Échap, Flèches)
- Zoom 200% (Ctrl++)

### Réseau
- Offline (DevTools → Network → Offline)
- Slow 3G / Fast 3G
- Simuler échec fetch (DevTools → Network → Block request URL)

---

## 📂 Structure des fichiers

```
prototype/
├── index.html          # Prototype complet (HTML + CSS + JS)
├── manifest.json       # PWA Manifest
├── sw.js               # Service Worker
└── README.md           # Ce fichier
```

---

## ⚠️ Limitations du prototype

- **Données mockées** : Toutes les données sont en dur dans le JS
- **Pas de backend** : Pas de vraie auth, paiement, API stations
- **Service Worker** : Nécessite HTTPS ou localhost pour fonctionner
- **Install Prompt** : Nécessite 2 visites + engagement utilisateur (critères navigateur)
- **Push Notifications** : Nécessitent VAPID keys + backend
- **GPS** : Simulation uniquement (bouton "Utiliser ma position")
- **Caméra/QR Code** : Non implémenté (scanner code retrait)

---

## 📋 Prochaines étapes (vers production)

1. **Remplacer données mockées** par appels API réels
2. **Intégrer vrai PSP** (Moov/MTN/Wave SDKs)
3. **Géolocalisation réelle** + carte (Mapbox/Leaflet)
4. **Auth JWT** + refresh tokens + biométrie
5. **Tests E2E** (Playwright/Cypress)
6. **CI/CD** → Vercel/Netlify/Cloudflare Pages
7. **Monitoring** : Sentry, Web Vitals, erreurs JS
8. **i18n** : Système de traduction complet (Fon, Yoruba, Bariba)

---

## 📞 Support

Pour questions sur le prototype ou le Design System :
- Consultez `../GAZ_EXPRESS_Brand_Identity.md` (doc complète)
- Consultez `../QUICK_REFERENCE.md` (fiche mémo)
- Tokens : `../design-tokens.json`

---

**Version** : 1.0.0 | **Basé sur** : Cahier des Charges UX/UI v2.0 (21 nov. 2026) | **Design System** : GAZ EXPRESS v1.0