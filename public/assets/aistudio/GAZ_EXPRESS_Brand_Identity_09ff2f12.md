# GAZ EXPRESS — Brand Identity & Design System
**Version 1.0** | Basé sur le Cahier des Charges Fonctionnel et Technique UX/UI v2.0 (21 nov. 2026)

---

## 1. Brand Strategy

### 1.1 Mission
> **Simplifier l'accès au GPL en Afrique de l'Ouest** en connectant clients et stations partenaires via une plateforme PWA fiable, transparente et sécurisée.

### 1.2 Vision
Devenir la référence numérique de la distribution GPL au Bénin et en Afrique de l'Ouest : confiance, rapidité, proximité.

### 1.3 Valeurs fondamentales
| Valeur | Expression UX/UI |
|--------|------------------|
| **Confiance** | Bleu nuit (#14213D) pour la navigation, les titres, les engagements financiers |
| **Simplicité** | Mobile-first, parcours guidés, langage clair, pas de jargon technique |
| **Rapidité** | Orange (#F26B1D) pour les actions primaires, feedback instantané, PWA offline-first |
| **Transparence** | Prix distincts (produit vs frais), statuts temps réel, commissions visibles côté station |
| **Sécurité** | Codes de retrait/livraison, validation serveur obligatoire, pas d'action critique hors-ligne |

### 1.4 Positionnement
- **Plateforme intermédiaire** — Pas opérateur de remplissage, pas transporteur (MVP)
- **Retrait en station = cœur de métier** — Livraison conditionnelle, désactivée par défaut
- **Marketplace B2B2C** — Stations partenaires gèrent prix, stock, conditions ; GAZ EXPRESS orchestrate

### 1.5 Persona cible principal
> **Marie, 34 ans, Cotonou** — Ménagère, utilise Mobile Money, smartphone Android entrée de gamme, connexion 3G/4G instable. Cherche une bouteille 6 kg ou 12 kg pour cuisiner ce soir. Veut voir le prix *tout compris* avant de payer.

---

## 2. Visual Identity

### 2.1 Logo
| Variante | Usage | Spécifications |
|----------|-------|----------------|
| **Principal** (horizontal) | En-tête web, emails, documents | Logo + logotype « GAZ EXPRESS » — espace insécable |
| **Compact** (icône) | Favicon, app icon PWA, badge notification | Symbole seul (flamme/stylisée + goutte) dans cercle #14213D |
| **Monochrome** | Impression, fax, accessibilité | Version noir / blanc pur, contraste ≥ 7:1 |

> ⚠️ **À confirmer** : Fichier vectoriel définitif (SVG) et guidelines d'espacement (zone de respect = hauteur du « X » de EXPRESS).

### 2.2 Color Palette

| Rôle | Hex | RGB | HSL | Usage | Accessibilité (WCAG AA) |
|------|-----|-----|-----|-------|-------------------------|
| **Primary Action** | `#F26B1D` | 242, 107, 29 | 22°, 88%, 53% | Boutons primaires, CTA, liens actifs, accents | ⚠️ Sur fond blanc : 3.2:1 (insuffisant) — utiliser sur fond #14213D ou avec outline |
| **Primary Dark / Trust** | `#14213D` | 20, 33, 61 | 224°, 51%, 16% | Navbars, titres, textes longs, footer, cartes station | ✅ Sur #F7F7F5 : 12.8:1 |
| **Success** | `#168B55` | 22, 139, 85 | 152°, 73%, 32% | Validations, statuts « livré/payé », stock disponible | ✅ Sur blanc : 5.1:1 |
| **Warning / Attention** | `#F2A900` | 242, 169, 0 | 42°, 100%, 47% | Attente paiement, stock faible, réservation temporaire | ⚠️ Sur blanc : 2.7:1 — réserver pour icônes + texte ou fond sombre |
| **Error / Alert** | `#D62828` | 214, 40, 40 | 0°, 68%, 50% | Erreurs formulaire, paiement échoué, stock nul, incidents critiques | ✅ Sur blanc : 5.3:1 |
| **Surface / Background** | `#F7F7F5` | 247, 247, 245 | 60°, 13%, 96% | Fond pages, cartes, modales | — |
| **White** | `#FFFFFF` | 255, 255, 255 | — | Surfaces élevées, inputs, boutons secondaires | — |
| **Text Primary** | `#14213D` | 20, 33, 61 | — | Textes principaux | — |
| **Text Secondary** | `#4A4A4A` | 74, 74, 74 | — | Légendes, métadonnées, placeholders | ✅ Sur #F7F7F5 : 7.1:1 |
| **Text on Primary** | `#FFFFFF` | 255, 255, 255 | — | Texte sur bouton orange | ✅ Sur #F26B1D : 4.1:1 (AA large) |
| **Text on Dark** | `#FFFFFF` | 255, 255, 255 | — | Texte sur nav bleu nuit | ✅ |

> **Règle d'or** : Ne jamais utiliser l'orange #F26B1D pour du texte sur fond clair. Réserver aux surfaces colorées (boutons, badges, barres de progression).

### 2.3 Gradients (optionnel, pour accents visuels)
```css
--gradient-primary: linear-gradient(135deg, #F26B1D 0%, #E85D1A 100%);
--gradient-trust: linear-gradient(135deg, #14213D 0%, #1A2A4A 100%);
--gradient-success: linear-gradient(135deg, #168B55 0%, #127045 100%);
```
Usage : hero public, écrans de succès, onboarding — jamais sur composants interactifs standards.

### 2.4 Typography

| Rôle | Police | Poids | Taille (mobile) | Taille (desktop) | Line-height | Letter-spacing |
|------|--------|-------|-----------------|------------------|-------------|----------------|
| **Display / Hero** | Inter | 700 | 32px / 2rem | 48px / 3rem | 1.15 | -0.02em |
| **H1 — Titre écran** | Inter | 600 | 24px / 1.5rem | 32px / 2rem | 1.25 | -0.01em |
| **H2 — Section** | Inter | 600 | 20px / 1.25rem | 24px / 1.5rem | 1.3 | 0 |
| **H3 — Sous-section** | Inter | 500 | 18px / 1.125rem | 20px / 1.25rem | 1.35 | 0 |
| **Body Large** | Inter | 400 | 16px / 1rem | 18px / 1.125rem | 1.5 | 0 |
| **Body** | Inter | 400 | 14px / 0.875rem | 16px / 1rem | 1.5 | 0 |
| **Body Small / Caption** | Inter | 400 | 12px / 0.75rem | 13px / 0.8125rem | 1.4 | 0.01em |
| **Button / Action** | Inter | 600 | 14px / 0.875rem | 16px / 1rem | 1 | 0.02em |
| **Monospace / Codes** | JetBrains Mono / SF Mono | 400 | 13px | 14px | 1.4 | 0 |

> **Fallbacks** : `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`
> **Chargement** : `font-display: swap` + preload `Inter-roman.woff2` + `Inter-600.woff2`

### 2.5 Iconography
- **Style** : Outline, 24×24px grille, trait 2px, coins arrondis 2px
- **Set de base** : Phosphor Icons (duotone/outline) ou Material Symbols (outlined) — cohérence unique
- **Règle critique** : **Tout icône d'action critique (paiement, suppression, validation) doit avoir un libellé texte visible** — pas de tooltip-only
- **Couleurs** : Héritées du texte parent (currentColor) — exceptions : badges statut (success/warning/error)

### 2.6 Imagery & Illustrations
| Type | Règle |
|------|-------|
| **Photos stations/produits** | Vérifiées, géolocalisées, format 4:3, compression WebP < 80 KB |
| **Illustrations onboarding/empty states** | Style flat, palette brand, personnages diversifiés (afro-descendants), pas de stéréotypes |
| **Placeholders** | Gris #E0E0E0 + icône « image » + label « Photo à venir » — jamais d'images génériques non identifiées |
| **Avatar utilisateur** | Initiales sur fond #14213D (clair) ou #F26B1D (foncé) — fallback si pas de photo |

### 2.7 Spacing & Layout System
- **Unité de base** : 4px (0.25rem)
- **Échelle** : 4, 8, 12, 16, 24, 32, 48, 64px
- **Container max-width** : 1200px (desktop), 100% - 16px (mobile)
- **Grille** : 4 colonnes mobile, 8 tablette, 12 desktop
- **Rayons** : `xs: 4px`, `sm: 8px`, `md: 12px`, `lg: 16px`, `xl: 24px`, `full: 9999px`
- **Ombres** :
  - `shadow-sm` : `0 1px 2px rgba(20,33,61,0.06)`
  - `shadow-md` : `0 4px 12px rgba(20,33,61,0.1)`
  - `shadow-lg` : `0 12px 28px rgba(20,33,61,0.12)` (modales, dropdowns)

### 2.8 Motion & Animation
| Type | Durée | Easing | Usage |
|------|-------|--------|-------|
| **Micro-interaction** | 150ms | `cubic-bezier(0.2, 0, 0, 1)` | Hover/tap boutons, toggle, checkbox |
| **Transition écran** | 250ms | `cubic-bezier(0.4, 0, 0.2, 1)` | Navigation PWA, modales, bottom sheets |
| **Loading skeleton** | 1.5s loop | `ease-in-out` | Shimmer sur cartes, listes |
| **Toast/snackbar** | 300ms in / 200ms out | `cubic-bezier(0.4, 0, 0.2, 1)` | Notifications non-bloquantes |
| **Respect `prefers-reduced-motion`** | Désactiver toutes animations non-essentielles | | Accessibilité |

---

## 3. Voice & Tone

### 3.1 Principes éditoriaux
| Principe | Application |
|----------|-------------|
| **Clair, pas simpliste** | « Choisissez votre bouteille » vs « Sélectionnez un produit » |
| **Rassurant, pas paternaliste** | « Votre paiement est sécurisé » vs « Ne vous inquiétez pas » |
| **Direct, pas brutal** | « Stock insuffisant » vs « Erreur 404 » |
| **Humain, pas familier** | « Bienvenue, Marie » vs « Salut ! » |
| **Transparence par défaut** | Toujours afficher : prix produit, frais, total, statut |

### 3.2 Vocabulaire contrôlé (Glossaire UX)
| Terme métier | Libellé interface | Contexte |
|--------------|-------------------|----------|
| `EXCHANGE` | « Échange vide contre pleine » | Bouton, carte, résumé |
| `FULL_BOTTLE_SALE` | « Achat bouteille pleine » | Bouton, carte, résumé |
| `REFILL` | « Recharge (station) » | Uniquement si station habilitée |
| `Consigne` | « Consigne bouteille » | Prix, conditions, rappel |
| `Stock disponible` | « Disponible maintenant » | Carte station, fiche |
| `Stock réservé` | « En cours de réservation » | Détail stock, admin |
| `Dispatch` | « Attribution livreur » | Côté livreur/admin uniquement |
| `Code de retrait` | « Code à présenter en station » | Confirmation, détail commande |
| `Mobile Money` | « Mobile Money (Moov, MTN, etc.)` | Sélection paiement |

### 3.3 Ton par situation
| Situation | Ton | Exemple |
|-----------|-----|---------|
| **Accueil / Onboarding** | Accueillant, guide | « Trouvez votre bouteille GPL en 3 étapes » |
| **Recherche / Résultats** | Factuel, efficace | « 3 stations ont des bouteilles 6 kg disponibles » |
| **Erreur formulaire** | Aideux, précis | « Le numéro doit commencer par +229 » |
| **Paiement en attente** | Patient, transparent | « Vérification auprès de votre opérateur… » |
| **Paiement échoué** | Calme, orienté solution | « Le paiement a échoué. Réessayez ou changez de moyen. » |
| **Stock épuisé** | Honnête, alternatif | « Plus de 12 kg ici. Voulez-vous voir les 6 kg ? » |
| **Livraison désactivée** | Clair, non frustrant | « La livraison n'est pas encore disponible dans votre zone. Retrait en station possible. » |
| **Succès commande** | Positif, prochaines étapes | « Commande confirmée ! Présentez le code #GAZ-1234 en station. » |

### 3.4 Microcopy patterns
| Composant | Pattern | Exemple |
|-----------|---------|---------|
| **Bouton primaire** | Verbe d'action + objet | « Choisir cette station », « Payer 3 500 FCFA » |
| **Bouton secondaire** | Verbe + « plus tard » ou alternative | « Modifier », « Changer d'adresse » |
| **Empty state** | Constat + action | « Aucune commande encore. Trouver une bouteille » |
| **Chargement** | Verbe progressif + objet | « Recherche des stations… », « Vérification du paiement… » |
| **Toast succès** | Past participle + détail | « Commande enregistrée. Code : #GAZ-1234 » |
| **Toast erreur** | Nom de l'erreur + action | « Paiement refusé. Réessayer » |

---

## 4. Component Library — Design System Core

### 4.1 Buttons
| Variante | Couleur fond | Couleur texte | Border | Usage |
|----------|--------------|---------------|--------|-------|
| **Primary** | `#F26B1D` | `#FFFFFF` | None | Action principale unique par écran |
| **Primary Outline** | Transparent | `#F26B1D` | 2px solid `#F26B1D` | Action secondaire visible |
| **Secondary** | `#14213D` | `#FFFFFF` | None | Navigation, « Voir plus », actions admin |
| **Ghost** | Transparent | `#14213D` | None | Liens, actions tertiaires |
| **Destructive** | `#D62828` | `#FFFFFF` | None | Supprimer, annuler commande, rejeter |
| **Success** | `#168B55` | `#FFFFFF` | None | Valider, confirmer livraison |

**États** : Default / Hover (opacity 0.9) / Active (scale 0.98) / Disabled (opacity 0.5, cursor not-allowed) / Loading (spinner + texte « … »)

### 4.2 Form Fields
- **Label** : Au-dessus, requis = astérisque + « (obligatoire) » en petit
- **Input** : Hauteur 48px mobile, 44px desktop, padding 12px 16px, border 1px solid `#CCC`, radius 8px
- **Focus** : Border `#F26B1D` 2px + box-shadow `0 0 0 3px rgba(242,107,29,0.2)`
- **Error** : Border `#D62828` + message sous champ, icône alerte
- **Helper text** : Gris `#4A4A4A`, 12px, sous champ (erreur ou aide)

### 4.3 Cards
| Type | Structure | Usage |
|------|-----------|-------|
| **Station** | Photo/icône | Nom, quartier, distance, badge dispo, prix, opératures, bouton « Choisir » | Liste résultats, fiche |
| **Commande** | Icône statut | Réf, date, station, opération, montant, badge statut, action contextuelle | Historique client, dashboard station |
| **Produit/Capacité** | Icône bouteille | Libellé (ex. « Bouteille 6 kg »), prix, badge opérations autorisées | Sélection capacité |
| **Statut livraison** | Timeline visuelle | Étapes : Proposition → Attribuée → En route → Livré | Suivi client/livreur |

### 4.4 Badges & Chips
| Statut | Couleur fond | Couleur texte | Icône | Label |
|--------|--------------|---------------|-------|-------|
| **Disponible** | `#E8F5ED` | `#168B55` | ✓ | Disponible |
| **Faible** | `#FFF3E0` | `#F2A900` | ⚠ | Stock faible |
| **Nul / Indisponible** | `#FDECEC` | `#D62828` | ✕ | Indisponible |
| **En attente** | `#E3F2FD` | `#14213D` | ⏳ | En attente |
| **Confirmé / Payé** | `#E8F5ED` | `#168B55` | ✓ | Confirmé |
| **Échec** | `#FDECEC` | `#D62828` | ✕ | Échec |
| **Livraison conditionnelle** | `#FFF3E0` | `#F2A900` | ℹ | Conditionnelle |

### 4.5 Navigation
- **Mobile Client/Livreur** : Bottom nav bar (5 items max), hauteur 64px, safe-area inset bottom
- **Desktop Station/Admin** : Sidebar gauche 260px (collapsible à 72px), header fixe 56px
- **Active state** : Fond `#F26B1D` 10% + icône/texte `#F26B1D` + barre latérale 3px `#F26B1D`

### 4.6 Modals & Bottom Sheets
- **Mobile** : Bottom sheet (drag handle, 50% / 90% / full), fond blanc, radius 24px top only
- **Desktop** : Modal centrée, max-width 560px, overlay `rgba(20,33,61,0.5)`
- **Fermeture** : Bouton × + Échap + clic overlay + swipe down (mobile)

### 4.7 Toasts / Snackbars
- **Position** : Bottom center mobile, top right desktop
- **Durée** : 4s (succès/info), 6s (erreur), persistante si action requise
- **Action** : Bouton texte aligné droite (« Réessayer », « Voir », « Fermer »)

### 4.8 Tables (Desktop) → Cards (Mobile)
- **Desktop** : Tableau triable, paginé, actions en ligne
- **Mobile** : Cartes empilées, champs principaux + bouton « Voir détails »

---

## 5. Screen & Flow Specifications (Brand-Critical)

### 5.1 Public Home / Landing
- **Hero** : Fond `#14213D`, logo blanc, tagline orange, CTA primaire « Trouver une bouteille » (#F26B1D)
- **Value props** : 3 cartes — « Stations proches », « Prix transparents », « Paiement Mobile Money »
- **Footer** : Mentions, CGU, contact, réseaux — fond `#14213D`, texte blanc/gris

### 5.2 Auth Flow (Phone + OTP)
- **Écran 1** : Input téléphone (+229 pré-rempli), bouton « Recevoir le code » — illustration légère
- **Écran 2** : 6 inputs OTP (auto-focus), timer renvoi 60s, « Je n'ai pas reçu le code » → renvoi
- **Écran 3 (1re fois)** : Profil minimal (nom, email optionnel), checkbox CGU, bouton « Créer mon compte »

### 5.3 Client Home
- **Header** : Localisation (GPS ou manuelle), bouton modifier
- **Choix opération** : 2 cartes large — « Échange vide/pleine » + « Achat bouteille pleine » — icônes distinctes
- **Commandes récentes** : Liste 3 dernières, badge statut, « Voir tout » → Historique

### 5.4 Capacity & Quantity
- **Capacités** : Grille cartes (6kg, 12kg, 13kg, 50kg…), sélection unique, indisponibles grisées + tooltip
- **Quantité** : Stepper +/−, max = stock dispo, rappel « Bouteille vide requise » (EXCHANGE) ou « Sans bouteille vide » (FULL)

### 5.5 Station Results
- **Carte station** : Nom + quartier, distance, badge dispo, prix affiché pour capacité choisie, « MAJ il y a 15 min »
- **Filtres** : Bottom sheet — Distance, Prix, Disponibilité, Opérations
- **Empty** : Illustration + « Aucune station ne correspond. Élargir la zone ? »

### 5.6 Station Detail
- **Header** : Nom, adresse, horaires, badge vérifié, bouton « Appeler » + « Itinéraire »
- **Offres** : Liste par capacité — Prix, Stock, Conditions échange/consigne
- **Footer** : « Choisir cette offre » (primary) ou « Retour »

### 5.7 Reception Mode
- **Retrait** : Carte primaire, icône magasin, « Gratuit »
- **Livraison** : Carte secondaire (désactivée par défaut), icône camion, « Conditionnelle — non disponible » + tooltip explicatif

### 5.8 Summary / Checkout
- **Lignes** : Opération × Qté × Prix unitaire = Sous-total
- **Frais** : Livraison (si applicable) + Autres frais distincts
- **Total** : Gras, grand, orange `#F26B1D`
- **Rappel obligation** : « Échange : apportez votre bouteille vide » / « Achat : aucune bouteille vide requise »
- **CTA** : « Payer [Total] FCFA » — désactivé si stock invalide

### 5.9 Payment
- **Moyens** : Radio cards — Mobile Money (Moov, MTN, Wave), Carte (si PSP), Espèces (si autorisé station)
- **Champ téléphone** : Pré-rempli si Mobile Money
- **Loading** : Spinner + « Vérification auprès de [Opérateur]… » — pas de faux succès
- **Succès** : Écran vert, code retrait gros, « Présentez ce code en station »

### 5.10 Order Detail / Tracking
- **Statut** : Badge + timeline visuelle (Commandé → Payé → Prêt → Retiré / Livré)
- **Code retrait** : Gros, copiable, QR code optionnel
- **Infos station** : Adresse, horaires, contact, itinéraire
- **Historique** : Liste chronologique, reçu téléchargeable (PDF)

---

## 6. Role-Specific Brand Adaptations

| Espace | Couleur dominante | Navigation | Ton | Composants clés |
|--------|-------------------|------------|-----|-----------------|
| **Client** | Orange `#F26B1D` (actions) + Bleu `#14213D` (confiance) | Bottom bar 5 items | Guide, rassurant | Recherche, cartes station, paiement, suivi |
| **Station** | Bleu `#14213D` (pro) + Vert `#168B55` (stock OK) | Sidebar + top bar | Professionnel, efficace | Dashboard, stocks, commandes, prix, équipe |
| **Livreur** | Orange `#F26B1D` (urgence) + Bleu `#14213D` | Bottom bar 5 items | Opérationnel, clair | Disponibilité, propositions, mission en cours, incidents |
| **Super Admin** | Bleu `#14213D` + Gris `#F7F7F5` | Sidebar large | Analytique, supervisant | KPIs, tableaux, rapports, utilisateurs, audit |

---

## 7. Accessibility Checklist (WCAG 2.1 AA)

- [ ] Contraste texte/ui ≥ 4.5:1 (3:1 pour large text)
- [ ] Focus visible sur tous éléments interactifs (outline 2px `#F26B1D` + offset 2px)
- [ ] Ordre de tabulation logique
- [ ] Labels `aria-label` / `aria-labelledby` sur icônes seules
- [ ] Messages d'erreur `aria-live="polite"` + `role="alert"`
- [ ] `prefers-reduced-motion` respecté
- [ ] `prefers-color-scheme` : pas de dépendance couleur-seule pour info (icônes + texte)
- [ ] Touch targets ≥ 44×44px (48×48px recommandé mobile)
- [ ] Textes redimensionnables 200% sans perte de fonction
- [ ] Langue `lang="fr"` + `dir="ltr"`

---

## 8. PWA-Specific Brand Touchpoints

| Point de contact | Spécification brand |
|------------------|---------------------|
| **App Icon** | 192×192, 512×512 — logo compact sur fond `#14213D`, maskable 40% safe zone |
| **Splash Screen** | Fond `#14213D`, logo centré, animation fade-in 300ms |
| **Install Prompt** | Bottom sheet custom — « Installer GAZ EXPRESS pour un accès rapide » + icône + boutons |
| **Offline Page** | Illustration + « Vous êtes hors ligne. Les recherches nécessitent une connexion. » + bouton « Réessayer » |
| **Push Notification** | Icône badge, titre court, corps actionnable, `actions`: « Voir », « Fermer » |
| **Share Target** | Partage commande → « Partager mon code de retrait » |

---

## 9. Localization & Cultural Adaptation (Bénin / Afrique de l'Ouest)

| Élément | Adaptation |
|---------|------------|
| **Devise** | FCFA — format `3 500 FCFA` (espace insécable, pas de décimales) |
| **Téléphone** | Indicatif `+229` par défaut, format `XX XX XX XX` |
| **Adresses** | Quartier + Rue + Repère (ex. « Akpakpa, Rue 123, Face école primaire ») |
| **Langues** | Français (principal) — prévoir Fon, Yoruba, Bariba pour V2 |
| **Mobile Money** | Moov Money, MTN Mobile Money, Wave — logos officiels, couleurs respectées |
| **Jours fériés** | Calendrier béninois — impact horaires stations |
| **Sens de lecture** | LTR — pas de RTL requis |

---

## 10. Governance & Handoff

### 10.1 Design Tokens (JSON pour dev)
```json
{
  "color": {
    "primary": { "value": "#F26B1D", "type": "color" },
    "primaryDark": { "value": "#E85D1A", "type": "color" },
    "trust": { "value": "#14213D", "type": "color" },
    "success": { "value": "#168B55", "type": "color" },
    "warning": { "value": "#F2A900", "type": "color" },
    "error": { "value": "#D62828", "type": "color" },
    "background": { "value": "#F7F7F5", "type": "color" },
    "surface": { "value": "#FFFFFF", "type": "color" },
    "textPrimary": { "value": "#14213D", "type": "color" },
    "textSecondary": { "value": "#4A4A4A", "type": "color" },
    "textOnPrimary": { "value": "#FFFFFF", "type": "color" },
    "textOnDark": { "value": "#FFFFFF", "type": "color" }
  },
  "spacing": { "xs": "4px", "sm": "8px", "md": "16px", "lg": "24px", "xl": "32px", "2xl": "48px", "3xl": "64px" },
  "radius": { "xs": "4px", "sm": "8px", "md": "12px", "lg": "16px", "xl": "24px", "full": "9999px" },
  "shadow": { "sm": "0 1px 2px rgba(20,33,61,0.06)", "md": "0 4px 12px rgba(20,33,61,0.1)", "lg": "0 12px 28px rgba(20,33,61,0.12)" },
  "typography": {
    "fontFamily": { "base": "Inter, system-ui, sans-serif", "mono": "JetBrains Mono, monospace" },
    "fontSize": { "xs": "12px", "sm": "14px", "base": "16px", "lg": "18px", "xl": "20px", "2xl": "24px", "3xl": "32px", "4xl": "48px" },
    "fontWeight": { "regular": 400, "medium": 500, "semibold": 600, "bold": 700 },
    "lineHeight": { "tight": 1.15, "normal": 1.5, "relaxed": 1.6 }
  },
  "animation": { "fast": "150ms", "normal": "250ms", "slow": "350ms", "easing": "cubic-bezier(0.4, 0, 0.2, 1)" }
}
```

### 10.2 Figma File Structure (recommandé)
```
📁 GAZ EXPRESS Design System
├── 🎨 00 Foundations
│   ├── Colors
│   ├── Typography
│   ├── Spacing
│   ├── Shadows
│   └── Icons
├── 🧩 01 Atoms
│   ├── Buttons
│   ├── Inputs
│   ├── Badges
│   ├── Avatars
│   └── Tooltips
├── 🧱 02 Molecules
│   ├── Cards (Station, Commande, Produit)
│   ├── Form Groups
│   ├── Navigation Items
│   ├── Search/Filter Bar
│   └── Payment Method Card
├── 🏗️ 03 Organisms
│   ├── Headers (Client, Station, Livreur, Admin)
│   ├── Bottom Nav / Sidebar
│   ├── Station List / Map
│   ├── Order Timeline
│   ├── Dashboard Widgets
│   └── Modal / Bottom Sheet
├── 📱 04 Templates
│   ├── Client Flow (7 écrans)
│   ├── Station Flow (8 écrans)
│   ├── Livreur Flow (6 écrans)
│   ├── Admin Flow (10 écrans)
│   └── Public / Auth
├── 🔄 05 Flows & Prototypes
│   ├── Client Nominal
│   ├── Client Errors
│   ├── Station Order Mgmt
│   ├── Livreur Mission
│   └── Admin Supervision
└── 📋 06 Specs & Handoff
    ├── Component Specs
    ├── Screen Annotations
    ├── Responsive Breakpoints
    └── Accessibility Notes
```

### 10.3 Checklist validation maquettes (extrait cahier des charges)
- [ ] Chaque rôle a un espace et navigation distincts
- [ ] Parcours EXCHANGE et FULL_BOTTLE_SALE différenciés visuellement et textuellement
- [ ] Cas d'erreur couverts : stock insuffisant, paiement échec/attente, station indisponible, réseau faible
- [ ] Permissions cohérentes : station ne choisit pas livreur, livreur reçoit proposition exclusive
- [ ] Livraison affichée **conditionnelle**, jamais comme service déjà autorisé
- [ ] Composants, couleurs, typo, espacements, statuts cohérents sur tous écrans
- [ ] Prototype navigable : scénarios nominaux + principaux cas alternatifs
- [ ] Données fictives marquées « Exemple » + paramètres à confirmer signalés

---

## 11. Open Items — À confirmer avant finalisation

| Sujet | Responsable | Échéance |
|-------|-------------|----------|
| Logo vectoriel définitif (SVG) + guidelines | Brand / Dir. Art | Avant maquettes HF |
| Capacités exactes, nomenclature, marques partenaires | Métier / Ops | Avant wireframes |
| Conditions échange, consigne, propriété par station | Juridique / Stations | Avant specs station |
| Prix réels, frais annexes, assiette commission par convention | Finance / Stations | Avant maquettes paiement |
| PSP Mobile Money : frais, délais, remboursements, reversements | Finance / Tech | Avant flow paiement |
| Horaires et zones opérationnelles stations | Ops / Stations | Avant fiche station |
| Règles officielles livraison GPL (véhicules, assurance, formation, équipements, autorisations) | Juridique / Régulateur | Avant module livraison (P2) |
| Règles annulation, expiration réservation, remboursement, rupture après paiement | Juridique / Ops | Avant specs commande |
| Canaux notifications actifs (SMS, email, push, WhatsApp) | Produit / Tech | Avant specs notifications |

---

## 12. Annexes

### 12.1 Références couleur rapides (Tailwind-like)
```css
/* Primary */
--gaz-orange: #F26B1D;
--gaz-orange-dark: #E85D1A;
--gaz-orange-light: #FA9B5C;

/* Trust / Dark */
--gaz-navy: #14213D;
--gaz-navy-light: #1A2A4A;

/* Semantic */
--gaz-success: #168B55;
--gaz-warning: #F2A900;
--gaz-error: #D62828;

/* Neutral */
--gaz-bg: #F7F7F5;
--gaz-white: #FFFFFF;
--gaz-text: #14213D;
--gaz-text-muted: #4A4A4A;
```

### 12.2 Checklist accessibilité par composant
| Composant | Points clés |
|-----------|-------------|
| Button | `type="button"`, focus-visible, `aria-disabled`, loading → `aria-busy` |
| Input | `label` explicite, `aria-describedby` pour error/helper, `autocomplete` pertinent |
| Select | `role="combobox"`, `aria-expanded`, options `role="option"` |
| Modal | `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, focus trap, ESC ferme |
| Toast | `role="status"` (succès) / `role="alert"` (erreur), `aria-live="polite"` |
| Table | `<caption>`, `scope="col/row"`, tri `aria-sort` |
| Tabs | `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls` |
| Accordion | `role="region"`, `aria-expanded`, `aria-controls` |

---

**Fin du document — GAZ EXPRESS Brand Identity & Design System v1.0**  
*Document vivant — à versionner à chaque itération design.*