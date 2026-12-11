# GAZ EXPRESS — Quick Reference Card
*Design System Cheat Sheet v1.0*

---

## 🎨 Colors (Copy-Paste Ready)

```css
/* Primary Actions */
--gaz-orange: #F26B1D;        /* Primary buttons, CTAs */
--gaz-orange-dark: #E85D1A;   /* Hover/Active */
--gaz-orange-light: #FA9B5C;  /* Subtle backgrounds */

/* Trust & Structure */
--gaz-navy: #14213D;          /* Nav, headers, primary text */
--gaz-navy-light: #1A2A4A;    /* Hover states */

/* Semantic */
--gaz-success: #168B55;       /* Success, available */
--gaz-warning: #F2A900;       /* Warning, pending, low stock */
--gaz-error: #D62828;         /* Error, unavailable */

/* Neutrals */
--gaz-bg: #F7F7F5;            /* Page background */
--gaz-white: #FFFFFF;         /* Cards, inputs, modals */
--gaz-text: #14213D;          /* Body text */
--gaz-text-muted: #4A4A4A;    /* Captions, placeholders */
```

---

## 📝 Typography Scale

| Token | Mobile | Desktop | Weight | Use |
|-------|--------|---------|--------|-----|
| `display` | 32px | 48px | 700 | Hero, splash |
| `h1` | 24px | 32px | 600 | Screen titles |
| `h2` | 20px | 24px | 600 | Sections |
| `h3` | 18px | 20px | 500 | Subsections |
| `body-lg` | 16px | 18px | 400 | Important body |
| `body` | 14px | 16px | 400 | Default text |
| `caption` | 12px | 13px | 400 | Meta, helper |
| `button` | 14px | 16px | 600 | All buttons |

**Font**: `Inter` (preload roman + 600) → system fallbacks

---

## 🔘 Button Variants

| Variant | Background | Text | Border | When |
|---------|------------|------|--------|------|
| **Primary** | `#F26B1D` | `#FFF` | None | One per screen — main action |
| **Primary Outline** | Transparent | `#F26B1D` | 2px `#F26B1D` | Secondary but visible |
| **Secondary** | `#14213D` | `#FFF` | None | Nav, "Voir plus", admin actions |
| **Ghost** | Transparent | `#14213D` | None | Links, tertiary |
| **Destructive** | `#D62828` | `#FFF` | None | Delete, cancel, reject |
| **Success** | `#168B55` | `#FFF` | None | Confirm delivery, validate |

**States**: Default → Hover (0.9 opacity) → Active (scale 0.98) → Disabled (0.5 opacity) → Loading (spinner)

---

## 📦 Core Components

### Input Field
```
Height: 48px (mobile) / 44px (desktop)
Padding: 12px 16px
Border: 1px #CCC → Focus: 2px #F26B1D + glow
Radius: 8px
Label above, required = * (obligatoire)
Error: border #D62828 + message below + icon
```

### Cards
| Type | Key Elements |
|------|--------------|
| **Station** | Photo, name, quartier, distance, availability badge, price, operations, "Choisir" btn |
| **Order** | Status icon, ref, date, station, operation, amount, status badge, contextual action |
| **Capacity** | Bottle icon, label (ex. "6 kg"), price, allowed operations badge |
| **Delivery Timeline** | Visual steps: Proposition → Attribuée → En route → Livré |

### Badges (Status Chips)
```css
/* Available */     bg: #E8F5ED  text: #168B55  icon: ✓
/* Low Stock */     bg: #FFF3E0  text: #F2A900  icon: ⚠
/* Unavailable */   bg: #FDECEC  text: #D62828  icon: ✕
/* Pending */       bg: #E3F2FD  text: #14213D  icon: ⏳
/* Confirmed */     bg: #E8F5ED  text: #168B55  icon: ✓
/* Failed */        bg: #FDECEC  text: #D62828  icon: ✕
/* Cond. Delivery */ bg: #FFF3E0  text: #F2A900  icon: ℹ
```

---

## 🧭 Navigation Patterns

| Role | Pattern | Height/Width |
|------|---------|--------------|
| **Client / Livreur (Mobile)** | Bottom bar (5 max) | 64px + safe-area |
| **Station / Admin (Desktop)** | Left sidebar (collapsible) | 260px / 72px |
| **All (Tablet)** | Adaptive — bottom or rail | Context-dependent |

**Active state**: `bg #F26B1D10` + `color #F26B1D` + left border `3px #F26B1D`

---

## 📱 Key Screen Checklist (P0 MVP)

- [ ] **Public Home** — Hero navy, white logo, orange CTA
- [ ] **Auth** — Phone (+229), OTP 6-digit, profile creation
- [ ] **Client Home** — Location, 2 operation cards (Exchange / Full Buy), recent orders
- [ ] **Capacity/Qty** — Grid cards, stepper, exchange reminder
- [ ] **Station List** — Cards with price/distance/availability, filters bottom sheet
- [ ] **Station Detail** — Header verified, offers list, conditions, "Choisir" primary
- [ ] **Reception Mode** — Retrait (primary) vs Livraison (disabled + tooltip)
- [ ] **Summary** — Line items, distinct fees, total orange, obligation reminder
- [ ] **Payment** — Radio cards (Moov/MTN/Wave), loading = real verification, success = big code
- [ ] **Order Detail** — Timeline, big withdrawal code, station info, PDF receipt

---

## 🎭 Voice & Tone Quick Rules

| Do | Don't |
|----|-------|
| « Choisissez votre bouteille » | « Sélectionnez un produit » |
| « Votre paiement est sécurisé » | « Ne vous inquiétez pas » |
| « Stock insuffisant » | « Erreur 404 » |
| « Bienvenue, Marie » | « Salut ! » |
| Prix produit + frais + total séparés | Prix tout-en-un sans détail |

**Glossaire imposé** :
- `EXCHANGE` → « Échange vide contre pleine »
- `FULL_BOTTLE_SALE` → « Achat bouteille pleine »
- `REFILL` → « Recharge (station) » — *si habilitée seulement*
- Code de retrait → « Code à présenter en station »

---

## ♿ Accessibility Non-Negotiables

- [ ] Contrast ≥ 4.5:1 (text), 3:1 (UI)
- [ ] Focus visible: `outline: 2px solid #F26B1D; outline-offset: 2px`
- [ ] Touch targets ≥ 44×44px (48×48 recommended)
- [ ] No color-only info (icon + text for status)
- [ ] `aria-live="polite"` on toasts/errors
- [ ] Respect `prefers-reduced-motion`
- [ ] Labels on all inputs, `aria-label` on icon-only buttons

---

## 🚀 PWA Touchpoints

| Asset | Spec |
|-------|------|
| App Icon | 192×192, 512×512 — logo on `#14213D`, maskable 40% |
| Splash | `#14213D` bg, centered logo, 300ms fade-in |
| Install Prompt | Custom bottom sheet, "Installer GAZ EXPRESS" |
| Offline Page | Illustration + "Hors ligne" + retry button |
| Push | Badge icon, short title, actions: Voir/Fermer |

---

## 🌍 Localization (Bénin)

- **Currency**: `3 500 FCFA` (espace insécable, no decimals)
- **Phone**: `+229 XX XX XX XX`
- **Address**: Quartier + Rue + Repère
- **Mobile Money**: Moov, MTN, Wave — official logos/colors
- **Language**: FR (v1), Fon/Yoruba/Bariba (v2)

---

## 📋 Handoff Checklist

- [ ] Figma file structured (Foundations → Atoms → Molecules → Organisms → Templates → Flows → Specs)
- [ ] Design tokens exported as JSON (this repo: `design-tokens.json`)
- [ ] All P0 screens covered for all 4 roles + public/auth
- [ ] Error/empty/loading states for every list/form
- [ ] Prototype: nominal + main error flows clickable
- [ ] Fictional data marked "Exemple", params to confirm flagged
- [ ] Accessibility annotations on specs

---

## ⚠️ Open Decisions (Blockers)

| Item | Owner | Needed By |
|------|-------|-----------|
| Logo SVG + guidelines | Brand/Art Dir | HF Mockups |
| Exact capacities/names | Business/Ops | Wireframes |
| Exchange/consigne rules per station | Legal/Stations | Station specs |
| Real prices, fees, commission basis | Finance/Stations | Payment mockups |
| PSP details (fees, refunds, settlement) | Finance/Tech | Payment flow |
| Station hours/zones | Ops/Stations | Station detail |
| GPL delivery regulations (vehicles, insurance, permits) | Legal/Regulator | P2 Delivery |
| Cancellation/refund rules | Legal/Ops | Order specs |
| Notification channels (SMS/Email/Push/WhatsApp) | Product/Tech | Notifications |

---

*Keep this card handy. Update with each design iteration.*