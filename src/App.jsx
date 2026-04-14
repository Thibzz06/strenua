import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  CartesianGrid,
} from "recharts";
import {
  Activity,
  Apple,
  Dumbbell,
  Home,
  Plus,
  Trash2,
  Camera,
  Target,
  TrendingUp,
  Flame,
  Beef,
  Wheat,
  Droplet,
  ChefHat,
  Play,
  Check,
  X,
  Edit3,
  Sparkles,
  Settings,
  ArrowRight,
  ArrowLeft,
  User,
  Star,
  Download,
  Upload,
} from "lucide-react";

/* =========================================================================
   STRENUA — Suivi de prise de masse (Calisthenics)
   Une app React complète, locale (localStorage), avec :
   - Dashboard
   - Suivi du poids (graphique + notes + objectif + analyse auto)
   - Nutrition (base intégrée, saisie manuelle, analyse photo d'étiquette via API Claude, recettes)
   - Séances (log, programmes push/pull/legs générés, programme jambes débutant)
   ========================================================================= */

// ---------- Constantes & profil par défaut ----------
const DEFAULT_PROFILE = {
  name: "Thibaut",
  sex: "male", // male | female
  age: 20,
  height: 192,
  startWeight: 68.5,
  goalWeight: 78,
  goal: "prise_de_masse", // prise_de_masse | maintien | perte
  activity: 1.55, // 1.2 sédentaire | 1.375 léger | 1.55 modéré | 1.725 intense | 1.9 très intense
  level: { pushups: 15, pullups: 12, dips: 9 },
  onboarded: true, // false = afficher l'onboarding au premier lancement
};

// Niveaux d'activité avec libellé pour l'UI
const ACTIVITY_LEVELS = [
  { value: 1.2, label: "Sédentaire", desc: "Bureau, peu de marche" },
  { value: 1.375, label: "Léger", desc: "Sport 1-3×/sem" },
  { value: 1.55, label: "Modéré", desc: "Sport 3-5×/sem" },
  { value: 1.725, label: "Intense", desc: "Sport 6-7×/sem" },
  { value: 1.9, label: "Très intense", desc: "Sport quotidien + travail physique" },
];

// Calcul TDEE (Mifflin-St Jeor)
function computeTargets(profile, currentWeight) {
  const w = currentWeight || profile.startWeight;
  const h = profile.height;
  const age = profile.age || 20;
  const activity = profile.activity || 1.55;
  // Mifflin-St Jeor : +5 pour homme, -161 pour femme
  const sexOffset = profile.sex === "female" ? -161 : 5;
  const bmr = 10 * w + 6.25 * h - 5 * age + sexOffset;
  const tdee = Math.round(bmr * activity);
  let kcal = tdee;
  if (profile.goal === "prise_de_masse") kcal = tdee + 400;
  if (profile.goal === "perte") kcal = tdee - 400;
  // Macros : 2g prot/kg, 1g lipides/kg, reste glucides
  const protein = Math.round(w * 2);
  const fat = Math.round(w * 1);
  const remainingKcal = kcal - (protein * 4 + fat * 9);
  const carbs = Math.max(0, Math.round(remainingKcal / 4));
  return { kcal, protein, carbs, fat, tdee };
}

// ---------- Base alimentaire locale (valeurs /100g ou /100ml) ----------
const FOOD_DB = [
  // Féculents
  { name: "Riz blanc cuit", kcal: 130, p: 2.7, c: 28, f: 0.3, unit: "g" },
  { name: "Pâtes cuites", kcal: 158, p: 5.8, c: 31, f: 0.9, unit: "g" },
  { name: "Pain complet", kcal: 247, p: 13, c: 41, f: 3.4, unit: "g" },
  { name: "Flocons d'avoine", kcal: 379, p: 13, c: 68, f: 7, unit: "g" },
  { name: "Pomme de terre cuite", kcal: 87, p: 1.9, c: 20, f: 0.1, unit: "g" },
  { name: "Patate douce cuite", kcal: 90, p: 2, c: 21, f: 0.1, unit: "g" },
  { name: "Semoule cuite", kcal: 112, p: 3.8, c: 23, f: 0.2, unit: "g" },
  { name: "Quinoa cuit", kcal: 120, p: 4.4, c: 21, f: 1.9, unit: "g" },
  // Protéines
  { name: "Blanc de poulet", kcal: 110, p: 23, c: 0, f: 1.5, unit: "g" },
  { name: "Œuf entier", kcal: 155, p: 13, c: 1.1, f: 11, unit: "g" },
  { name: "Thon au naturel", kcal: 116, p: 26, c: 0, f: 1, unit: "g" },
  { name: "Steak haché 5%", kcal: 121, p: 21, c: 0, f: 4, unit: "g" },
  { name: "Saumon", kcal: 208, p: 20, c: 0, f: 13, unit: "g" },
  { name: "Jambon blanc", kcal: 115, p: 20, c: 1, f: 3.5, unit: "g" },
  { name: "Lentilles cuites", kcal: 116, p: 9, c: 20, f: 0.4, unit: "g" },
  { name: "Pois chiches cuits", kcal: 164, p: 8.9, c: 27, f: 2.6, unit: "g" },
  { name: "Tofu", kcal: 144, p: 17, c: 3, f: 9, unit: "g" },
  // Laitages
  { name: "Fromage blanc 0%", kcal: 45, p: 8, c: 4, f: 0.1, unit: "g" },
  { name: "Yaourt grec", kcal: 97, p: 9, c: 3.6, f: 5, unit: "g" },
  { name: "Lait demi-écrémé", kcal: 46, p: 3.2, c: 4.8, f: 1.5, unit: "ml" },
  { name: "Skyr", kcal: 58, p: 11, c: 3.5, f: 0.2, unit: "g" },
  { name: "Comté", kcal: 410, p: 28, c: 0, f: 33, unit: "g" },
  { name: "Mozzarella", kcal: 253, p: 18, c: 2.5, f: 19, unit: "g" },
  // Fruits & légumes
  { name: "Banane", kcal: 89, p: 1.1, c: 23, f: 0.3, unit: "g" },
  { name: "Pomme", kcal: 52, p: 0.3, c: 14, f: 0.2, unit: "g" },
  { name: "Avocat", kcal: 160, p: 2, c: 9, f: 15, unit: "g" },
  { name: "Brocoli cuit", kcal: 35, p: 2.4, c: 7, f: 0.4, unit: "g" },
  { name: "Épinards", kcal: 23, p: 2.9, c: 3.6, f: 0.4, unit: "g" },
  // Gras & divers
  { name: "Huile d'olive", kcal: 884, p: 0, c: 0, f: 100, unit: "ml" },
  { name: "Beurre de cacahuète", kcal: 588, p: 25, c: 20, f: 50, unit: "g" },
  { name: "Amandes", kcal: 579, p: 21, c: 22, f: 50, unit: "g" },
  { name: "Noix", kcal: 654, p: 15, c: 14, f: 65, unit: "g" },
  { name: "Miel", kcal: 304, p: 0.3, c: 82, f: 0, unit: "g" },
  { name: "Chocolat noir 70%", kcal: 598, p: 7.8, c: 46, f: 43, unit: "g" },
  { name: "Whey (1 dose 30g)", kcal: 120, p: 24, c: 2, f: 1.5, unit: "g" },
];

// ---------- Recettes prise de masse ----------
const RECIPES = [
  {
    name: "Bowl poulet-riz-avocat",
    kcal: 780,
    p: 55,
    c: 75,
    f: 25,
    tags: ["rapide", "proteine"],
    time: "15 min",
    price: "€€",
    ingredients: [
      "150g blanc de poulet",
      "100g riz (cru)",
      "1/2 avocat",
      "Brocoli à volonté",
      "1 c.s huile d'olive",
      "Épices cajun",
    ],
    steps: [
      "Cuire le riz (10 min).",
      "Saisir le poulet coupé en dés avec les épices.",
      "Vapeur le brocoli 5 min.",
      "Assembler dans un bowl, ajouter l'avocat et un filet d'huile.",
    ],
  },
  {
    name: "Porridge masse (avoine + whey + banane)",
    kcal: 650,
    p: 42,
    c: 85,
    f: 14,
    tags: ["rapide", "pas_cher", "proteine"],
    time: "8 min",
    price: "€",
    ingredients: [
      "80g flocons d'avoine",
      "300ml lait demi-écrémé",
      "1 dose whey (30g)",
      "1 banane",
      "1 c.s beurre de cacahuète",
    ],
    steps: [
      "Chauffer le lait + flocons 3 min à feu doux.",
      "Hors du feu, incorporer la whey.",
      "Ajouter la banane en rondelles + beurre de cacahuète.",
    ],
  },
  {
    name: "Pâtes bolognaise maison",
    kcal: 850,
    p: 50,
    c: 100,
    f: 22,
    tags: ["pas_cher", "proteine"],
    time: "25 min",
    price: "€",
    ingredients: [
      "120g pâtes (crues)",
      "150g steak haché 5%",
      "200g coulis de tomate",
      "1 oignon, ail",
      "Parmesan",
    ],
    steps: [
      "Faire revenir oignon + ail.",
      "Ajouter la viande, cuire 5 min.",
      "Verser le coulis, laisser mijoter 10 min.",
      "Cuire les pâtes, mélanger, parmesan.",
    ],
  },
  {
    name: "Omelette 4 œufs + fromage + pain",
    kcal: 720,
    p: 45,
    c: 40,
    f: 38,
    tags: ["rapide", "proteine"],
    time: "10 min",
    price: "€",
    ingredients: [
      "4 œufs",
      "40g comté",
      "80g pain complet",
      "Herbes",
    ],
    steps: [
      "Battre les œufs avec herbes et fromage râpé.",
      "Cuire à feu moyen 4 min.",
      "Servir avec le pain grillé.",
    ],
  },
  {
    name: "Wrap thon-avocat",
    kcal: 600,
    p: 38,
    c: 55,
    f: 22,
    tags: ["rapide", "pas_cher"],
    time: "7 min",
    price: "€",
    ingredients: [
      "2 tortillas",
      "1 boîte thon au naturel",
      "1/2 avocat",
      "Salade, tomate",
      "Fromage blanc 0% (sauce)",
    ],
    steps: [
      "Écraser l'avocat avec le thon et le fromage blanc.",
      "Garnir les tortillas, rouler, déguster.",
    ],
  },
  {
    name: "Shake post-training",
    kcal: 450,
    p: 40,
    c: 60,
    f: 8,
    tags: ["rapide", "proteine"],
    time: "3 min",
    price: "€€",
    ingredients: [
      "1 dose whey",
      "1 banane",
      "40g flocons d'avoine",
      "300ml lait",
      "1 c.c miel",
    ],
    steps: ["Tout mettre au blender et mixer 30 secondes."],
  },
];

// ---------- Programmes ----------
const EXERCISES = {
  // ========== Échauffement global (placé en 1er dans chaque séance) ==========
  tractions_scap: {
    name: "Tractions scapulaires",
    muscles: "Trapèzes inférieurs, rétracteurs",
    type: "bodyweight",
    sets: 3, repsMin: 10, repsMax: 15, rest: 60,
    tip: "Bras tendus suspendus à la barre. Baisse les épaules en resserrant uniquement les omoplates, sans plier les coudes.",
    why: "Compense l'absence de rowing et prévient les blessures d'épaules en activant les stabilisateurs.",
    whyHere: "Échauffement global placé en tout début de séance pour réveiller les rétracteurs et préparer les épaules aux tractions et aux dips.",
    isWarmup: true,
  },

  // ========== Séance A : Puissance haut & volume jambes ==========
  tractions_pro: {
    name: "Tractions pronation",
    muscles: "Dos (grand dorsal), biceps",
    type: "bodyweight",
    sets: 3, repsMin: 7, repsMax: 9, rest: 120,
    tip: "Paumes vers l'avant, prise légèrement plus large que les épaules. Amène la poitrine vers la barre, descente contrôlée.",
    why: "Développer la largeur du dos pour créer la carrure en V.",
    whyHere: "C'est l'exercice le plus difficile et le plus taxant nerveusement (surtout avec tes longs leviers). Il doit être fait en tout début de séance, quand tu as 100% de ton énergie.",
  },
  dips_penche: {
    name: "Dips buste penché",
    muscles: "Pectoraux, triceps",
    type: "bodyweight",
    sets: 3, repsMin: 6, repsMax: 8, rest: 120,
    tip: "Buste incliné vers l'avant pour cibler les pectoraux. Descends lentement jusqu'à sentir l'étirement.",
    why: "Poussée lourde pour étirer et matraquer les pectoraux en profondeur.",
    whyHere: "On alterne ! Après avoir tiré (dos), tu pousses (pecs). Ton dos récupère activement pendant que tu attaques ton deuxième gros polyarticulaire.",
  },
  presse_cuisses: {
    name: "Presse à cuisses",
    muscles: "Quadriceps, fessiers",
    type: "machine",
    sets: 4, repsMin: 10, repsMax: 12, rest: 120, increment: 5,
    tip: "Pieds largeur épaules. Descends jusqu'à 90° au genou, ne verrouille pas en haut pour garder la tension.",
    why: "Développer la masse globale du bas du corps en chargeant lourd, sans risquer de blesser le bas du dos — avantage crucial pour ta grande taille.",
    whyHere: "Le haut du corps a eu sa dose de lourd. On passe au bas pendant que le haut commence à fatiguer, ça optimise ton temps et garde ton énergie pour le polyarticulaire le plus chargeable.",
  },
  leg_curl: {
    name: "Leg curl",
    muscles: "Ischio-jambiers",
    type: "machine",
    sets: 3, repsMin: 12, repsMax: 15, rest: 90, increment: 2.5,
    tip: "Flexion complète, pause 1 sec en contraction. Contrôle le retour sur 2-3 secondes.",
    why: "Équilibrer la jambe de profil et renforcer l'arrière de la cuisse.",
    whyHere: "Mouvement d'isolation pure. Il vient juste après la presse (polyarticulaire) pour finir de vider les jambes sans épuiser le système nerveux.",
  },
  extensions_mollets: {
    name: "Extensions de mollets",
    muscles: "Mollets (triceps sural)",
    type: "machine",
    sets: 4, repsMin: 15, repsMax: 20, rest: 90, increment: 5,
    tip: "À la presse à cuisses : pousse uniquement avec la pointe des pieds, amplitude maximale. Pause 1 sec en haut, descente contrôlée pour étirer.",
    why: "Développer le volume des mollets, point faible classique du grand ectomorphe.",
    whyHere: "Placé après le leg curl : tu es encore en position presse, ça enchaîne sans perdre de temps. Les mollets récupèrent vite, d'où les reps élevées.",
  },
  curl_biceps: {
    name: "Curl biceps",
    muscles: "Biceps",
    type: "machine",
    sets: 3, repsMin: 10, repsMax: 12, rest: 90, increment: 1,
    tip: "Paumes vers le haut, coudes collés au corps. Contraction franche en haut, pas de balancier.",
    why: "Gagner en épaisseur et cibler spécifiquement les bras.",
    whyHere: "Tes biceps ont déjà été pré-fatigués par les tractions en début de séance. On les achève ici en isolation, à un moment où tu n'as plus besoin d'eux pour des mouvements lourds.",
  },
  releves_jambes: {
    name: "Relevés de jambes",
    muscles: "Abdos, fléchisseurs de hanche",
    type: "bodyweight",
    sets: 3, repsMin: 10, repsMax: 12, rest: 90,
    tip: "À la chaise romaine ou suspendu à la barre. Jambes tendues pour la version avancée, sinon genoux pliés.",
    why: "Renforcer le tronc pour une meilleure stabilité globale.",
    whyHere: "Les abdos sont ton gainage naturel. Si tu les fatigues au début, tu n'auras plus de stabilité pour tes dips ou ta presse. Ils se font toujours à la toute fin.",
  },

  // ========== Séance B : Épaisseur haut & isolation ==========
  tractions_sup: {
    name: "Tractions supination",
    muscles: "Dos (épaisseur), biceps",
    type: "bodyweight",
    sets: 3, repsMin: 7, repsMax: 9, rest: 120,
    tip: "Paumes vers toi, prise écart épaules. Tire jusqu'à passer le menton au-dessus de la barre.",
    why: "Maximiser la force brute et recruter massivement la masse des bras.",
    whyHere: "Tout comme la séance A, on commence par le mouvement de poids du corps le plus lourd quand ton système nerveux est complètement frais.",
  },
  pompes_declinees: {
    name: "Pompes déclinées",
    muscles: "Haut des pecs, épaules",
    type: "bodyweight",
    sets: 3, repsMin: 10, repsMax: 12, rest: 90,
    tip: "Pieds surélevés sur une chaise. Descente lente jusqu'à effleurer le sol.",
    why: "Remplir le haut du buste et compenser l'absence de mouvements dédiés uniquement aux épaules.",
    whyHere: "C'est le mouvement de poussée principal de cette séance. Il s'enchaîne bien après le tirage du dos.",
  },
  leg_extension: {
    name: "Leg extension",
    muscles: "Quadriceps",
    type: "machine",
    sets: 3, repsMin: 12, repsMax: 15, rest: 90, increment: 2.5,
    tip: "Extension complète en haut, pause 1 sec. Descente contrôlée sur 2-3 secondes.",
    why: "Créer une brûlure musculaire ciblée pour le volume des cuisses.",
    whyHere: "Mouvement d'isolation pour les jambes. Placé au milieu de la séance, il permet au haut du corps de se reposer totalement avant la fin de l'entraînement.",
  },
  dips_droit: {
    name: "Dips buste droit",
    muscles: "Triceps, pecs inférieurs",
    type: "bodyweight",
    sets: 3, repsMin: 6, repsMax: 8, rest: 120,
    tip: "Buste vertical pour cibler les triceps. Coudes près du corps, descente contrôlée jusqu'à 90°.",
    why: "Donner du volume aux bras. Le triceps = 2/3 de la taille du bras, c'est lui qui remplit les t-shirts.",
    whyHere: "Tes triceps ont déjà un peu chauffé avec les pompes, mais ils se sont reposés pendant le leg extension. Ils sont prêts à prendre lourd.",
  },
  curl_marteau: {
    name: "Curl marteau",
    muscles: "Brachial, avant-bras",
    type: "machine",
    sets: 3, repsMin: 10, repsMax: 12, rest: 90, increment: 1,
    tip: "Paumes face à face, coudes fixes. Mouvement strict, pas de balancier.",
    why: "Donner un aspect massif aux bras vus de profil et renforcer la poigne.",
    whyHere: "Exercice de finition (isolation pure) parfait pour clôturer le travail des bras.",
  },
  extensions_lombaires: {
    name: "Extensions lombaires inversées",
    muscles: "Lombaires, fessiers",
    type: "bodyweight",
    sets: 3, repsMin: 12, repsMax: 15, rest: 90,
    tip: "Allongé sur le ventre sur un banc, bassin au bord, jambes dans le vide. Relève les jambes tendues jusqu'à l'alignement, pause 1 sec, contrôle la descente.",
    why: "Renforcer la chaîne postérieure (lombaires + fessiers). Remplace le superman en protégeant les disques intervertébraux.",
    whyHere: "Placé en fin de séance pour verrouiller la posture. Essentiel pour le grand gabarit ectomorphe dont le bas du dos est souvent sous-développé.",
  },
  lsit: {
    name: "Tuck L-sit (ou crunch poulie)",
    muscles: "Abdominaux profonds, gainage",
    type: "bodyweight",
    sets: 3, repsMin: 10, repsMax: 12, rest: 90,
    tip: "Sur chaise romaine ou parallettes, jambes groupées (tuck) puis tendues quand tu progresses. En isométrique, mesure le temps max. Sinon crunch poulie pour la variante concentrique.",
    why: "Travailler la compression du ventre et la force isométrique profonde. Gainage extrême.",
    whyHere: "Même logique qu'à la séance A : on termine par le core, une fois que tout le reste a été travaillé, pour ne pas désactiver le gainage naturel en début de séance.",
  },
};

const SESSIONS_BASE = {
  A: {
    name: "Séance A",
    subtitle: "Puissance haut & volume jambes",
    color: "#7fa689",
    focus: "Échauffement · Dos · Pecs · Jambes complet · Mollets · Biceps · Abdos",
    exercises: [
      "tractions_scap",
      "tractions_pro",
      "dips_penche",
      "presse_cuisses",
      "leg_curl",
      "extensions_mollets",
      "curl_biceps",
      "releves_jambes",
    ],
  },
  B: {
    name: "Séance B",
    subtitle: "Épaisseur haut & isolation",
    color: "#3d5c47",
    focus: "Échauffement · Dos · Pecs · Quadriceps · Triceps · Biceps · Lombaires · Core",
    exercises: [
      "tractions_scap",
      "tractions_sup",
      "pompes_declinees",
      "leg_extension",
      "dips_droit",
      "curl_marteau",
      "extensions_lombaires",
      "lsit",
    ],
  },
};

// Illustrations par exercice (PNG embarqués en base64)
const EX_ICONS = {
  tractions_pro: "data:image/png;base64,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",
  dips_penche: "data:image/png;base64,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",
  presse_cuisses: "data:image/png;base64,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/LA+VttQW1vbUDexpSVWVRWNhKtjVaYwIuEQMl4Tq64BjxcE11599cqrO65MpdL5Qj6fy6VS6Xg83tfXl85k2juWptIpADQt35prrL3t1lvU1dQo5VpGcdpXqQA+8K40adIEDGauOPPL778PmmZPb8+StrboSiuSHkErjDYfZ7i5KTdFLr/mKMPsqMILwYG2Nk+lvPzKq0ppIbhtF3bYfjvTMLO5TJCH3n733YVLlk6aPK23q2uT9ddZfdVVkon+s/58xudfffX1vLktkyd3ty458+yzH7jvHmk7TKorL754l732zWezzc2Tfvpp7pX//NeVF84qONKbCPGrsx1DkoNEoEEhoOu6lul/94MP3//k46YJE7s6utZZc+1tt9uhdWl7XV39/Q89eua5F1TVVDv5ArjkKJubwjItn2HEYrFwOFJbU10di85YYcaEhrqmpuaqqmgwEAiFQsFgMBgMGUKYhqitiQHElnWD2nXyggFpBGaARip1DHntZKXBmwgAK6+yUuFhu1rwbD73zXffrrbSikqTYDjECR1tTnRlvDncHI8dEopRF7fSI/ZmjCtFAKZhZnL5z7/4MhqrzufytTWxbbfeSipHCE4An336mWmaRKRcuf022wrOgJQv4Lvm6n/te9Ahyb7+hqbGdz7++OIrr7ji4ov7E30zp6/wr8svO+3PZ/tNo2Vyy33337/eOuvss9sutp03TONXpM89ostKGsxi4hdQKwkEnPPbbr9TWJYESiXil/zt/JDfn0RMpjK333V30+QpgVCIEwhkBNpV0nUd5apEOtfdF5+3YJHjOiRf1MqxLIsxVhWOBEOhSDjcUN9QVRWd0FhXHYvV19cHQ6G6urpIOBwIBAKBgGmawWAQSpOPAZhh+kumihESAmiliUhpzRAJ0eNT4AymTp3mdVMKw2hdsmS4BHiPOfa0xzKVz2D2sGXsvhHS5zC8EbkoXqhcx+D8408+bl26tK5xYmdPz4brrj118mQnn7FMs6ev95NPPgkFQ67jBgPBLTbdHEibplHI51dbacVZZ591+pl/DgR9E1qa73n0oY022fgPO+6U7Ov54x57fv7F1w8+/PCUKdNqYrWXXXrZOmus3jKxWUnXMMQyejArMPLlguWQXVIEIYBGBL/P/8UXX3700Yf1kyf39fWtuOL0P+yyczrZO6mp/tFHn+zsbKufNCmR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",
  leg_curl: "data:image/png;base64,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edcHxoFJQI1ghg0ZHNrbWmvGUZHRAAL5etwGvdoCiCH2udFGBUrZTuSz+Qvf+2BONJowCt1MfspxxwjErO8yIY3BaCz+3oef3HnvfZVV/T3XFRyZMSdOmiQZSs60NsTFk8+/0JnJ9k8m3VyuqqJim9GjPd/njAER59IUwZp194fo+nODTKLPddi+cYIhGgAC0qShta3ZtvhZp5586qknjR46srOzzTPg2LblOJ6vX339rftnznzupZeamlpKyssrK6tjsRhplcvlmppbSkpLtNFIFItFV61eedLkyVOmTG5va2UCAYkJxhnTvpbcGj586LnnnDXh6Ak3//eWR2c9umLxosrq6ngklgtM3nVl3ImUxH/2q181/uKXJ59wPDDQSmsToGCsUFhfUKUBGH75A1LYxAMBA62iyF969dX2js6Bg8paWtq32XbrvX6wZybXKThjjANRJpP97e9+z6SNnHOGHe2tO+yw/Z677+65eUTGhci47ouvvGI5ThAox4m0NDU8+eRTp59ycj6f48iUMXwdX3gPUNfeiWMLMmWNMZn2VouRLXlrW+OxE498+rFHLrvkL6MHD053tDCERCJKDB6aNfvYKVOOmzLlgYceYowNGzakLJV0JG9vblyxdLGbyxx68LjL//53wZgUXKvA4uy4YycSGcGZbdu2bQsmOHIhJSILPDebzVRVVlzypz88+tCDJxx3TLazralulTB+Kuq4bp7bNkbsX1/8xzPOv+Cjjz/lgjtWRAS8AP4DBsBgEX4n9epuCiU/IkYisYznPff885bjEJjOdMdxxx2XSqRUoImYUoaQ/e5PF38+f14imfB8T3IW+N6kY4+NRyNKK21MPBp94423Pvns81g8TogGwI7GrrjymvmLlnImtSYOnHpd+A2BFm2JHtLRI0fusuMOrU2NXCBK1t7ePmLEiGxnOt2Rjcfi8UTqyWefOeTI8WddeNEHH39SUV09cPCQeCzuu1796tV1K5ZXlZeec+bpD8984K6br/vss08aGuqTiXhjfd2+e/9gt513bG9pFoJrFWityZDRxJAzzhhnUvLAz+fzmaGDav79z3/Ofvihcfvs3dpQ56XbU5GoCQznol9NzdMvPD/x+Ml//svfVyxfxW2BBNoEUMBrgI2FLTCEgMaAzeXbb7/74YcfpVKJdLqzsqLs4IN+pJVPWpOGWCx+99Rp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",
  curl_biceps: "data:image/png;base64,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",
  releves_jambes: "data:image/png;base64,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",
  tractions_sup: "data:image/png;base64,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",
  pompes_declinees: "data:image/png;base64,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",
  leg_extension: "data:image/png;base64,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",
  dips_droit: "data:image/png;base64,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",
  curl_marteau: "data:image/png;base64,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",
  lsit: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAALQAAAC0CAIAAACyr5FlAABT+ElEQVR42u29d4BkR3E/XlXd771Jm9PlqLvT3SmdIsqAkBFIMkEgwICxwVhg4/DDNg5fY8sYg21sorFJJoMx2DKYIIIRQhlJp9NJp3DS6cJevtu9TRNe6K76/dFvZmd3Z3dnLwhhb3t8rHZn3rzXXV1d9amqT6GIwPyYH40GzU/B/JgXjvkxLxzzY1445se8cMyPeeGYH/PCMT/mhWN+zAvH/JgXjvkxLxzzY37MC8f8mBeO+TEvHPNjXjjmx7xwnIohIvM5K7MOZmbmSb/UU94kLECEiAAAOHGWm1+P2s/phWZ9GwC6b0MEnOmdMPnP0vzN1O5nhmepv2H3NhGZ4Smqn5pOBBGRmry3mW+j4RumPt1015xhURCxWCwqpfL5/EzC8WyOyTM+7URNkCEBrvsZEAgQTqlumFUyTsqVJz3CrE/0LKhD/dzRbFJVHCBOIAQQQCT9ZW1CJ+gbqqobPO75mnntT+TKp06kTvB+pj4y1Q6LmYXDvYcFcNKqNHdAnMBWq8mFIAqIsxdYRBiEhQnRXRkR3f8zs5OOGTT/XKdyOh0+6StOiric4EVEhIhOcA+452pomelpLjR+sNc+M+nqTT5Yk58SEQBhZve01gqz8TwPycMpZrMAGGtEWJMSFiQUST9bP1n1dz71lG3mYJ7ZmK27iEx/zWYnrfnpnW5FGn6q9p76P0362c1Ps8IhUrMPn6XNgYggQkSGLQJ6WgOohGXnM7v6+/uPDR07duwYES1csGDxkiUrV67qbM0DQCVKxCZaa6wOEZl51poxSN1fmXlmFTjddzU/M6fOmmn+W9xfrbVuX9W/f3qbQxp5BqfwGRhAjLG+HwDAtu1Pf/Pb37njjjt27eofGxtDkDiMADEIAs/zOrs6L7n44pe97JevuvIyhV65XA6C4LiF9VlYoYb7+KR8bzN7r5n3NLyZycqEWQDH34rP0rGCItZa43nBjl27Pvjhj95+x51HB4ey+UK+pS2XCZDZ2UyWOY7jkZGRcrkEgs+/7Hm/946bLr/ssiRJmNnzvJO41lM1bf2lHSowPlEo0xtSOB30Un/B45ve5iVjhnlBxLGxMUQsFAqzCIeAIKXGKDYnj7V9MOspWJtxAQRhZlaK2FoB0lp97T9uef8HPnD46LGOzo7W1tYkTuIkPjZwVKxhBhbxg6C1rbWl0Jov5AcGjw0cPWbi6O03vfXP/vhdCiyABUAkIqSanTGz3z8nUZpqkDY80SeZNydoNDw7+qw54RAAcCst7nBpcvqmw1hmQGmqm0+SOA4yub/+wAf/7u8/sGLlaj+TEZGxkaHBgSO9PT3nnLlh1aoV+Xx+rFg+cPDQ7j39e/b0+0G2tbVFB/k4to8/svXXf/V1H/3gBwgZkQQAiBQqBJlBCE6KcDRc5hPRXT8v4SgWiwAwSThmxjmkXnpmtWvmClQjIgCyTYJM7h8/9OEPffijp61Zh0RJFO3b29/X2/2uP/iDG1/1ypXLl1F1/1mAYqm8+aEt/3XLf33v1luVX87kW84+54wvf/lLa1av/MP/7/eiKCKtEFFS3OTUmhTPpr1yqu3WpmwOQUFETDVHU4di81hCvUPBzHEcZzKZ//nxj1/z+l9dumqNAFQqpcGjR9/0xjf80R+8c2F3p4g1JrbWIipmy4Kep30vAIAtD2995x/9yY49/V2dHcJ8+OD+//j61y67+OIoibVSmDqwON3D127j+PCb5p3SU6o5mr/549AcDY4VASFEAG4c5zhBzxvRgZ6AICwAUCyXb7jhxr2Hj3jZvDAfPXLwH/7ub99446sMs4lCT5O1Rvu+MIsIMzAzgTJsc/l8sVh67Zt+fcuWLUuWLd27e/eZZ5zxn9/4uq+VIkAkd97PDGnMC0dNOBBxUmyFZrvV8THD32owQ5O3ggAoLMxE9NM77n78yacymaz2vH17+3//d37njTe+arRYNFFFEykkRcqydTdAREop0uh5qjQ6ks36//zRj/T2dA8ODC5YsuSJp3c88OBm3/OSJAbgqaZA/X3WW6wNx8zTgdOPhh+Zdlpn+9KZJbjJKzS84KyrRtNBejJHeW/yzthJNI4HUb7/wx/42RxpPXj00HmbznrH228qlsseYeAHiggAgRSgAtJAGolIKRcIUJ4ulYrLFi98202/OVYsIqnE8ue++EUGsDaBaaS5oaA03ItTQ9jNTOikBXv2jc0mkY9JN9nwU3QcEjCDHMwsyOyOFEQAMFGoFB07Nrx16zbSnjE2rJTf+pY3t2QzJOx7GhGRlKAS0kBaSKUvREYCJFLK87wwHHvBC65s72gvlcNMNv/Itm2HDx/I+B5b06TUNrmN5qTqp17w2XRDjiOWxMxTP0XPJjRKUI2zilhrAdX9mx/ct/9AvtBaqVT6urvP37TJmMTzFCGCsIggkgBaRAYURAZgQAYQIlTK09qaZFFf37q168bGSm1tbYcPH37q6R3Ky0xFYmpbZNaR3u2UmNZctfeJmCDH9121N8/J4IBporI05UwRrAVXZNqHxBnHtKpY0H0FIOhMAABPPvVUaGLUVKlUFvb0LFuyJIkTy1ZQWFhQGJhAFAAhoAgBEKJ7DkQSJECvkMuvWb0iTipCVI7No49vB1DOtEEQBEGs+xek9mDTqYpJdsnMxkQz6zfJvmk4gTOon0mfmkFLzfA4kyytujV1e6Y5zeESJty+PdmwQGpsCIgIA0C5UiZNFtiYpK+3z/e0Mca5SEiISgQtoigAVVU86O5QhJmdncFi16xerQk8T3t+ZvPmLXWotVQ9rlQwAeVUbPTnyJj15qeRY0GEqR/VDbUZYc0qPRUzNX7N4eFhFCAkFuno6gQAz/eJBJEchE/gzNfJj+ce0VqbyWQYeMPG05WiKAyz2czwyIiM3zmOQzWCgAgyh+n7X4NxHbcZMO0h1HwiSfNCkaamSrqB89mctZYAUNJViZMYkDC1TRoALXWxLhQRENCoR4ZHEIAIhIW0FgDDwCzCwCzuBxFI//0/mW48o2OCzQrHqbaupS7ksWLFChQQy1p7e/cdMAxBkBERa1lSp7fB7q0eoaiVFmYA6O3pAmutSbSnduzccfjoACJaZitsgS2wIFQFQwT+7yajT3esNDScaGaLtyFwNBU7ahIPEIdz1H3LujVrtVJibT6f392/Z9+BA57WzExKI6rU7gQiQBQgQPcDsGCaRCjKUyaJN55++to1q4eHh1ra2g8ePPKFL37Z9wMRsJYJaRKUPrPnOdUSbPiYUz3VWY3TSQDrdBecFfKaKwg2gz07fTC5obeCeNJPk4bzpIhAZNWqVYsXLa6UK5lMZu/+/XfcfTcRWVtTMY1NhPq6CQSKk7iQb/uV178urFSAub2985Of+sxTT+/UWhMRAFVtWap7nUwb8BffNKl6qDMLhzgE4tQ/MykVx1Fvd+e555wTVkLf9/0guP322wFAeYqZpzsI6xKRUJx0ECZJ+RW//LJNm84ZGRnJF3JhFH3ui19AosRYW02VljSl/eSgW8+C39EMUnBK77DBHmoEh5wKXyV9gOuvvdZaw8zt7R333nvfM3v6A89vgMo12qxEZJm1VkmSdLZ2vPAFLwyjUAA7u7q+8R//+czOnblsxqWnTIHCj9+mOz546sS/q5kvPd57k6aOFXc2VaEEOI57munQTfW7wyCU0p6IXH7Z89atWloeHSrkssMjI9/69ncQUdiAGEBmBMb03gWqL0lfwNYjCCMTZFu+8+PbPvbxT7a3d1WiWGVypUr5wP59iKCUS10WxPpXY3Nh0iPMun3r3z/dlm0yeHl8YjfpGyfZFuO3VI8AOkOu9poAX89ukOKp2xI1teEMSmNMIZ/7ldfeEJZHgbm1re0HP/hhJY6UUu4QsC66msqsAzrThyKFSmGSREp5CdA/ffyTACrwPd/TlUqpr69v3dq1zAwiCEJVkfzfDVw0m7ZX57hJqgiaC7w1kKpTZHZUD7CXv/wVfX29cRyvW7du4Nix+x/YjOQzSx3QWV1UAWF2iB6ICAsiZjL+9u1PPrNzR3tbQROWR4cDRZ/6xCd6e/tcxj0SpU7xqbQYnjtVcbPHGutfOK192VBzjL9O9TMopZLE9PT0XvvSa5WiJDH7Dxy86567HX5fdw4KOyQLpSpRwszM7i7xkUe2lkvFQj4bheXlS5Z8+XOfu3DT2cwNajFOKX5wHDG547A6Twb2j/WhiIYl9g2F41nyy+qATgCAq190dalSPnLksBf4m7dstWyV1gBAKZbqvChTjQ+5CjcD6BKg8bHHHvd9P/D10ODA9S99yTlnrI+TRCnlkhHnwa4ZjhXEadFwPWXNpFp+BtV/8cSEdKZjBQCUUgCw6rRVPT3dY+U4V2jdu+9AqVxpLeRFrDOkWUApTylIjBE21c8SiyQCbMxDW7cGQWAM+0qvP30dsyhs1hs/3mBVg2dp+P5JhUzTlSXOcG+zliJPzRpp8MG5L1dDbyW9ZvXfZ4P8pKO9o7WtNUriIJMdHB4aGhkDQLYMCNYKkHrsye1btz1GWvu+7/u+dj94QSFTuOVb33pm1572jq5SsdS3oG/T2ecgyqnWf3M6BWpzWFNjzx3obIZV1s2rqVP0MG4z+Vrn83lrLSAGQY6rYWFh1lp94EMf/fg/f5yQzj333KuuumrhwoWtLXnP8wVkd3//+//hH7O5nCANjYy89MVX9/V2x2HZDzIwP6a1OHAmHGn6Y2WC3qqJ1akzRtzJNTQ6cnRgIJfPlSuVrvb2jvY2cKVJRLEx//2d77R3dGay2YcfefRnDzygtWYRRZQIg6L2jk5PB8aKMLz6Va92H3TH4qlzFJtnnaiPhRLRDDmbz562gMkhlYaarJHmQOf7CmLTpE1Nr0M1B7EmdGJZFKknd+zatfdgT3evR0lYHHUZoCwo1vpan7nu9G/c8p/dCxZ0LVxkBBPDyEnWI2s5ERBrfVL9e3ZdedmlV1z8vDCsBIF3qky5uVcyNmR/mOHNqfTg+IRNji/NwM6Ax7c5mztWGEQEFJ4UMpbGwoG1Z3b/x4AK773vARatFNk4bO/p8T0lAEAIgCzyV3/x55dccuEPbrv9/kceU7lWFiQL4diQNcYyJHEMYl/yoqve/zfv0SisNQgDwkmnwzuR7T4nEZld459cPTKNsaob+b+IgKco6QEn/mwFSKlDA4Nf+OIX2tsKmmhsdPTVL395IZMz1iqlEMBY27ug941veMOVV73oqpdeT2IJiFBOP32djZNFS5csXbL0eRddeNWVlwGAZZumlwqedDS0lsPwvwAoa2boBqbKKbai69NbDRvfU5/45KcGBo6uWLWmUhpryeVf//pfAYBa+I+IwriiSGUC3VbIVqwNK+W1K5d//jOfzXgYZFJmjjhJtFKKkJksy0lJPGgoB88O6cpzYTQK2Qufulyp+klNDAeef8/9D376s59dunRZHIWHDx18+Stevn7NaQ72ducgIhKSUmrf3j2VUjHjEQJ3dXS0tWQ8TSapRGEpSUJFQgTWWpcidCqCKD+XIpRnw3cBaKgRpmgOIoKmfJPjM93HLVIRQhwrl//qve9t6egMoziOwva21t98y5vrwQAAYBEWIFRPb98+Njba0t6lFT72+GN79x1YvKhPEva1TlOiRZRSAKgUyUnVFrPKx8zpW3M9d6TqU6SJ+M1Rr872qRm9lYYUg9M9ylTlcZJSGQSQAUCYlVKf++KXHnnssZaWtmKpOHxs8Lff/vbVK5Zba6ne5hFQpAHkqqteuGLZsqGhY9lc7uChQ//v3TcTKUASRACSic+Cv/B7GQgIZ6tln4rF1T41MfQ64dWc6zNVOKry0zDtu5nKpdnPYwG2Fkk/s3P3v3zik4sXLxkeHQmj8Nxzzn79a280xgDWsccAIKFSylrT3bXgj//oXSMjo1Gc9C5a/O0f/uDTn/u852cFNSAhEqCqPhED/F+ntMYJ8fUJr0nIxXQIKTWEelMvcy7KsDmlUsvTQ0T85Kc/VQ7DxFhjRQSvvOKKtkLBMqf107XPsEOdqVIpXXvNNW//7d86MjBgBXr6Frzv7/9h5549gJhYBqD/NeIgNVhhtlz5BiXR0yuMxpqDBabxwhrEVhyhFsgsbnaTCU5T9CWxBVJ634FDt/7gR63t7aVyJZvLW7Znbzo7TTwGAqG0bJFBgFEBImjykjj54999xwVnbBg4tD+T8StJ8r4PfEghCrOwBTZpHX+aMHai42Q88kzHwXR72y0UVXf/5MWte+fE/K4q8bMLZU96TX8rgthkIbWwcPXcw1OxIxyKd8u3vjVaLGrtKa2MMS0tLe9939989wc/JKVc0UoNnnEVTkioPU8RZTzv4x/6x7ynK6XiokWLv/Xt79562+0Z30+SGNHljsmzByCd8kOhwRrI9AU49e/Hia+ZxLTJQupTPZg5iuIoSu668+5MNpsklpCEuZDPb3t02//c9mNKq0V4vKLAcb2AuLKJJDarVi5/97v//OiRo1phPp/9u/f/XSWMtPaqyYT/y22OZpb8lOActaTwWY+V45IM60iod+7p37ptW5DJsWUR0VpZa3LZzI2vugEArLVI9TX+giAoafqX0mSMfd2NN1x4/rmHDh7s6u5+ZNu2r//HLUprV4Zw4iUI8+LRWDgwrQdJM89P8pcpxWwzGf+ue+4uV8oAwMJESqwdPjZ4xeWXX3DuuYkxnq9xPGc0hf4doQIqJSDW2ozv//XNf2mTxFrT2d35sX/6p5GxotKeg0j+d3ffkZNa1ynV1LpmXNn0wCNXejgbg1GD5MeJVhKDMIgVtsIsVsACwNZHHhUhAUIksZZEokr5jW94g6t9VaSgjh+kCtIIALv/9X0vMeai8867/tprjx452tnVtbt/75e/+jVELFdCZkZhEJ6ZrKKZcXJx1akG7FztfZxix56U28NGTDWNvJUa/DVFLhvebgMLv1ExJ1SzQD3PGxwafnrHjkw2F8cmSRKFUC4W165ec+kll8Ym0UpjrWlTA5ohVkq5ggO2/Gu/+kalKIlsR2f3l7/8leGxchAEKU+tyAw5TideMPILoGAmrkozyOysCOm05kaz9D2N/lTdQEKk9+7bv3PnLs/3xVUbKT06MnzNNb/Ums9HYQWQBSw4gidgAOaJZrgIIwICx1Hleeefd/7554+MjnR2du7Zt//Ou+/2PW2MFWYkcl4hzVbBdyq0xXPuu2bTMdicQQoC47lBM+y2qTXjTcIGx4aOxXECgK6ZXBSG+VzuJddcw2yVViDi7FauEigAcK38jkVYrAgrpZVWAPC61702jmOllDB857vfrQH/Yo+nVuBZ3c0i8pxhhWj49XoaRzm92+mia+i6BEzJWBEQlAlklbXHFhG2DBrDOEJNjMAgnqLi8PAZ69aefcYZSVL2lUphGZE01QcAxYE0jEQgSKgAUYS154vI8y+9eNGC7pHRoc7uri1bHxkaK7YWcmISVASNqJVPVcpj/URNndKTFM5tdPM4zV1MCQ0CNoyjpKVjjeqUGvKQIkgDPTNJH7qLiXsr1otVdX8wS6OakTAKDbPSmkU8T5eKo9dd+xJFyLZqQlY/xAIoKALWmCpXR222CYASk/S0t59z9pnlSjmbyx4+cmT70zsUEiDhlHPtxDf6c9OyqH/NRJpyMnCOcYUxUwLpxNmbJLxuPVwd4iQfzP2Ps40zgQ8iPV3dV1x+OYgoR9iSWgipO83CjkUhSUySGBgnKwNEUEQAcMkll7C1nudFYfTggw/W/nyqW0Y+m4wMx3FXc5Wx2Y+Veo3UXD9VbPA19QnW43sYCAkA4iiybJUiNoatXbp0ybo1pyVxrJRCBHGkPS5PUYCZAz9gAAJgFmutUjTBwwW46IILc7lcHEZBEDz66KMAIGyZEVHB//Zx4i18cHrxaEz7NLtM1EWEpx6+09M+oYPCPK1F2Pf8wYGBSy6+OMgEUVgWAMvsuh6zMCImxga+f8c9913/8lf91u/8/oFDh4jIsnUOiwAgkrVm5fLl69euK5VKuVzumWd2RkmstT4pUNhzUz1MCkfUxlSaruMxSmU2zdGUVE5g2HFmjWOinRZddZxBgR+gCLMo4iDwLr/0YgTWWk06fZLIeJ7u33/gLW+9yQDddc/dSPDxj3zYGuMMUkByX53x/TM2bHz4kcfa29uGhob27z+4asVyaw3RnNsIHbepP5O7IbMAYjDRcp9qIszaz3A6p6GZR5aacsfJX9yYanLWwhuZgomJCEtK6zidZedu1/M8p/QrlcrChX1nnrExLpe00kQagBjEWssWrIin1V133z04PLxw6fKu3r7NDz1shQmhjtAFxFoA6OzsVIhKqZHRkYHBAWhEa/9zPNFPrgN8nG7zNDyAKTaFhM2Rt8wlzcdVagM2V44sAhJHsTXW93SxOLZ08ZLenh6TJAxihBmEkEDICjOIANx1193KCxKWo4NDz3/hVQqJ2U40cLA2EwBgjDk2eGxOEwf/l0ZDAnhIu3M2Z5BObcDcwIrB8SzW+hSQhsR0znmxRhBwT3+/80ZsEl926aVa61jE0zp2fVxd4glB4PuHjg5ueWhLW3v72FhRKXXddddOtpwwzf7K5/OuqEJYRsfG4NQUb/68yI1PepPRiReUqpHQbNPhBt7KTAWADpwRR/A3yQ2uiSYrpWNj7rj7HlKBSWzOCy573oUiBgPPGKv9jAW2aEgzxyYIMg89tHV7/95Fy1YMHDmy4fQ155y1MYpK2pkSaZJH+kCGDYMgotbK91wtpBx3U77jadZaDVgCwPEFMqZEJJq6nyYr52AGIM7lzbGAas5bmeuE1twWFMRGwBwCihXP83bs3PX4E0+1tHaUSuVFfQuWLV4szFZAUIGIIBu0QCzWsLW33norBhlBLI0OXfuSF+eDwBijUuwErQBXq6XDKKrZ2r+oFUeTcgGfLT3k0EXCBtZ7Q6pJmjuEInUmSIMLuj8R0h133Tl47Jjn6XK5tGHj+p6enjAMNSlAYLYg4iJuQTa7Z8+eu++9uzVfqJSK7a0tL3nxi5mtImLh1B6pc8/TNA7Xi5R+MYVjYlrfs2YVTVeJAg0r3o4HSJlCfl27mvMa3L8CcM8997qG5EkUn7Fxg7ORSevYGJfdp4HYiudn7rrn3oMHD+WymeLoyJkb15+1cUM5LCLhOC06M1S7hNR8E0JSSgO4BoC/WLJxChI1mnGvRBxqKLPiHJOWtvmeftOdatUwCyulDh4+/PgTT+aymbBczuaCyy+/zJ0DiWWlPUBUCMyitV+J429885vZXA5ZyqMjr3z5L2tETRoJiZSzl5mZqgEda01VS2Hzx/Bz0I/4OWGsdVH9mXGOE3TEJ0mJA++SJPE879FHH923/0AQBFEYrT3ttHWnrWETe55Os+xFQIgN+F7wswcf2rx1a66lpVIqLVu06Jqrr7KcKFKuE7n7CqUVplA6GGOcQ6Q9b4olLM1gAM3Qzc5OXF9z7GfUAbNe/7iVxHGANOkjE2IzxwqcvLj2JF2ya+ceFtGeNzI6cuH55+fzmTiKQYBQOZAxDiMNiAB33HFnIqw9XS6WrrzskiWLFkdRhRSCEEi1YawAVY16J/mpLEpjsubjE/TjOsVnSdSYofgFpumP3GRP0+N4rhlWWZ9qrZW2+dQqieOHtz6MShnLWtEFF55fW0IkEoVgHNswjY6Wf3Tbbbl8Cwtwklxz9dVOikWYUMuEs3GcSdKytZzmCU06O3++AMOczo5mvNwmLzgH4Z5GsGgGBXUSgg5VpDYIgpGRkfsffDCfy0dh2NvTs+mcc9harZUAAqGwaK0RUGX0z+6/f9ee3a7hdE939yXPu5g5VEqnblRK2ZOmq8l0G+gEeF6b6bdy6mDyn4vdQdgs93mzOMc0GdsCCEIo5FJyWNgQ0tO7+w8MDmbbWsZKo8uXLOzr7giTkAlRiRZWYmIbMlgA+Omdd1eiRAX+0PCxa1/6kp6+HpMIkUIgBFBIipDIlU6nPO1KKSRx3SDtOELMtWrANMMwfR1n9HKmjtRNVi03MZ9zsj+myFMKEFb5/8e95Bkz7F2iRBM4x3EbRBMPXWRAIUAE5gQRtzy6LREQ0mKTSy66IJcJRIQJBQmFCUQh+ZmgUo4e2bYt39LGzIhwzYtfBACImkil+KNIrcZYRAQYAAjSaLC1Jo6SWihn+tcpBSlOWtXRnKDPKeBFU4erIAgIYgP5OCVgAFZrG9gyACilReSRh7dqUp5WwrJ+/XoA0ForUi7hD5HYstbeAw9ufnjrw10dHcMDg+vXrL3oogvZcC0/o2qy1RUesOPbE2utMSaNL06Myp6KkuhTfeI0efFJmqZRHWiaxD+tdybTCtGpEQ5M28A6ja60d/DQoc2bH+rt6yuXxtrb288560wAUKQQFAIioac8R/D039/5rh8Ega8rxeLLrr8ulw1YbH0C0QRkpRoNVqQQkRCTOKlUKlBl/PxFj7vOkaG7vqUy1mrhZ26XitVpPPkh+2kAWalifsgiAGrzQ1uODgxkgkwSRaetXLlyxQpJeTjA9ay3VnJ+7uFHt/3oth93dfeUiqXerq4bX/VKV1vb4NSEanWdCABopQHAslhrksSM4+q/4GIxR+72NM3GGGNZmMVattbRDsi0Nkct5WHWqGzzCOn0MsTj/fkUSoIA8OBDDwmSUhRVKuvWrCGFNrHKc1EQqimAL3zxS6PlUqG9Y6D/yMuvvW7lkiWxiX3tgbi0epzILY9SDQJns9l06yAakwAAi1D1cGmS5utELIAZovnN09nO6T2T+p+7f6w1gMrTvgUwlpXSCsCYkFDXxbAnINrpvDILjccup8U5ajJxErz8lMENDh8+QkohIBt72WWX1l2cAMCx+Tz91I4f/c9tXT29URxl/eCtb36TiCAIC5NQQ/PKgV4O4GNmBLTM5VLZ2RwiVJvBWRfsF27UgMqa92QtE+nY2I9/8hOPPfGEtZwJvCsvu+TGV70yjhOtcHqTlJpiE2xY0DZXu32iAAqADI+MBEE2jKKe3u4zzzxz8kKLAMB3v3PrWKnY1te3Z/feyy+44NxzzzZxojxCZEhzDbDaqXr8u1x2R1dnpzN7QWR4eBiqme7TKGd8bp4jJ6hFAFCI/uI9N//r57/c1tlpjPUUfekrXxocHPytm24yxjigaEoPmvEje9Lk0CkyyLHms1RjH8YapXW5WBwaHITJbIcIAEeOHLHMhq1l+4qXvxwgJQoUQZk+xcFFXxcsXOB5WkSU9kbHRgGAhWco+H5uaoIma7snha7cf8ZRrLX+0Ic/9sUvfeW0NWtb2zu7+/q6e3qXLl3+oY98ZOeu3URkbVpn2gCaarRjqJHJUE2nnrFWdnpzFB1TAoEoQNeNa9mKZcZWtIJSOdyzbz84ri8AAkvVAjfDcTabAYZA667uTmfRCgMijRvcE1IDHDO6BRDf861IAhyLKZbGAIAIBUkABdE1hRt/TY9FysScG8fWW8XRJntk9Z3wGJARuXZ9SD/OUgu11GEs9dxfc2aCSIsyBJFJGNmySZIkyATf/eGPP/BPn1i4dHmchOXK6JGBg8PFkWyhbWg4+uq//ScRJUkyKSe8qrYbYz+NqCbHnaDj2WG12YGULZUAYOPGjUlcUQie5295ZCukPR9rK8IA0NPXrZA0qSiO7vvZfQBgrSFU6YmIjtsHxrEaEcQ0rd7TSivFYI3YSlQBYV1tbV4lj2s2x2oCBZsr4q4iexO3Sn0rLKilH9Xg2Kq2k1NHM+QsBWOt7/vbtz/1+3/4ro7ePkA1PDTUVshdedkl5UopNtzW0fPQlofjOPZ934WvJyRQNny8xgapA4bTgrMTJJdHt34AcMH5F7ioSqFQeHDz5lKcZNJCFWcwMgCceeaZlTBkZk97O3bsAABSKnVWp2aDpqR6QIoAJAh8RcQiWqk4ioC5KnMkbKFBfce0Z7lMVA+QtqAc58JqYAfIuDGE4wA2ppN40s8frHaEEDBWfC8ohdFvv/MPDEpOU1QuaYG/+6u/Ofv8Tb/8ylcdOXLMy/r7Duwrl8ttbW1RFDU0KBtSeDSkYGhcbdB0ZlEtpTTd45btutWrNq5fXyoW8/mW3bv7dzz9tCJKTJLeBCIAbFy/vquzq1QqtrS07OnvLxaLWG1d08iiSbn2kAiYA98jQhHWipzcMLt1aoCdS92M8DjMLuMUU9UXW0bBtByHrbWm4cvYxBrD7j+NYWvY/cv2pMuGA7kw3elpcOlPb75529M7Ch0diHxgb/873/E7V115aU757YUWaxIGDrIZrbUxRnve5IqeWrJPM8dK9avleK36mmSIq6dmlsDzNp6+LiyXAz8olYr3P7gZAKqNPwFRWZssXrz0jA0bwjDyA3/f/v179vYTaVckVy/V4moA0xp+FNCCqJWnlRJjjTFhlESJsYDWimVIDCcJR7GJoiQMkzCMwyguh5VyWKlEYZTEYRSGURTFSRiFlbAShmEYhpVKJQzDSliJ4ihJkjCKwihKkiQxJk6SOI6Z07MDUxdAEIEAXL5silQi2yrXyMnCGF3im9NhJrHa0x/7509+/Ru39C1agkSH9u972bUv/Y23/npSMcODgwf27fd9j9n6QaCUstbiNKhrQ34X3Ug0084aM5yV9dlA00VxU4o3SBvJbzrr7C9+9d+tSKGl5d5773vrm96oPQ9csjoiiJCiltaWKAq7u7pG2e7ZvXvj+g3jyr3Wv0gAEBgABRz7sSLMFQotLS0jYZm052WypAMRAQKqhqJdg2sCsDCegs8A1l2NGZEIQc1xQyRsbSomVsQpG4tEvucZa7VSLt1HRIwYp89pPLl1QhmH+6tDhGfIxzEmARQkbYzxfP1f3/zuBz/0sb6FiwBpdGgwQ/jnf/YnPmkg3Ldv/+DgYNfChQcPHek64/QgCMIwFACtdX31m7MSpZEJoedy1kkzsOBUSIFIAcCms8/MBVljTD5fePiRrfsOHVmyoLeOfwwBYMO69d//n9sQMayEDz300Etf8lIrgiLK8fimDak5sQaQiBCIChkPAEh7yvMTY7OFQv/e/d/8zvfWrF5dicrG2DiKBCRJTLlUsszWWkAwlj3tuUaTnqe11sbasBKyNWGlLJbjJCmXy+VyOYqiJInjONFaoUJE8jydy+W7ujq7urqXLFnS2dHZ09MVqKBuzSUxxgpwYphF6dThdEgMEroycZyIOjZJ8KKUEpE4NkHgf/9/fvqu//fu9p5uTWp4ZFgLf/1r/7Z2zWnF4WK+LX/73XfFzNpT1iYb128gImbO+H4jVLC5Tk0n4qZPR5sHYEVwxfKVl1966U/ue7Cvu2P/3v4HHrh/yfXXWWtdWMR98oorr/ynT/9rFIbZbHZ4ZARqwUQAY4xzH7T2skq5fb/v6NGf3nXP5p89+MjWrXv3H8jk8gbg6NDIO9/1p7lMUKkULXOSJAiolCqXy+lBTcowEykAUUoJs9aeCBvLCoWtIUBjDClyx4FSyljr7Mva5vZ9X0RyuVxrW9uSRQv7ejpXr169bNmyRQsXLujt6+nt7Whv9z2//ti2wkmShCZM15hFE0EdZ5pLg53V6DCJCQL/zvse+N0/+gOvkPeyQVgslYZGbvn6ly487/yoUs62ZENjf3TH7V7eJ0IbhmesP92FwWtJTM2sqZ4heobNocwzpCXWSPCjKMpkcuecs+lbP7htQU+XMD/88NZXXH+dC74bYxUpAMjlMoqIrdVa79mzh5kBQREhgJfWscHBI4fvuffeR7dte+LJJ57p37d776GWbN7TyguylkAj5TpyAWmbxF4mUIqYpYYCkqIoinw/sAxxkiBiLpsdGR11yiOJEwJW5LqApcEqEXAXUVq50hvLFgRYmJmt5TCKtz/99OaHhi0zinjKaykU2js6Ojo7+nr6Vq9csWzpkgULFvT29nV3d/X29uYy2QmoErNlFmZjDUiq890qNgzMWmv9wL/7np+9/Xd/X2WyOsiWypWx4aHP/MvHL7ngAhOXlVZItO/gvj2H9mcL+dGxsZZs7rxNm2rC0WAbC1BTNofU8Ik02W7O+SY43itF0lompbUPAKevX5vL6DCOVDZ7/5bN5aiS9bU1iQixILD09XQt7u3ad/BgkMs91X9gJAw7crmxKCqXK3v27f/J7bc/uf3JJ7Y/tXv3bgHwPC/I5BYuWgLMCGKsLZVGrbWVkSFk8QPfWuMatVerhNFa4+AH3/cz+TaLFJdLAFwuDlXJWkFEsBqzIKVSh0YgzStDMMbUyIuUUkEmyAXZ1lyelAIEaziO44FjI4PDxScef+bb373VDxQpnclkOjo6Fi5YsGDBgqXLlvb29p22ZnVfT3dXZ2dbS0s2k8n5ubo1sOK0prXMrFIrBBFQe/5P733gN37rt1XgBxkfJDnQv/P9f3nzdddcZeKItCcWCPGOn945ODi0dOXygQMHn3f+ucuXLTHGuG08WTk5nEaEmqqVlVqCZlN9vKekgU34Emd/Ka0F5LxzNy1bsnhwdCzf0rprT//O3bvOWLcO0JAiBExiU8jnzli/ZsfuHZ0dHQPHjv39hz68dEHvrd//wb6BoeLYaKUSWmuV0gsWL7XGWGFr7LGBgTgKiSgTBGtWrly8qC8Ow7HiaBwnmXxOmBNjXCNBx4IaZIKMpyuV8JEnd1jRiKCAT1+zmtAxfig2UkMvmVlrnclkgiDwfZ3JBCkLKkAS25Hh4SNHjx4+fHhseNhaGyfG8z1SSinPD/xCoRVasa2zQ3nkuFVKleixJ566f/PDiCAsQdZXnu7t7u5oa+vu6jzttNP6unuWLlnU3dW5fNny1vY23w8yOpg05//+zW+95+8/rLNZpYmAD+zd++Y3vv63bvqNpBzqgAARlRKRH//wJ9kgi4CVYvmXrn4RIli2LutlSmwltfKnKgE9nRpovsN7A9WCDbATa217obBmzWl7fvLTzp7e4VJ580Nbzli3IY4r2VxgjZACAFh3+lr+3vesSL7Q8tWvfd1HISI/3+prv7W7hRSNjYwMHNgHiFEYLVq0aNPzLlyyZMn609esWrl67ZrTFvZ2sUilUomjOC3DdA1yiWq5Z1rTyNjYq9/wpt37D6NIR1vLZz71yZZCjgUFUAGxM90RCJFIKaW0TsN42qWZCQiCSbhUKh09crS/f/eePTsPHDh06PCR/QcOHDxwcGDw2IGhY2EUAxALFPIFASnk81k/l88UgiBw5DUJ8PBYuP/ggImf+N4PbtOInu9rrft6e3r6uru6ulatXr1o0aLFixb3dHcXspmv3/Jfn/38Fzp7+jI6UAA7djz1mlfe8I9/+7fGJBRoIGAWpfDJ7Tse3PJQW2trUql0drRfc801IOB7fi3hYYai7VNikE4MT0wkn0R06h0UvPDKK2794Q+R0LLcfc89r7/xRqVIWNDVyoJesKAPXVKyQGt7Z94jFjEGo8QOHDoSxWFLPnfWhg3rTz/9rDPPuPyyy1csXzrB6LOsEAuZDOZyEyNGnEIQzMxJayHXWigoOQgAGiEb+B2FNgvs4HipEX9M4EAWYWMsIhKzy39VHa0t3e0t69euAnih+55KFI0Vi0PDw4MDg/179x08eHjHjl1Dx4YOHz584MABTsyx0ZEkTohIZ7OZlhZE6Onu87SXmFgRJcYkJhkYHjs0OGiZv/8/t4twJpfVnodESWJaO7uUVgi88+lnfu11v/L37/8bmxhSDg9DZqsUfPNb/x3GUUe+Z0//7pdc9aJlSxYaY2oGR6OdL9C85phjAtKMssIiKDUj+dxNZ7e2tpZKpda2tnvv+9nBwweWLlpurIsTCgCsWXNaJpsxiQEga+Xw8NGoXCHyuzo6Lrrwgmuv+aWLLrpg5fJlQdU+ZSsm5TRGZlaKQJyRwVClxHRqQGySnpkIYm0ShsLW9z1gBrYihq1Rynd/d6lELsk51SJEzCgihCSEzjJjK4kRFlNjfNBE3Z0dvV1dsHr1JRddmN6kQLkUDgwORmG0d9/evf39/f39jz7x5OGjQ4cOHzrYv7sShokxQSbIZLOkqK2tPeu3a18rpVkECBNjkMjzPUAeOTZ4sH/v773tt/76L/+cE+tOQctMBJ7nD48Vf3zHHYXWFmuMYnjdq2+sJ9So5X9MjIY1XnN93GmC9R5RQ7KK9EcaB8riJFy7evXpa9c+/OgTnd3txw4ffHjrtqWLlhtrEUArBSDdPb2ZTLaYxF6Qj8qldWvWXP/ia84+68yly1csX9RXpyGMy1JBQK1SWIuInEwgqDpe/arZn75NUEQLBoEnlgnQWsuWEZVyiz4evxYRW+OMdz2sxkkMBQEgrYgAHzBFLZ0VGXNMRCxsjCVEJMxk1IrlCwFo3bpVtaeIY3t0YODQoUP9+/buP3hw5+6dhw4d3r9/38DRY+XhkeGRESQMMhlA1L6Xz+fjkpQrxdGRwffe/Je/e9NNbCwQKeXuRrFlUHjfAw9s37mjp3fB2PDo8sVLLjxvEyIoRZPSbyc6m9Za6+CoWTLBptMN0zVOmDVLu5aOZq0J/Oy5m8655/6HulVPnJjvfPfW619yrbDVni/CwjafzXV1dZUPDYTF0rLFC77x1X9ryXhVnECYWSG6p62eYThNQEAYGsfVCJBIe9q3YkXEJIkxZkK+7Tji5E3M0HS1dARTgtYIVNXYjISkSFBQQCkEBGEWMXGS1Cpq3PU06YW97YsX9Z137tm174hNfGxgdGRopH/f3n379w8PDR84eGDf/v3GmEq5nG9Z+fbfftsLLr3UGAMiShGkUZZ0fOd7t+rAR0Wjo6M3vuz69taWJIlrQMA0q0x1vBt40myOuUQKRCEB8AuuvPIT//oFk5hsNv/4E08MjY5kM9kkNp7vGZNks7ne7p4dO/cWWtuKw8PHDh/OLV5gRZylrSdxh6Q1F42fmhoBfwICwkg6k8kgKNIe28RaAUCWxh+ZcmFO1yJNbK0qEkIRBiARrlFzOxki1FDToOMpcgwglm0cFRHR9RzxPC0MC/q6Fy7oPn396vowMgKEYZjJZgAgSWIBVkpXg5sgLKT04cMD995/v5/NJcbaJLnml16c6niYOcDekKvrBDLBmk+pqv+82HjD+tOXL1s+PDJcaGl55pln7rnnnozvJ9YmxlrLiFTIF6wxSmB08NixgSNKa4VCVAs48VSHuWHdkov+Ye0HAdd/1sUFPT9wNECxMS681+hSaW7KdD26x+WS0rQ0RJJaoRsSgofgAWgQBaIQNKJG0AgekGIA0Er5HiqttO8HGUCFpGIbVZJSqTIWRqUwLFXCMWtCm4SBhxLHphJppZTStq5MxWF9Tz61/ciRI5lcbqw0tmrlyjM3rJfECpvZVqpx6TnNbI3OkJVU/5tJbyEQEkH3gvQHAiCtS5VKV2vrheduKI+NBJmsEfXj2+8EYJZQyFqxANDZ1hZGFfFgNC7v7t8LAIkxcRRBmi+ItUVzzcxh2lKzuqZedR0TXR1UobU1MbEIShUkQxfDn1AaX82oBQBGEZe7RFzN5LcAjGCFAVjAihgBC4iGxQpZIHY5aO4NwiLMbAGcDYtIWhiFiZSHpAUIQCnlCyORVp5HWosipX1QFAsbQiNWKWE2IEIiCGhZRMj1TLzjvp+BSE6psYGBKy67pLW9JbaJ0oqOK0H1JNStNIj/OuwZxJ3PLvWCFCIhEFkOX3vDK9pymThOsoXWBx94sFgc83xC5exBWLlyJSoxklRMdOfP7gcA41jPcULCHc6SYtW4EFKqZnRLa8GpFGM4rCTgtAsKimv0ZEWYql/p1hUE2NjEmCROEpOEUWiSxBpjjLHWMBtxFDmWUUCYxTJYEbZWDLMRsUkSWTYsxrKx1oi1wJat4SSxJrbGxFEURxFba6LIxrFNEjYmMUm5UmHgKI4tcpjELuSkiIRFkbJslafKxvzkjtsLhYKNYxK58vJL3eFKRDPMVDXzr4ns8+ZBsBmXxdkCICKkCFxlBAgiBn7AzGeeeeayZct27ztcyOf37j/wxJPbN206JzSxk/9FixcpQpOYbDa7ZevDxUqFNCmdVrBZYReISZPBZjtKp/t9LpMRYCQw1oyVxqox/DqbRlwaKLhaGGYOPJ+0ovFp82rvTOJEAAlEBIhAKbLWCqAil1HrqrzB9wMjNrEMAMBG2LhwBSN6ngagTCaD6Y7NNrx1Y6IYwVpBtMaYIMjYJAEEArVnT//RowOthZbSWHHhggUXXHhhLXdrVhKshqs9bd3KCfC3uOJ6Jw2UdsUQcEUlSJTEcT5bOPecTY89+Y1CS0sliv7nx7ddcP6FEEYACCwrVyzLZTIk0tne8dQzOx5/6qkLzz57ZGwkkwkUogCy2Ik0EQ2BmWnkRhCQASCfy4Kw1iTA5UrJ5TwjW7ACRC60Ya1VXqAQfc8HgDgxe3bt2r27f/fu3QODA57vL1myZOXKlcsWL+nt6XYOlLDYOIlM5KiVE0RGqB6GVQgF0PN9T/u6epMGbKlUHB4ZGRkZK5WKYalSGitWypVSuVSphFEcMXNrW2tnZ+eaNWvXrVunlAorFUSIoorneUlitNZ33H778PBY6+LWkeEDm845s6OtRWpeFTaxo58FhLSWxkfVthjjMgfEloUFgc6/4Pwv/fs3BECANz/8MItV5CFylIRLly5du3LlsdGxchT7QfDe973/b//6PRvWrq2YyNH3UF3p1pQk+WbuDQAgk8k4Kv4kSUaLRQBIEkN+YI1FEh34BKQ1WIDd/f1btz3yk5/e9eijT+zZ0z86NmqsUaSstSycy+U62zuWLFp49dVXXX7pZcuWLOru7gmUP933G4DRYmloYGDv/n27d+/evXvPzp27jg4cHRoaOnrkSLFYqlQqnFiwwsLCAg77FwFFRNTa0nLupnP+6ua/PHvjhkocWZNwFCMC2+TOu+8ira3YMA6vuOwyT2lrE8/zZp4fSXNSmytqgro6qhM5blxicLUtj9QsSK19EXPuOee0thSSxGRzhQOHjw4MDbflC4lhQW4ttJy1ceO//8d/LVy61Ard/9BDV77ghX/x7j9/x9veFpkEACwDIiulqk2GXRLwOEV/ColNDAfW9Y8SAAgCX2uNCoVwdHTMWhYgIOVlPQCIovjJp5/6ye2333Pvfdsee2xobMQYzLd2ZPMt3YUWpRQCxnGsta5UKsPF0tD2Jx7c+vA/fPgjPd1da05b1dHR0d3Z0dbWqrUPorRWlUpYKpcq5fLhgYGDhw6WSqV9Bw6WwkgrTYoQgYi01plCa6al1VNexsu48H0QBEBYLpeFWQDiqHL/Q5uvf/kr3/zrv/a7v/OOzpaCc6z39O95cPOW9vb24ZFhTXjF5ZdV85xJZuwuXpdk1JzmOCmcYALjBTBpMw1ERiZUURwtXbZ07dp12554qtDa+sT27bfddvtrX3VDaGNEKoXFt99004G9B398111tfQv6+hYVh4/9xc3v2bxl6z999COayIr1tWetAQQkVQOWaEL7QZzM1DuuawgA2tvbtdZiQaEeHhlRinLZXCWOH96y9e577vnJ7bc/9fSOMIo8388XCqtXrAkTY4ASY6wx+Wx2bHRUhJMkRoCe3m4k8ZQulUqxTR7etq1SrlhjAMUkFowQKUGI4igIAq01KVUo5Ns7OjvI01orRUqpMKpEYcxiw6hSjislLDsWK8/3WMTlopJSC3q7c7lMpVL54Ic/8qMf//g1N964ceNGZP70v/5rwpDX3rFS5eyzzz7nrLMABEk1s4enS//RTSZ0zQUWc7UeqbpgEBa2lkVYgHzPi5KYQAJfrVu39mcPPdzT110slTZvefi1r7rBAiiNNjZLFy789D//y99/+COf+sq/Gea2lsKixcv/7av/ng2yH/vQP1ai2CYWEZRSAqa2K6qN5+oxTaw3MN15x0mCAfp+hq0galJ+f/+Be++7/zvf+/699/9sd39/GFZaCq2ZQkt7d4/WnjGmWI6iuFIuj+ULLWtXr7rwgguy2VwUhvv27tvb33/g4IFKKSwzB36QzbVggWybQQQiFUexS4VGh6Zba60lpDiJKyPDNrbOgc5mAiDIZrP5Qq575bJ8Np/P57u7u1taCh2dndlcVil14ODBn/3s/i1btgRB0Nraum79hr37D77nfe/PZLKGGZG6untjywMDgzf86bt8z2Mbk1LNs2xUKbSmh88n0WHNVVCY2ZnoADgOcFe7trlrKa8gYBBwzWmnKURr2fODYqmUFkSh+L4Oy5WMzr77L/7swiuv/Mu/ft/hQwcDP1h7+oavfvVrGzdseMfbfiOKbBAod8QQzTFNXilAaG/rQFTWSnt7xw9+eNs3b/lmGJXyba2ZlpbWji5hYeZKJU6SUhTFuVz+jPWnX3bJ+S984QtWr1hdy+YSsCPDI3v69/3kp3fec889hw8fGR0rDo2MAGBiDKIyJnYJw7E1KWUISF9fX0dr67KFC5ctWNjV1dnd3d23oLe9vXXRokWFQqGlJR8EGSLtgoturRgAAaI4+tp/3vKxf/7kocOHlPI6u3s6AKxlVNpYFlIDR4+uWXPaVS+8qq7djMx8rFQ3ToNWKJP1iUsDqSVATyccLAzCRFRrLmiZgUghAcDug4efeWbH9u3bjx49uu/AAWusy4v3/AySNiZGkNFSaeeuPaMjoxk/OLBv7/UvffFnP/nPo5WS0iRJ4pFGxDBJWgute44MXP3il4q12Uw2DkObJBdfcrGAaKVE0BrRWhMhiygiQBRmAFSaGKxSVItGEhGzKEVRJQ78zMGBw0/t2EmomBkFiDCXyxQrZfS0NexrL0kijbRq+ZIrLr34+Vdcds7ZZ1Vn2BprBcTlfxJ5NTW1b+++4ZHhI0ePjoyMWMtxnAwNHUuSBBCyuVxbW1s+l2tta+vu6ens6Ojp7PS0norNOLcZkZIkceaUS9i0IppULpvvP3zk+z/44ec///nHHn888ANA9HwPgCqlYntr4TOf+tQLrrg8jipBEMziuNUZpMPDw1p7hUJhJuFwQLJSajYNYVnYYQLWWhDUvm8BfnL3nf9xy7ce2rJ1bGwsikIixcLMQkRJHCMQkUqYjTVeEGitAu1ltB48OnDepjO/8bWvxFGktWY2IqJ9z7IlxI9/4jOf+OyXAt9DK6SQDY+MjXCaG4zASOSqHas53CJISEobmyitQKDWjVCYfd8zFlhAKdXS0gIiiTFKESJZZmarfa21NzI6unrFyt99+2+++MpLqsGLhAXqmmPWqC3cxmYiNaWrXA3Hl0krJFJtWcYTu5ET1ftfbnWISDj1+wwzai8gdfjYsVtuuWX79u379u0dODqwcNHC1SuW3/iqG846a1Mch86Qmd2xrxoSIyOjStHswuGmclab1ClMELDMnuc/8dTTf/OBDzy4+SEmVWjtyHh+bCIETJKkFgcHZmNiAVC+jo1lFkK0xhZHxjauW/Otb/ybmx9rjQgroiCTvfe+e17x2je09SxUBGxMaz4fRRELa48E0RoGK4AEIIpUHbMIIJIVIVSp3+KgFwGtlTGMpN2TupxKz/Ndjx8iZDZW0oKrfCbYdPYZv/76Xzn/3HPCMMxkgqkGbn2gyeHwNROvvp695v1Za7XWqas1F0rgamGLCKKrnFZAABAmcblcymQyuSALAHEc+r5fZURqXjhGlFKThKMxP8eszXiYLREJQGI54/vf/O6tf/Ln7yatO7q6QWljZP/Bg8IW2Apb3/PiKEREEaMVGGMTZvK8ODbZbK69o9OITZIkjk0QBA5tdgnfBPTDH/wwl8lorTlJwkpFjAkrldiEQcYzJrEMgZ8RZmtd9SPWUgMdFR0LI9SrFtDaSxKjlS8ivu8jYhiG7kkd5ZyfCbKZTJDNKU+XK5Xv/eBH3//+j97/3vfc+IrrjbUutj01X7aqUGqukxCRqzEhIhGWampB7fcwpZ3NJH7w+kqW2h5WiizbINAoHNuYkHyPgrZWAIjikBBdzcQJkqw0Fo6auM1KlWTZJBayfvDpL3/1r9/7/uUrljMAKdq9a1dnW8eLX/j85110QVdHu1aUy+XYGGEjbLWixBjDXIniYrly+x133XPfffls9sjhIyOjxY4uH0B83zPGuKzP9rY2a4yPeqh4bO1pp/3ZH/9xqTRqTOQFipmtFU9n0GWE03gLamZWhFopd0oSEbMVAe1p3/McT6qnNSlSpKI4CsMwm8lGcTwwOLj/wKEHt2zZtm1bnJjOzu7enr4oit75rj+LkuSNN74ysabqH2I1VV+wLqVocolX6iWORyjraUxr700TXcffPOVYSVcaWYyitIO0p5QjP3Iay9MKAK21VJ2KOaHaU9/f2JWdvY0XojWcDbLf+PZ33/M37+tbuBiVZ+PKkUNHXvXL173ljW88Y+OGZu6pp7P3/nt/RsqP4zBJ4sDz4iSJohgRAi9gthc/73nBJz7LSRKXw/POOvuFl1+SJKwUIHJatwlUS6qQKr+VAIAYEItVwvcq65xUZ59EhMZjTuMamAEMwOOPbvv05z73rW9/t6d7QZAJunp6/uRP/yyf9V95/XVxYrQiQnTH2axYgMikTo8NWNfqic5gMnnRhIVGVCi2FgzBejmoizTNbDWeUFHTrB9mZt8Ptj25/eb3/HV3T68X+EcHjqCYD37g766/+moAKJeLuVxB2NZSJZwFbhIWEaW0MZZ8feDAQWulpbWwZ+DIQw8/vHrF8lI5QSSFQABhGJ2+bsPSJUv3HR3Unjc2VhQBExuDAGAddG5tSvrv8AOlyFoWEEIRMK7LAgIC2AlYoLhpTQFVJHTvIxUgACfxOWee8fEP/uPzr7jiPe99X2KifKG1rb3tz979FyuXr9h01hkmsaQbxCymYbY/UZapyTl4daKMs7ghOOuaztQjrKFBOnu7cmFr+TW/+qZHn9y+cMnSgwcPKpSvfeFzZ6/fcGxosLWl1Rr+8le+8tM77hwrFq0AIDELIFprCVBrZa0Ya0aKY2ESi6ahI0dWLF78+c9+ZuXSpZFlE8eaMImTQi73mjf92h0Pbs4HGWRZv3ZN1g8AxBgDCJbZKcQkMUSkPZ3EiVIkAsYkrtawmgCHDpdDTMk7lFJYzUcnRb7nd3R2LlzUe+aZG69+4QvzmVwlKmeD3OaHH37zW98GqAqtLf379py98YxvfPlLge+73leANYqiGXq94gyZl82UyDbdPFamZRCZzSAdGxtTSuXz+Vlwjlq4c7q6TWcJ33HnXb/2m29bsGxZmCTDw4Of+KeP/dIllxbHBgstXY8+9sTf/O3fPrR5i/I9ASWgSCmHnzAbheRpxdYKiBcEoMiA9QnGDg+sWrXy9a9/3YXnX7Cwt8/zVMYPHn3kkd/8/d8/MDoaaI9YwlJZDGuixCakdA1UdrdNRI6CAgGMZQRVzc6qupJEWmlCdIWNSilXpOQ8iCRJ4qiY83H92jW/8ZY3X3fdy8ql0Vy+9b4HH3zTr72lpaODtNr1zDPvffdf3PTWN9vEKK1qwoEz+R10gsIxeT9PG2qvMdQ2EI76qP3UqNnY2BgRzSIcNVeWWXAyGXb1RBdRyrvp937vhz/+ycrVa594fNtNb3nzzX/yrmK5WMgV7n7gwbf/3h+Ojo709nT7nkZAIm2sJa2TxDiqAmBOUz0QkiRhAE2kkY4cPVIqlRb09i1YsDATBFqp/v7+keJYkM+iIBFl/cAVbBljlFKWrbHGHeT1VVypyycAiGyZFHnacw29iQjdkSxAVaYXrRQLExISGBOOjY6ODg/9/d/+3etefUMxDAuZzIc/8rEPffSjy1adNjB4rL2947vf+o/OQkHEIoI42sLx2NWkw6ZmfjY8YnCudsBclEr9b2ZxLxq6spOFo9byqFFpo6s7Fa29I0PHrrvh1QzKGEnKY9//728u7uthkV1791/36tegn2vJZcNycWjgCCkKSIuIFwRRFEudoa+IgiCI49haKwKZXN73fa1VGEblUsVYKyKZTKalkBOTlEolRcrliFhrkyRGQCPWMmMK2orDRh1TjQtnIKRlgDVSCpcW5SkPEX3fc06ip7XLrYoSk29t9bRCgKNHjn7tK18875yzQDiJ4195/Rt29R/Itrbv7N/7Lx//8A3XXG1MpJUCVPVZA1PWuMYRN0vGySkQjjl0FW2oOaaNrUx3xywCgI8//sTRgaOLl6zo37PvqisuW7RwQRKHnhf887/8S7lYXLqiL6qUxoaHfuMtb/6lF7xAa08rrb10AapkLOn0eEEQVyq333Hnl77yldGRId8PlKLOjhYEEoE4io8dPRL46pevu/41N77aVl0May0SsmUWSSuORKwxVcnDWpWRsGC1F5yD0RFEEQKiVgSA7mQJgmy5XHxy+/Z/+fS/FovFQqEFUD7z2c9e9PGPVsIkl8vd8MpX/vGf37yqq4cQHnjgwRuuuRpPwKh87owZmp3pGd86uVDFHeoAsHXrI0lskCgKw40bNihEUWrXnl0/uu223t5e4OTQgX3v/N3f+YPfeUeTt3juWWe84mUv+/73b73//gd27NhRLJaMMcy8cMGia65+/itf+bKLL7zwWZipi87btGbduje/9a2VStjZ2f3TO+/c/szOdatWCfNFF13Y29sbhmG+UNi5cyeD0DTu4vHxWf+8xgyMHXo6MESmZFjVeEsAYP/+A9lsIazEimjNaasBQGtv587dYRi3dvjDQ8dOP33dO97+NmMNCCOhsBBpGI80pDk3DKKQXLfzlUsXvf2tb3n7W99y4OChwcFjo6NjuVxuwYIFCxf0OEzWMlcx0FpZUHq9NEWgypHp2KZqzl6V1K9maE8qhRJnYwFAwvaS8zb90ote9O3vfG/x4iWHDh64++57T1+9KoyitWvXrlix/Old/YHv79y5a6xSactmhc0vPlH2tIUmMxwrDbxkBz5am+zp36OUTqJYK71owUL30WNDw2FiAGlkaOjVL395oHUUVQLfc9RPDQ0xlTblIgBgTphBKbVo4YJFCxfU2ciMyERE1byeOivdSb3zCVRTOaQTchcmQsPCzghbv2bNN01ijCGt9+7bV61aECIy1ipSIyPDSRRDNpdSadXZoFN24amjIR2PojdUWjXHs9FdwdTHnx0hrZMDl18xaU4dE7nEcYJASZQICyGKMCLGJrHCLCiWly9dmvppCHV1YTMNQiJV7VMsNVIgVEhCKfrZcKKxyXzZWVOhJKVhXbJkERGxgLAMDg6B45xE9DwviiKJEwTDws2hXDPhzCcdH5sOwj85sZXZNA8jojE2jhIEUkoFnh/4WqxF7YGIZTHGKq3yhRbnNqT81FCt6MQZsp9dboizOCdOnNT+Exv5/dNgfzjtmky8DqaAe5W3tL2tjS1bYxFJa6euGAB83zdJovxAJrJHzjptp9RimE5W6qqUZWbNUW8wzCIcE48VmZJgTCDslLmwxHHENl0da8WV74wVS2EY1jaHyzsXwGr1xnTYDtWtGja9zDOsy7StgRkaT6JLhwo8rTUZa4w1xjr0DtMAGIDneVElTBuwu3jrLEHK55zmmGowNBV4m3ZHYhrQQgQgJI2owIIFAsPWrQJpRaQqlUoUJmnEkoXdhgRBGZeNuee14wy/nc7xntR/Y+J0yITwRNV0cBNlrEvnYJsSfYCABgA/65FGpZUIuryetKHcLLt5psWd+qnp2iQ0hOdPXC3N8L26mfuuGRxELpnc/dkSae1pJEfQLo6aDQGNTZLY1DavxapamOVRpsXyjpNJGaarfkaoNxgImaVeY1l2dRXAwtrTDGBqbLIoab/0Km/abDd3ap2Z6dxmRJzhPU2K14zkLSITzn2nCKo+izFWKzLGWBclBYji2KHaiFjNiZrccyflZ23MWDqtKXnyGyvhTHONKMzWmgQJtKdqiWy1XJxTZ0aclA5fx3GFuR0rDXAOQEJyJa+kiMjRkogDvwFEK1VtTq49T01a6ZQqERBOUl3MKVkb5lqfBCJVoy2XqqqR8Q0jp0gs5jQ5zTemP7neikyOIEE1UTIl20vB6BqnulLa2b3C4mz5cQM4xbQb2xyn4iidqzauMx6RyBFtoCuvrxOF56hMN+Orz+rJNwWCyXhvifRYQJhAlk+p9SFsmZBEOE2pculu1YauAMAslHLZOIZGnthOrFlRmMTDP2ui2pwkrH7LutODhUXYWqMUaU9xNSm/thXGp/I4O0YfjxnRpKqYjmR8UkxuUpJpQ2ZtPe2ZjLWS8BpQXfWJAay11lqtleNEc5mMmFJ6syP2G99wE5DsBs/cZOJ1/SrOPQ1ilsWo5ty7rA8kREXEbJPEEIDjIZUqhZLUg/FzBNxOrs6bGeeY2Rms/z0izuFYmXSgTP7KugzYqhygMbY6zTiFXhBn6NHRzClbj0ZMZ0adSNS77uJc20oiYq2p1V5jldRLQH6+x8QJfqqh+dmUK1uXl4I1yXD8my6fA0QUKaU1EbnacLe4cRKnqdOIKVmFwHhm9pS+cXNtljmp9UTz7P9NTlxV/qiqiK3WyvM8qR4r9QEI57il5SfP7pjBTW3c5KTRPDfcabMIBwsLsAtyAFDNkReHczqqPAAraAQJ2CRhFJWB0NGzILOvlKf9ODEOC2EBJTq9FI0fVLMCuidrAzVJuDuO/wKQ8oA0oBLBJEl0FfaPDQMzckLIVsSV7ZACAjrpVmqTcf9mJqE+AtfQxKxvQTqTcCRJAsi+T1XmJqo5+TWQQ5Hy/AAQ2Zp8NoOISRwrHRCSr5UmpUjZNO0KxFogQiCeCBcfd3/X41uGJl0+x2Ltac/XngBmMzk2HCVGEQFAJpMlRAVMANYaBjDMgVbYdMuzGW6jGau8LpltzrjIzE6AtXZqNcNk4TDGAkrGV1ztIFFzWJDQGOOCT5VySRH46EdhuVIqI5LWNDIybK0lAiIYHRkBAGuZfI9IARAynpRlPukO8IQ+q655oLAIZ4JAEQ4OHlWKEmYAKI2NeUie9oAZWRSATQx5XvMPMskjmFmrzzVKchxTV5MbY4wjsq039mmqHRqGkaSxFawnbRIW3/NdY4qLn3fRyMDgyNCgr70FC/vcd5yxcSObeOTYoFizbu1aANCe73me21VEQDi7bp/raLLP9AytLet+TQJgknjViuXdXZ1HDh0cOHLotNWrPSKTGADYsG5dEkWH9+8/beXKvu5uV9c/Jw04idr1uJoONztpzR2j6CQjiqKpbou6+eabJx0ro2Oj+XwesYZnAjM7bDQ1ygDO3XTuaLFYLhb/9F1/dPlllzAzgKxavWrlqlXPPLPjzW960xt/5TUslpQz4VwLwOMX8xnUw6zT0TDPdhqHUJQiY0xrS+uZZ521e9fu5z//+X/0zj8IAj8bBJblovPPQ6DA9z70wQ/29XYDgO95KNRsT6sZZfRZxv3qHd1SqVQqlQqFwiQW7MlWYalcPjJwtK21tbO9w3C1wGnikSriaAKBATyXjMQCiEygkRIBD0EAjE2qXTWhRuF44nZG81eYBPI0DyBOSm5IAUGGyXyNMnuw5lTDHseBk9bDX0QURdHAwECSJL29vblcrn42GrTxUqgr5WgIRtvbW53/Qq5cfWKnMREgIsOiFQKhABCCYVaOxtuRq9R1BTsRaOAERWoOGksAxKWUpk2tlSuKYkkB4+qd0Jz5hJ7VOMAMk1YzNZxkjIyMNAufK60AwFpTLBaJsFDIKVIMk/eWIkJAEXYVhS7QDSyuABzItbSQ8dQvkRQdFXwuTN+00ubAmLQBLKfYXY1qDsZr3ifpjl+UcEtNLBAxjuPR0dEkSYwxQRBkMpnJIMqUIl04dmykWBrzPT9Ookw2yGfzmWxGkapRNabNzGvVXWmpYV2KBFsgEnHVYNUe179Icwh1icETHPBftKdoDHsYYyqVSqlUcoUmWuvOzk4nHDPZHG4CRkdHR0dGa8Cm0ioTZDzfh2oPTtf8V7saQ2ZSKRUaufohARYRQFJqvGIgVWgM5HI2BSlt3EqI1U6lmPZ2mly+jpONnhrpgqAjIa11pUzDhAQi1lE9TSzNSKl/0mbjjtoFUso0qkaV6ikIwVExixC5mBG6jI8aUUy9SUbVh5oZq2ZmImUtq2r3WpxI6DC5G5rrXSrCzISq1iIDEdNsO0LXo2OqH1ebNGttkiTWWmZ2JKoO++rq6qojEJteOGrWSqVSGR4ejuO0jZ7Wmq0V17bFcfqYxPPGC1BTyhSlEBBRsbXWMlUZ7aphXWExRKqm3GpF/W55iMgy82RAxh1h42E8l29RRfYxXX5C1xo4/UICloRQOTKT8TVzjHIIjpLK8zxSquZiKiK27Eh/jDG15Xc/uJoup5PdZdMUhWpcsPabqcrcpYYQked5xhhrbRBkjLG1dpP1j1zLZq3nDHYVna7LHFf7m9berIhELILUMb2k5asiUvsW9yettQsIFAqFQqHgrtywwcFk4aifzTAMS6VSnCTWmAlAGyIDq+oy1+SUiEQApUHSs3skAVvvYU+qrXDPMwnKdU0a67GBmjimBoJUr8/Vvm7iypu59oD1LGe1xZtwndpdybgCoGodZc15cQs8fhFEmLGLO9SRDbmvq24kq5TnTv+pBYkysfRw4iOkamz8ft20EAEzANdmtSbZ9UZoTQiy2Wxra6tf7V7ekFQBZwhx1etAa22jRm5YzfCqBSqrfU7w+I/6SemJ4xbL7CbgRBbrGSLOMm18pz5r5JS6lHP5SK3n04THwya+q15A65MT6vqqTo/MPpfLOOfHz3fQ/BTMj3nhmB/zwjE/5oVjfswLx/yYF475MS8c82NeOObHvHDMj3nhmB/zwjE/5se8cMyPeeGYH/PCMT/mhWN+/DzG/w8ZVWq+3Qah4AAAAABJRU5ErkJggg==",
};

// ---------- Utilitaires ----------
// ---- Dates : tout est en LOCAL, jamais d'ISO/UTC, pour éviter les décalages de fuseau ----
const pad2 = (n) => String(n).padStart(2, "0");
const toKey = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const todayISO = () => toKey(new Date());
// Parse une clé "YYYY-MM-DD" en Date locale (minuit local, pas UTC)
const parseKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const fmtDate = (key) =>
  parseKey(key).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
const fmtDateLong = (key) =>
  parseKey(key).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

// ---- Utilitaires de poids et tendance ----
// Calcule la moyenne mobile sur 7 jours pour chaque pesée
// Pour chaque pesée, on prend toutes les pesées dans la fenêtre [date-6j, date]
// et on retourne la moyenne. Si moins de 3 pesées dans la fenêtre, on retourne null
// (pas assez de données pour une vraie tendance).
function computeMovingAverage(weights, windowDays = 7) {
  if (!weights || weights.length === 0) return [];
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((w) => {
    const refDate = parseKey(w.date);
    const startDate = new Date(refDate);
    startDate.setDate(startDate.getDate() - (windowDays - 1));
    const inWindow = sorted.filter((x) => {
      const xd = parseKey(x.date);
      return xd >= startDate && xd <= refDate;
    });
    const avg =
      inWindow.length >= 3
        ? +(inWindow.reduce((s, x) => s + x.kg, 0) / inWindow.length).toFixed(2)
        : null;
    return { ...w, ma7: avg };
  });
}

// Calcule la tendance hebdomadaire : différence entre la moyenne mobile actuelle
// et celle d'il y a 7 jours. Retourne null si pas assez de données.
function computeWeeklyTrend(weights) {
  const withMA = computeMovingAverage(weights);
  const withMAvalid = withMA.filter((w) => w.ma7 !== null);
  if (withMAvalid.length === 0) return null;
  const latest = withMAvalid[withMAvalid.length - 1];
  // Cherche la moyenne mobile la plus proche d'il y a 7 jours
  const targetDate = new Date(parseKey(latest.date));
  targetDate.setDate(targetDate.getDate() - 7);
  let closest = null;
  let closestDiff = Infinity;
  withMAvalid.forEach((w) => {
    const wd = parseKey(w.date);
    const diff = Math.abs(wd - targetDate);
    if (diff < closestDiff) {
      closestDiff = diff;
      closest = w;
    }
  });
  if (!closest || closest.date === latest.date) return null;
  return +(latest.ma7 - closest.ma7).toFixed(2);
}

// Nombre de jours depuis la dernière pesée (0 = aujourd'hui, 1 = hier...)
function daysSinceLastWeight(weights) {
  if (!weights || weights.length === 0) return null;
  const sorted = [...weights].sort((a, b) => b.date.localeCompare(a.date));
  const last = parseKey(sorted[0].date);
  const today = parseKey(todayISO());
  return Math.round((today - last) / (1000 * 60 * 60 * 24));
}

function useLocalState(key, initial) {
  const [val, setVal] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return initial;
      const parsed = JSON.parse(raw);
      // Si initial est un objet (pas un tableau), on merge pour supporter
      // l'ajout de nouveaux champs sans perdre les anciens
      if (
        initial &&
        typeof initial === "object" &&
        !Array.isArray(initial) &&
        parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed)
      ) {
        return { ...initial, ...parsed };
      }
      return parsed;
    } catch (e) {
      console.warn(`[Strenua] localStorage corrompu pour "${key}", réinitialisation.`, e);
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      // Quota dépassé ou mode privé Safari : on ne casse pas l'app
      console.warn(`[Strenua] Impossible d'écrire "${key}" dans localStorage.`, e);
    }
  }, [key, val]);
  return [val, setVal];
}

// ---- Export / Import des données ----
// Déclenche le téléchargement d'un fichier texte depuis le navigateur
function downloadFile(filename, content, mime = "application/json") {
  try {
    const blob = new Blob([content], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // Libère la mémoire après un court délai
    setTimeout(() => URL.revokeObjectURL(url), 100);
    return true;
  } catch (e) {
    console.warn("[Strenua] Échec du téléchargement", e);
    return false;
  }
}

// Échappement CSV : double les guillemets et encadre si nécessaire
function csvEscape(v) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (/[",;\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

// Génère un CSV depuis un tableau d'objets plats
function toCSV(rows, headers) {
  if (!rows || rows.length === 0) return headers.join(";") + "\n";
  const head = headers.join(";");
  const body = rows
    .map((r) => headers.map((h) => csvEscape(r[h])).join(";"))
    .join("\n");
  return head + "\n" + body + "\n";
}

// ---- Système de toast global (événements custom pour éviter le prop drilling) ----
function showToast(message, type = "success") {
  window.dispatchEvent(
    new CustomEvent("mu-toast", { detail: { message, type } })
  );
}

function ToastHost() {
  const [toast, setToast] = useState(null);
  useEffect(() => {
    let timeoutId;
    const handler = (e) => {
      setToast(e.detail);
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => setToast(null), 2800);
    };
    window.addEventListener("mu-toast", handler);
    return () => {
      window.removeEventListener("mu-toast", handler);
      clearTimeout(timeoutId);
    };
  }, []);
  if (!toast) return null;
  return (
    <div className={"toast " + toast.type}>
      {toast.type === "success" && <Check size={16} />}
      {toast.type === "error" && <X size={16} />}
      {toast.message}
    </div>
  );
}

// =========================================================================
// APP
// =========================================================================
export default function Strenua() {
  const [tab, setTab] = useState("home");
  const [profile, setProfile] = useLocalState("mu_profile", {
    ...DEFAULT_PROFILE,
    onboarded: false, // l'utilisateur tout neuf n'est pas onboardé
  });
  const [weights, setWeights] = useLocalState("mu_weights", []);
  const [meals, setMeals] = useLocalState("mu_meals", {}); // {date: [{name,qty,kcal,p,c,f}]}
  const [favorites, setFavorites] = useLocalState("mu_favorites", []); // [{name,qty,unit,kcal,p,c,f}]
  const [customFoods, setCustomFoods] = useLocalState("mu_custom_foods", []); // [{name,kcal,p,c,f,unit}] - aliments scannés
  const [sessions, setSessions] = useLocalState("mu_sessions", []);

  // On trouve la pesée la plus récente par date (tri défensif : en cas d'import
  // de backup ou de données malformées, on ne se fie pas à l'ordre du tableau).
  const currentWeight = useMemo(() => {
    if (!weights || weights.length === 0) return profile.startWeight;
    const sorted = [...weights].sort((a, b) => b.date.localeCompare(a.date));
    return sorted[0].kg;
  }, [weights, profile.startWeight]);
  const targets = useMemo(
    () => computeTargets(profile, currentWeight),
    [profile, currentWeight]
  );

  // Si l'utilisateur n'a pas encore complété l'onboarding → on le force
  if (!profile.onboarded) {
    return (
      <div className="app">
        <style>{CSS}</style>
        <Onboarding
          profile={profile}
          onComplete={(p) => {
            setProfile({ ...p, onboarded: true });
            // Si l'utilisateur a saisi un poids de départ, on l'ajoute aussi à l'historique
            if (p.startWeight && weights.length === 0) {
              setWeights([
                { date: todayISO(), kg: p.startWeight, note: "Pesée de départ" },
              ]);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="app">
      <style>{CSS}</style>
      <Header profile={profile} currentWeight={currentWeight} setTab={setTab} />

      <main className="main">
        {tab === "home" && (
          <Dashboard
            profile={profile}
            weights={weights}
            meals={meals}
            sessions={sessions}
            targets={targets}
            setTab={setTab}
          />
        )}
        {tab === "weight" && (
          <WeightSection
            weights={weights}
            setWeights={setWeights}
            profile={profile}
            setProfile={setProfile}
          />
        )}
        {tab === "food" && (
          <FoodSection
            meals={meals}
            setMeals={setMeals}
            targets={targets}
            favorites={favorites}
            setFavorites={setFavorites}
            customFoods={customFoods}
            setCustomFoods={setCustomFoods}
          />
        )}
        {tab === "train" && (
          <TrainSection
            sessions={sessions}
            setSessions={setSessions}
            profile={profile}
            currentWeight={currentWeight}
          />
        )}
        {tab === "profile" && (
          <ProfileSection
            profile={profile}
            setProfile={setProfile}
            targets={targets}
            weights={weights}
            setWeights={setWeights}
            meals={meals}
            setMeals={setMeals}
            sessions={sessions}
            setSessions={setSessions}
            favorites={favorites}
            setFavorites={setFavorites}
            customFoods={customFoods}
            setCustomFoods={setCustomFoods}
          />
        )}
      </main>

      <nav className="tabs">
        <TabBtn id="home" cur={tab} set={setTab} icon={<Home size={20} />} label="Accueil" />
        <TabBtn id="weight" cur={tab} set={setTab} icon={<TrendingUp size={20} />} label="Poids" />
        <TabBtn id="food" cur={tab} set={setTab} icon={<Apple size={20} />} label="Nutrition" />
        <TabBtn id="train" cur={tab} set={setTab} icon={<Dumbbell size={20} />} label="Séances" />
        <TabBtn id="profile" cur={tab} set={setTab} icon={<User size={20} />} label="Profil" />
      </nav>
      <ToastHost />
    </div>
  );
}

function TabBtn({ id, cur, set, icon, label }) {
  return (
    <button className={"tab " + (cur === id ? "active" : "")} onClick={() => set(id)}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

function Header({ profile, currentWeight, setTab }) {
  const hasWeight = currentWeight && profile.startWeight;
  const diff = hasWeight ? (currentWeight - profile.startWeight).toFixed(1) : null;
  const sign = diff !== null && diff >= 0 ? "+" : "";
  return (
    <header className="header">
      <button
        className="brand-btn"
        onClick={() => setTab && setTab("home")}
        aria-label="Accueil"
      >
        <div className="brand">
          <span className="logo">◭</span> STREN<span className="brand-accent">UA</span>
        </div>
        <div className="hello">Salut {profile.name || "toi"}</div>
      </button>
      <div className="header-right">
        {hasWeight && (
          <div className="header-stat">
            <div className="hs-label">Poids</div>
            <div className="hs-val">
              {currentWeight} <span>kg</span>
            </div>
            <div className={"hs-diff " + (diff >= 0 ? "up" : "down")}>
              {sign}
              {diff} kg
            </div>
          </div>
        )}
        <button
          className="header-icon-btn"
          onClick={() => setTab && setTab("profile")}
          aria-label="Profil et paramètres"
        >
          <Settings size={20} />
        </button>
      </div>
    </header>
  );
}

// =========================================================================
// DASHBOARD
// =========================================================================
function Dashboard({ profile, weights, meals, sessions, targets, setTab }) {
  const today = todayISO();
  const todayMeals = meals[today] || [];
  const totals = todayMeals.reduce(
    (a, m) => ({
      kcal: a.kcal + m.kcal,
      p: a.p + m.p,
      c: a.c + m.c,
      f: a.f + m.f,
    }),
    { kcal: 0, p: 0, c: 0, f: 0 }
  );
  const lastSession = sessions[sessions.length - 1];
  const weightProgress = Math.min(
    100,
    Math.max(
      0,
      ((weights[weights.length - 1]?.kg - profile.startWeight) /
        (profile.goalWeight - profile.startWeight)) *
        100
    )
  );

  return (
    <section className="page">
      <h1 className="page-title">
        <span className="eyebrow">Dashboard</span>
        Ta journée
      </h1>

      {(() => {
        const since = daysSinceLastWeight(weights);
        if (since !== null && since >= 3) {
          return (
            <div
              className="card alert-card"
              onClick={() => setTab("weight")}
              style={{ cursor: "pointer" }}
            >
              <div className="card-head">
                <TrendingUp size={18} color="#c9a96e" />
                <span>Pesée à faire</span>
              </div>
              <p className="advice">
                Tu n'as pas pesé depuis <strong>{since} jours</strong>. Une pesée
                régulière (idéalement quotidienne, à jeun le matin) est essentielle
                pour suivre ta vraie tendance.
              </p>
            </div>
          );
        }
        return null;
      })()}

      <div className="card big-card goal-card">
        <div className="goal-head">
          <div>
            <div className="eyebrow">Objectif prise de masse</div>
            <div className="goal-vals">
              {weights[weights.length - 1]?.kg} kg → {profile.goalWeight} kg
            </div>
          </div>
          <Target size={32} />
        </div>
        <div className="progress">
          <div className="progress-bar" style={{ width: weightProgress + "%" }} />
        </div>
        <div className="goal-foot">
          {Math.round(weightProgress)}% du chemin parcouru
        </div>
      </div>

      <div className="grid-2">
        <div className="card" onClick={() => setTab("food")}>
          <div className="card-head">
            <Flame size={20} color="#7fa689" />
            <span>Calories aujourd'hui</span>
          </div>
          <div className="big">{totals.kcal}</div>
          <div className="sub">
            / {targets.kcal} kcal ({targets.kcal - totals.kcal} restantes)
          </div>
          <div className="macro-mini">
            <span><Beef size={12} /> {totals.p}g</span>
            <span><Wheat size={12} /> {totals.c}g</span>
            <span><Droplet size={12} /> {totals.f}g</span>
          </div>
        </div>

        <div className="card" onClick={() => setTab("train")}>
          <div className="card-head">
            <Dumbbell size={20} color="#c9a96e" />
            <span>Dernière séance</span>
          </div>
          {lastSession ? (
            <>
              <div className="big-sm">Séance {lastSession.type || "?"}</div>
              <div className="sub">
                {lastSession.date ? fmtDate(lastSession.date) : "Date inconnue"}
              </div>
              <div className="sub">
                {(lastSession.exercises || []).length} exercices
              </div>
            </>
          ) : (
            <div className="sub">Aucune séance enregistrée</div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <Sparkles size={18} color="#7fa689" />
          <span>Conseil du jour</span>
        </div>
        <p className="advice">
          {getDailyAdvice(profile, totals, targets, weights)}
        </p>
      </div>

      <div className="quick-actions">
        <button className="qa" onClick={() => setTab("weight")}>
          <TrendingUp size={18} /> Peser
        </button>
        <button className="qa" onClick={() => setTab("food")}>
          <Plus size={18} /> Repas
        </button>
        <button className="qa" onClick={() => setTab("train")}>
          <Play size={18} /> Séance
        </button>
      </div>
    </section>
  );
}

function getDailyAdvice(profile, totals, targets, weights) {
  const deficit = targets.kcal - totals.kcal;
  if (weights.length >= 2) {
    const diff = weights[weights.length - 1].kg - weights[weights.length - 2].kg;
    if (diff < -0.3)
      return `Tu as perdu ${Math.abs(diff).toFixed(1)} kg depuis la dernière pesée. Pour une prise de masse, ajoute ~300 kcal et vérifie tes apports en glucides autour de l'entraînement.`;
    if (diff > 0.5)
      return `Belle progression (+${diff.toFixed(1)} kg) ! Continue sur cette lancée, la qualité prime : protéines à chaque repas, hydratation, sommeil 7-9h.`;
  }
  if (deficit > 500)
    return `Il te reste ${deficit} kcal à manger aujourd'hui. Un shake avoine + whey + banane + beurre de cacahuète = +600 kcal rapides.`;
  if (totals.p < targets.protein * 0.6)
    return `Apports en protéines encore bas (${totals.p}g / ${targets.protein}g). Vise 30-40g par repas : poulet, œufs, skyr, whey.`;
  return `Objectif du jour : ${targets.kcal} kcal, ${targets.protein}g de protéines. En prise de masse, la régularité bat l'intensité.`;
}

// =========================================================================
// SECTION POIDS
// =========================================================================
function WeightSection({ weights, setWeights, profile, setProfile }) {
  const [kg, setKg] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayISO());
  const [editingGoal, setEditingGoal] = useState(false);
  const [confirmDeleteDate, setConfirmDeleteDate] = useState(null);

  const addWeight = () => {
    const v = parseFloat(kg);
    if (!v || isNaN(v) || v <= 0 || v > 500) {
      showToast("Saisis un poids valide", "error");
      return;
    }
    const existing = weights.find((w) => w.date === date);
    const newList = [...weights.filter((w) => w.date !== date), { date, kg: v, note }]
      .sort((a, b) => a.date.localeCompare(b.date));
    setWeights(newList);
    setKg("");
    setNote("");
    // Message explicite selon création ou mise à jour — plus de suppression silencieuse
    showToast(
      existing
        ? `Pesée du ${fmtDate(date)} mise à jour (${existing.kg} → ${v} kg)`
        : "Pesée enregistrée"
    );
  };

  const removeWeight = (d) => {
    setWeights(weights.filter((w) => w.date !== d));
    setConfirmDeleteDate(null);
    showToast("Pesée supprimée");
  };

  // Moyenne mobile sur 7 jours pour chaque pesée + tendance hebdomadaire
  const weightsWithMA = useMemo(() => computeMovingAverage(weights), [weights]);
  const chartData = weightsWithMA.map((w) => ({ ...w, label: fmtDate(w.date) }));
  const weeklyTrend = useMemo(() => computeWeeklyTrend(weights), [weights]);
  const currentMA = weightsWithMA.length > 0 ? weightsWithMA[weightsWithMA.length - 1].ma7 : null;
  const analysis = analyzeWeight(weights, profile, weeklyTrend, currentMA);

  return (
    <section className="page">
      <h1 className="page-title">
        <span className="eyebrow">Section 01</span>
        Suivi du poids
      </h1>

      <div className="card">
        <div className="card-head">
          <Target size={18} color="#7fa689" />
          <span>Objectif</span>
          <button className="ghost-btn" onClick={() => setEditingGoal(!editingGoal)}>
            <Edit3 size={14} />
          </button>
        </div>
        {editingGoal ? (
          <div className="row">
            <input
              type="number"
              value={profile.goalWeight}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (!isNaN(v) && v > 0) {
                  setProfile({ ...profile, goalWeight: v });
                }
              }}
              className="inp"
            />
            <span>kg</span>
            <button className="btn" onClick={() => setEditingGoal(false)}>OK</button>
          </div>
        ) : (
          <div className="big">{profile.goalWeight} kg</div>
        )}
      </div>

      {/* Carte tendance hebdomadaire (basée sur moyenne mobile 7j) */}
      {currentMA !== null && (
        <div className="card trend-card">
          <div className="card-head">
            <TrendingUp size={18} color="#7fa689" />
            <span>Tendance lissée (moyenne 7 jours)</span>
          </div>
          <div className="trend-grid">
            <div className="trend-block">
              <div className="trend-lbl">Moyenne actuelle</div>
              <div className="trend-val">
                {currentMA} <span>kg</span>
              </div>
            </div>
            <div className="trend-block">
              <div className="trend-lbl">Variation / semaine</div>
              {weeklyTrend !== null ? (
                <div className={"trend-val " + (weeklyTrend >= 0 ? "up" : "down")}>
                  {weeklyTrend >= 0 ? "+" : ""}
                  {weeklyTrend} <span>kg</span>
                </div>
              ) : (
                <div className="trend-val muted">—</div>
              )}
            </div>
          </div>
          <div className="trend-verdict">{getTrendVerdict(weeklyTrend, profile.goal)}</div>
        </div>
      )}

      {chartData.length > 0 && (
        <div className="card">
          <div className="card-head">
            <TrendingUp size={18} color="#7fa689" />
            <span>Évolution</span>
          </div>
          <div className="chart-legend">
            <span className="legend-dot raw" /> Pesées brutes
            <span className="legend-dot ma" /> Moyenne 7j
          </div>
          <div style={{ width: "100%", height: 220 }}>
            <ResponsiveContainer>
              <LineChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid stroke="#2a2a2e" strokeDasharray="3 3" />
                <XAxis dataKey="label" stroke="#888" fontSize={11} />
                <YAxis
                  stroke="#888"
                  fontSize={11}
                  domain={["dataMin - 1", "dataMax + 1"]}
                />
                <Tooltip
                  contentStyle={{
                    background: "#1a1a1e",
                    border: "1px solid #333",
                    borderRadius: 8,
                  }}
                />
                <ReferenceLine
                  y={profile.goalWeight}
                  stroke="#7fa689"
                  strokeDasharray="5 5"
                  label={{ value: "Objectif", fill: "#7fa689", fontSize: 11 }}
                />
                <Line
                  type="monotone"
                  dataKey="kg"
                  stroke="#444"
                  strokeWidth={1.5}
                  dot={{ r: 3, fill: "#666" }}
                  name="Brut"
                />
                <Line
                  type="monotone"
                  dataKey="ma7"
                  stroke="#7fa689"
                  strokeWidth={3}
                  dot={false}
                  connectNulls
                  name="Moyenne 7j"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-head">
          <Sparkles size={18} color="#c9a96e" />
          <span>Analyse</span>
        </div>
        <p className="advice">{analysis}</p>
      </div>

      <div className="card">
        <div className="card-head">
          <Plus size={18} />
          <span>Ajouter une pesée</span>
        </div>
        <div className="stack">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="inp"
          />
          <input
            type="number"
            step="0.1"
            inputMode="decimal"
            placeholder="Poids en kg"
            value={kg}
            onChange={(e) => setKg(e.target.value)}
            className="inp"
          />
          <input
            type="text"
            placeholder="Note (fatigue, séance, repas...)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="inp"
          />
          <button className="btn primary" onClick={addWeight}>
            Enregistrer
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <span>Historique ({weights.length})</span>
        </div>
        <div className="history">
          {[...weights].reverse().map((w) => (
            <div key={w.date} className="hist-row">
              <div>
                <div className="hist-date">{fmtDate(w.date)}</div>
                {w.note && <div className="hist-note">{w.note}</div>}
              </div>
              <div className="hist-right">
                <div className="hist-val">{w.kg} kg</div>
                <button
                  className="ghost-btn"
                  aria-label="Supprimer cette pesée"
                  onClick={() => setConfirmDeleteDate(w.date)}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {confirmDeleteDate && (
        <div className="modal-backdrop" onClick={() => setConfirmDeleteDate(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">Supprimer cette pesée ?</div>
            <div className="modal-text">
              La pesée du {fmtDateLong(confirmDeleteDate)} sera définitivement supprimée.
            </div>
            <div className="modal-actions">
              <button className="btn" onClick={() => setConfirmDeleteDate(null)}>
                Annuler
              </button>
              <button className="btn danger" onClick={() => removeWeight(confirmDeleteDate)}>
                <Trash2 size={16} /> Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// Verdict textuel basé sur la tendance hebdomadaire et l'objectif
function getTrendVerdict(weeklyTrend, goal) {
  if (weeklyTrend === null) {
    return "Pas encore assez de données pour calculer une vraie tendance. Continue à peser régulièrement.";
  }
  if (goal === "prise_de_masse") {
    if (weeklyTrend < 0)
      return "⚠️ Tu perds du poids alors que tu cherches à en prendre. Augmente ton apport calorique de 200-300 kcal/jour.";
    if (weeklyTrend < 0.2)
      return "Rythme un peu lent pour une prise de masse. Vise +0,3 à +0,5 kg/semaine. Augmente légèrement les calories.";
    if (weeklyTrend <= 0.5)
      return "✅ Rythme idéal de prise de masse propre. Continue comme ça.";
    if (weeklyTrend <= 0.8)
      return "Rythme rapide — tu prendras du muscle mais aussi un peu de gras. Acceptable si tu es sec.";
    return "⚠️ Trop rapide (>0,8 kg/sem). Tu prends surtout du gras. Réduis ton surplus calorique de 200 kcal/jour.";
  }
  if (goal === "perte") {
    if (weeklyTrend > 0)
      return "⚠️ Tu prends du poids alors que tu veux en perdre. Réduis ton apport ou augmente l'activité.";
    if (weeklyTrend > -0.3)
      return "Rythme un peu lent. Vise -0,5 à -0,8 kg/semaine.";
    if (weeklyTrend >= -0.8)
      return "✅ Rythme idéal de perte de poids durable.";
    return "⚠️ Trop rapide. Tu risques de perdre du muscle. Mange un peu plus.";
  }
  // maintien
  if (Math.abs(weeklyTrend) <= 0.2)
    return "✅ Poids stable, tu maintiens parfaitement.";
  if (weeklyTrend > 0)
    return "Légère prise. Si c'est volontaire, continue. Sinon réduis légèrement.";
  return "Légère perte. Si c'est volontaire, continue. Sinon mange un peu plus.";
}

function analyzeWeight(weights, profile, weeklyTrend, currentMA) {
  if (weights.length === 0) return "Enregistre ta première pesée pour démarrer le suivi.";
  if (weights.length === 1)
    return "Une seule pesée enregistrée. Continue chaque jour pour voir apparaître ta tendance lissée.";

  const last = weights[weights.length - 1];
  const first = weights[0];
  const diffTotal = last.kg - first.kg;
  // Si on a une moyenne mobile, on l'utilise pour la "valeur de référence" actuelle
  // (plus juste que le poids brut du dernier jour qui peut fluctuer)
  const refKg = currentMA || last.kg;
  const remaining = profile.goalWeight - refKg;

  let trend;
  if (weeklyTrend !== null) {
    if (weeklyTrend > 0.1)
      trend = `Tendance : +${weeklyTrend} kg/semaine (basée sur la moyenne lissée).`;
    else if (weeklyTrend < -0.1)
      trend = `Tendance : ${weeklyTrend} kg/semaine (basée sur la moyenne lissée).`;
    else
      trend = "Tendance : stable sur la dernière semaine.";
  } else {
    trend = "Pas encore assez de pesées pour calculer une vraie tendance hebdomadaire.";
  }

  const total =
    diffTotal >= 0
      ? ` Depuis le début : +${diffTotal.toFixed(1)} kg.`
      : ` Depuis le début : ${diffTotal.toFixed(1)} kg.`;

  let goalText = "";
  if (remaining > 0.5) {
    // Estimation du temps restant si tendance positive et objectif prise de masse
    if (weeklyTrend && weeklyTrend > 0.1 && profile.goal === "prise_de_masse") {
      const weeksLeft = Math.ceil(remaining / weeklyTrend);
      goalText = ` Il te reste ${remaining.toFixed(1)} kg pour atteindre ton objectif — environ ${weeksLeft} semaines à ce rythme.`;
    } else {
      goalText = ` Il te reste ${remaining.toFixed(1)} kg pour atteindre ton objectif.`;
    }
  } else if (remaining < -0.5) {
    goalText = ` Tu as dépassé ton objectif de ${Math.abs(remaining).toFixed(1)} kg.`;
  } else {
    goalText = " 🎉 Tu es à ton objectif !";
  }

  return trend + total + goalText;
}

// =========================================================================
// SECTION NUTRITION
// =========================================================================
function FoodSection({ meals, setMeals, targets, favorites, setFavorites, customFoods, setCustomFoods }) {
  const [view, setView] = useState("log"); // log | add | favs | recipes | label
  const [date, setDate] = useState(todayISO());
  const dayMeals = meals[date] || [];
  const totals = dayMeals.reduce(
    (a, m) => ({
      kcal: a.kcal + m.kcal,
      p: a.p + m.p,
      c: a.c + m.c,
      f: a.f + m.f,
    }),
    { kcal: 0, p: 0, c: 0, f: 0 }
  );

  // ---- Helpers favoris ----
  // On considère qu'un repas est "identique" à un favori s'il a le même nom + quantité
  const favKey = (m) => `${(m.name || "").toLowerCase().trim()}__${m.qty}__${m.unit || "g"}`;
  const isFav = (m) => favorites.some((f) => favKey(f) === favKey(m));

  const toggleFav = (m) => {
    if (isFav(m)) {
      setFavorites(favorites.filter((f) => favKey(f) !== favKey(m)));
      showToast(`${m.name} retiré des favoris`);
    } else {
      // On ne garde que les champs utiles (pas besoin de stocker la date etc.)
      const clean = {
        name: m.name,
        qty: m.qty,
        unit: m.unit || "g",
        kcal: m.kcal,
        p: m.p,
        c: m.c,
        f: m.f,
      };
      setFavorites([clean, ...favorites]);
      showToast(`${m.name} ajouté aux favoris`);
    }
  };

  const removeFav = (i) => {
    const removed = favorites[i];
    setFavorites(favorites.filter((_, idx) => idx !== i));
    showToast(`${removed?.name || "Favori"} retiré`);
  };

  const addMeal = (m) => {
    const next = { ...meals, [date]: [...(meals[date] || []), m] };
    setMeals(next);
    setView("log");
    showToast(`${m.name} ajouté`);
  };
  const removeMeal = (i) => {
    const removed = dayMeals[i];
    const next = { ...meals, [date]: dayMeals.filter((_, idx) => idx !== i) };
    setMeals(next);
    showToast(`${removed?.name || "Repas"} supprimé`);
  };

  return (
    <section className="page">
      <h1 className="page-title">
        <span className="eyebrow">Section 02</span>
        Nutrition
      </h1>

      <div className="seg">
        <button className={view === "log" ? "seg-on" : ""} onClick={() => setView("log")}>
          Journal
        </button>
        <button className={view === "add" ? "seg-on" : ""} onClick={() => setView("add")}>
          Ajouter
        </button>
        <button className={view === "favs" ? "seg-on" : ""} onClick={() => setView("favs")}>
          Favoris
        </button>
        <button className={view === "label" ? "seg-on" : ""} onClick={() => setView("label")}>
          Étiquette
        </button>
        <button className={view === "recipes" ? "seg-on" : ""} onClick={() => setView("recipes")}>
          Recettes
        </button>
      </div>

      {view === "log" && (
        <>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="inp"
          />
          <MacroRing totals={totals} targets={targets} />
          <div className="card">
            <div className="card-head">
              <span>Repas du jour ({dayMeals.length})</span>
            </div>
            {dayMeals.length === 0 && <p className="sub">Aucun repas enregistré.</p>}
            {dayMeals.map((m, i) => (
              <div key={i} className="meal-row">
                <div>
                  <div className="meal-name">{m.name}</div>
                  <div className="meal-qty">
                    {m.qty} {m.unit || "g"} · {m.kcal} kcal
                  </div>
                  <div className="meal-macro">
                    P {m.p}g · G {m.c}g · L {m.f}g
                  </div>
                </div>
                <div className="meal-actions">
                  <button
                    className={`ghost-btn fav-btn${isFav(m) ? " on" : ""}`}
                    aria-label={isFav(m) ? `Retirer ${m.name} des favoris` : `Ajouter ${m.name} aux favoris`}
                    onClick={() => toggleFav(m)}
                  >
                    <Star size={14} fill={isFav(m) ? "currentColor" : "none"} />
                  </button>
                  <button
                    className="ghost-btn"
                    aria-label={`Supprimer ${m.name}`}
                    onClick={() => removeMeal(i)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="card">
            <div className="card-head">
              <Sparkles size={18} color="#7fa689" />
              <span>Conseil</span>
            </div>
            <p className="advice">{getFoodAdvice(totals, targets)}</p>
          </div>
        </>
      )}

      {view === "add" && (
        <AddFood
          onAdd={addMeal}
          customFoods={customFoods}
          setCustomFoods={setCustomFoods}
        />
      )}
      {view === "favs" && (
        <FavoritesView
          favorites={favorites}
          onAdd={addMeal}
          onRemove={removeFav}
        />
      )}
      {view === "label" && (
        <LabelScanner
          onAdd={addMeal}
          customFoods={customFoods}
          setCustomFoods={setCustomFoods}
        />
      )}
      {view === "recipes" && <RecipesView onAdd={addMeal} />}
    </section>
  );
}

function FavoritesView({ favorites, onAdd, onRemove }) {
  if (favorites.length === 0) {
    return (
      <div className="card">
        <div className="card-head">
          <Star size={18} color="#c9a96e" />
          <span>Favoris</span>
        </div>
        <p className="sub">
          Aucun favori pour l'instant. Dans ton journal du jour, clique sur l'étoile
          à côté d'un repas pour le sauvegarder ici et le réajouter en un clic.
        </p>
      </div>
    );
  }
  return (
    <div className="card">
      <div className="card-head">
        <Star size={18} color="#c9a96e" />
        <span>Favoris ({favorites.length})</span>
      </div>
      {favorites.map((m, i) => (
        <div key={i} className="meal-row">
          <div>
            <div className="meal-name">{m.name}</div>
            <div className="meal-qty">
              {m.qty} {m.unit || "g"} · {m.kcal} kcal
            </div>
            <div className="meal-macro">
              P {m.p}g · G {m.c}g · L {m.f}g
            </div>
          </div>
          <div className="meal-actions">
            <button
              className="ghost-btn fav-add"
              aria-label={`Ajouter ${m.name} au journal`}
              onClick={() => onAdd({ ...m })}
            >
              <Plus size={14} />
            </button>
            <button
              className="ghost-btn"
              aria-label={`Retirer ${m.name} des favoris`}
              onClick={() => onRemove(i)}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function MacroRing({ totals, targets }) {
  const Pct = (v, t) => Math.min(100, (v / t) * 100);
  return (
    <div className="card macro-card">
      <div className="kcal-big">
        <div className="kcal-num">{totals.kcal}</div>
        <div className="kcal-lbl">/ {targets.kcal} kcal</div>
      </div>
      <div className="progress">
        <div
          className="progress-bar"
          style={{ width: Pct(totals.kcal, targets.kcal) + "%" }}
        />
      </div>
      <div className="macros">
        <MacroBar
          icon={<Beef size={14} />}
          label="Protéines"
          val={totals.p}
          tgt={targets.protein}
          color="#7fa689"
        />
        <MacroBar
          icon={<Wheat size={14} />}
          label="Glucides"
          val={totals.c}
          tgt={targets.carbs}
          color="#c9a96e"
        />
        <MacroBar
          icon={<Droplet size={14} />}
          label="Lipides"
          val={totals.f}
          tgt={targets.fat}
          color="#7fa689"
        />
      </div>
    </div>
  );
}

function MacroBar({ icon, label, val, tgt, color }) {
  const pct = Math.min(100, (val / tgt) * 100);
  return (
    <div className="macro-bar">
      <div className="macro-bar-head">
        <span>
          {icon} {label}
        </span>
        <span>
          {Math.round(val)} / {tgt}g
        </span>
      </div>
      <div className="mb-track">
        <div className="mb-fill" style={{ width: pct + "%", background: color }} />
      </div>
    </div>
  );
}

function getFoodAdvice(totals, targets) {
  const k = targets.kcal - totals.kcal;
  const p = targets.protein - totals.p;
  if (totals.kcal === 0) return "Aucun repas encore. Commence fort avec un petit-dej riche en protéines (œufs + avoine + fruit).";
  if (k > 800) return `Il te reste ${k} kcal — ajoute des aliments caloriquement denses : avocat, beurre de cacahuète, amandes, huile d'olive dans tes plats.`;
  if (p > 50) return `Encore ${p}g de protéines à atteindre. Un shake whey + lait + flocons = +40g facilement.`;
  if (k < -200) return `Tu as dépassé de ${-k} kcal. Pas grave une fois, mais vise la régularité sur 7 jours.`;
  return `Tu es dans tes clous. Continue comme ça, la constance est la clé.`;
}

function AddFood({ onAdd, customFoods, setCustomFoods }) {
  const [mode, setMode] = useState("db"); // db | manual
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [qty, setQty] = useState("100");
  const [manual, setManual] = useState({ name: "", qty: "100", kcal: "", p: "", c: "", f: "" });

  // Fusion base interne + aliments persos (scannés). Les persos sont marqués
  // avec _custom: true pour l'affichage et la suppression.
  const allFoods = useMemo(
    () => [
      ...(customFoods || []).map((f) => ({ ...f, _custom: true })),
      ...FOOD_DB,
    ],
    [customFoods]
  );

  const filtered = allFoods
    .filter((f) => f.name.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 10);

  const removeCustom = (name, e) => {
    e.stopPropagation();
    if (!setCustomFoods) return;
    setCustomFoods(customFoods.filter((f) => f.name !== name));
    showToast(`${name} retiré de ta base`);
  };

  const submitDb = () => {
    if (!selected || !qty) return;
    const factor = parseFloat(qty) / 100;
    onAdd({
      name: selected.name,
      qty: parseFloat(qty),
      unit: selected.unit,
      kcal: Math.round(selected.kcal * factor),
      p: +(selected.p * factor).toFixed(1),
      c: +(selected.c * factor).toFixed(1),
      f: +(selected.f * factor).toFixed(1),
    });
  };

  const submitManual = () => {
    if (!manual.name || !manual.kcal) return;
    onAdd({
      name: manual.name,
      qty: parseFloat(manual.qty) || 100,
      unit: "g",
      kcal: Math.round(parseFloat(manual.kcal)),
      p: +parseFloat(manual.p || 0).toFixed(1),
      c: +parseFloat(manual.c || 0).toFixed(1),
      f: +parseFloat(manual.f || 0).toFixed(1),
    });
  };

  return (
    <div className="card">
      <div className="seg small">
        <button className={mode === "db" ? "seg-on" : ""} onClick={() => setMode("db")}>
          Base de données
        </button>
        <button className={mode === "manual" ? "seg-on" : ""} onClick={() => setMode("manual")}>
          Manuel
        </button>
      </div>

      {mode === "db" && (
        <div className="stack">
          <input
            className="inp"
            placeholder="Chercher un aliment (ex: poulet)"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelected(null);
            }}
          />
          {query && !selected && (
            <div className="suggest">
              {filtered.map((f) => (
                <button key={f.name} className="sug-item" onClick={() => setSelected(f)}>
                  <span className="sug-name">
                    {f.name}
                    {f._custom && <span className="sug-badge">perso</span>}
                  </span>
                  <span className="sug-right">
                    <span className="sug-kcal">{f.kcal} kcal/100{f.unit}</span>
                    {f._custom && (
                      <span
                        className="sug-del"
                        role="button"
                        aria-label={`Supprimer ${f.name} de ta base`}
                        onClick={(e) => removeCustom(f.name, e)}
                      >
                        <Trash2 size={13} />
                      </span>
                    )}
                  </span>
                </button>
              ))}
              {filtered.length === 0 && <div className="sub">Aucun résultat</div>}
            </div>
          )}
          {selected && (
            <>
              <div className="selected-food">
                <strong>{selected.name}</strong>
                <div className="sub">
                  {selected.kcal} kcal · P {selected.p}g · G {selected.c}g · L {selected.f}g /
                  100{selected.unit}
                </div>
              </div>
              <div className="row">
                <input
                  className="inp"
                  type="number"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                />
                <span>{selected.unit}</span>
              </div>
              <button className="btn primary" onClick={submitDb}>
                Ajouter au journal
              </button>
            </>
          )}
        </div>
      )}

      {mode === "manual" && (
        <div className="stack">
          <input
            className="inp"
            placeholder="Nom de l'aliment"
            value={manual.name}
            onChange={(e) => setManual({ ...manual, name: e.target.value })}
          />
          <input
            className="inp"
            type="number"
            placeholder="Quantité (g)"
            value={manual.qty}
            onChange={(e) => setManual({ ...manual, qty: e.target.value })}
          />
          <input
            className="inp"
            type="number"
            placeholder="Calories (total pour cette quantité)"
            value={manual.kcal}
            onChange={(e) => setManual({ ...manual, kcal: e.target.value })}
          />
          <div className="row">
            <input
              className="inp"
              type="number"
              placeholder="Prot (g)"
              value={manual.p}
              onChange={(e) => setManual({ ...manual, p: e.target.value })}
            />
            <input
              className="inp"
              type="number"
              placeholder="Gluc (g)"
              value={manual.c}
              onChange={(e) => setManual({ ...manual, c: e.target.value })}
            />
            <input
              className="inp"
              type="number"
              placeholder="Lip (g)"
              value={manual.f}
              onChange={(e) => setManual({ ...manual, f: e.target.value })}
            />
          </div>
          <button className="btn primary" onClick={submitManual}>
            Ajouter au journal
          </button>
        </div>
      )}
    </div>
  );
}

function LabelScanner({ onAdd, customFoods, setCustomFoods }) {
  const [status, setStatus] = useState("idle"); // idle | loading | result | error
  const [result, setResult] = useState(null);
  const [qty, setQty] = useState("100");
  const [error, setError] = useState("");
  const [editName, setEditName] = useState("");
  const [saveToBase, setSaveToBase] = useState(true);

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setStatus("loading");
    setError("");
    try {
      const b64 = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result.split(",")[1]);
        r.onerror = () => rej(new Error("Read failed"));
        r.readAsDataURL(file);
      });

      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 500,
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "image",
                  source: { type: "base64", media_type: file.type, data: b64 },
                },
                {
                  type: "text",
                  text: `Analyse cette étiquette nutritionnelle. Renvoie UNIQUEMENT un objet JSON valide, sans texte avant ni après, sans markdown, avec cette structure exacte :
{"name": "nom du produit", "per": 100, "unit": "g", "kcal": nombre, "p": nombre, "c": nombre, "f": nombre}
Les valeurs p, c, f sont en grammes, kcal en kilocalories, toutes pour 100g (ou 100ml si liquide).`,
                },
              ],
            },
          ],
        }),
      });
      const data = await response.json();
      const text = data.content.map((i) => i.text || "").join("").trim();
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setResult(parsed);
      setEditName(parsed.name || "");
      setStatus("result");
    } catch (err) {
      console.error(err);
      setError("Impossible de lire l'étiquette. Réessaie avec une photo plus nette ou utilise la saisie manuelle.");
      setStatus("error");
    }
  };

  const addToLog = () => {
    const factor = parseFloat(qty) / 100;
    const name = (editName || result.name || "Aliment scanné").trim();
    const unit = result.unit || "g";

    // Sauvegarde dans la base perso (dédupliquée par nom, insensible à la casse)
    if (saveToBase && setCustomFoods) {
      const exists = (customFoods || []).some(
        (f) => f.name.toLowerCase() === name.toLowerCase()
      );
      if (!exists) {
        const newFood = {
          name,
          kcal: Math.round(result.kcal),
          p: +parseFloat(result.p).toFixed(1),
          c: +parseFloat(result.c).toFixed(1),
          f: +parseFloat(result.f).toFixed(1),
          unit,
        };
        setCustomFoods([newFood, ...(customFoods || [])]);
      }
    }

    onAdd({
      name,
      qty: parseFloat(qty),
      unit,
      kcal: Math.round(result.kcal * factor),
      p: +(result.p * factor).toFixed(1),
      c: +(result.c * factor).toFixed(1),
      f: +(result.f * factor).toFixed(1),
    });
  };

  return (
    <div className="card">
      <div className="card-head">
        <Camera size={18} color="#7fa689" />
        <span>Scanner une étiquette</span>
      </div>
      <p className="sub">Prends ou importe une photo de l'étiquette nutritionnelle. L'IA extrait les valeurs automatiquement.</p>

      {status === "idle" && (
        <label className="btn primary file-btn">
          <Camera size={18} /> Importer / Prendre une photo
          <input type="file" accept="image/*" capture="environment" onChange={handleFile} hidden />
        </label>
      )}

      {status === "loading" && <div className="loading">Analyse en cours…</div>}

      {status === "error" && (
        <>
          <p className="err">{error}</p>
          <button className="btn" onClick={() => setStatus("idle")}>
            Réessayer
          </button>
        </>
      )}

      {status === "result" && result && (
        <div className="stack">
          <label className="onb-label">Nom de l'aliment</label>
          <input
            className="inp"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            placeholder="Nom (modifiable)"
          />
          <div className="selected-food">
            <div className="sub">
              {result.kcal} kcal · P {result.p}g · G {result.c}g · L {result.f}g / 100{result.unit || "g"}
            </div>
          </div>
          <div className="row">
            <input className="inp" type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
            <span>{result.unit || "g"}</span>
          </div>
          <label className="save-toggle">
            <input
              type="checkbox"
              checked={saveToBase}
              onChange={(e) => setSaveToBase(e.target.checked)}
            />
            <span>Enregistrer dans ma base (réutilisable via la recherche)</span>
          </label>
          <button className="btn primary" onClick={addToLog}>
            Ajouter au journal
          </button>
          <button className="btn" onClick={() => setStatus("idle")}>
            Scanner une autre
          </button>
        </div>
      )}
    </div>
  );
}

function RecipesView({ onAdd }) {
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(null);
  const filtered = filter === "all" ? RECIPES : RECIPES.filter((r) => r.tags.includes(filter));
  return (
    <div>
      <div className="seg small">
        <button className={filter === "all" ? "seg-on" : ""} onClick={() => setFilter("all")}>
          Tout
        </button>
        <button className={filter === "rapide" ? "seg-on" : ""} onClick={() => setFilter("rapide")}>
          Rapide
        </button>
        <button className={filter === "pas_cher" ? "seg-on" : ""} onClick={() => setFilter("pas_cher")}>
          Pas cher
        </button>
        <button className={filter === "proteine" ? "seg-on" : ""} onClick={() => setFilter("proteine")}>
          Protéiné
        </button>
      </div>
      {filtered.map((r, i) => (
        <div key={i} className="card recipe-card">
          <div className="recipe-head" onClick={() => setOpen(open === i ? null : i)}>
            <ChefHat size={18} color="#7fa689" />
            <div style={{ flex: 1 }}>
              <div className="recipe-name">{r.name}</div>
              <div className="sub">
                {r.time} · {r.price} · {r.kcal} kcal · {r.p}g prot
              </div>
            </div>
          </div>
          {open === i && (
            <div className="recipe-body">
              <div className="eyebrow">Ingrédients</div>
              <ul>
                {r.ingredients.map((ing, j) => (
                  <li key={j}>{ing}</li>
                ))}
              </ul>
              <div className="eyebrow">Préparation</div>
              <ol>
                {r.steps.map((s, j) => (
                  <li key={j}>{s}</li>
                ))}
              </ol>
              <button
                className="btn primary"
                onClick={() =>
                  onAdd({
                    name: r.name,
                    qty: 1,
                    unit: "portion",
                    kcal: r.kcal,
                    p: r.p,
                    c: r.c,
                    f: r.f,
                  })
                }
              >
                Ajouter au journal
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// =========================================================================
// SECTION SÉANCES
// =========================================================================
// =========================================================================
// SECTION SÉANCES (V2 — calendrier, timer, logique intelligente)
// =========================================================================

// Utilitaires dates
function getWeekKey(key) {
  const d = parseKey(key);
  const day = d.getDay() || 7; // lundi=1, dimanche=7
  d.setDate(d.getDate() - day + 1);
  return toKey(d);
}
function getMonthDays(year, month) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const days = [];
  const startDay = (first.getDay() || 7) - 1; // cases vides avant le 1
  for (let i = 0; i < startDay; i++) days.push(null);
  for (let d = 1; d <= last.getDate(); d++) {
    days.push(toKey(new Date(year, month, d)));
  }
  return days;
}
// Jour de la semaine à partir d'une clé locale
function getDayOfWeek(key) {
  return parseKey(key).getDay() || 7; // lundi=1
}

// IMC + coefficient ectomorphe
function computeBMI(weightKg, heightCm) {
  return weightKg / Math.pow(heightCm / 100, 2);
}

// Adapte un exercice au profil (ecto : plus de repos) + applique la double progression
// La règle :
//   - bodyweight : si toutes les séries ont atteint repsMax, on monte la fourchette d'1 cran (ex: 7-9 → 8-10)
//   - machine   : si toutes les séries ont atteint repsMax au même poids,
//                 on suggère +increment kg et on remet les reps en bas de fourchette (vraie double progression)
function adaptExercise(exKey, profile, lastPerf) {
  const base = EXERCISES[exKey];
  const bmi = computeBMI(profile.startWeight, profile.height);
  const isEcto = bmi < 20;
  const isMachine = base.type === "machine";

  // Les exercices d'échauffement gardent leurs valeurs fixes :
  // pas de progression auto, pas de modification de reps ou de poids.
  if (base.isWarmup) {
    return {
      ...base,
      key: exKey,
      reps: `${base.repsMin}-${base.repsMax}`,
      isMachine,
      suggestedWeight: null,
      lastWeight: null,
      lastReps: lastPerf?.performed || null,
      progressionMsg: null,
      progressionType: null,
    };
  }

  let sets = base.sets;
  let repsMin = base.repsMin;
  let repsMax = base.repsMax;
  let rest = base.rest;
  let suggestedWeight = lastPerf?.lastWeight || null;
  let progressionMsg = null;
  let progressionType = null; // "reps" | "weight" | null

  // Temps de repos exacts définis par exercice (120s sur les lourds,
  // 90s sur l'isolation). On n'applique plus de boost automatique —
  // les valeurs sont calibrées volontairement par exercice.

  if (lastPerf && lastPerf.allMaxed) {
    if (isMachine && lastPerf.lastWeight) {
      // Double progression machine : +increment kg, retour en bas de la fourchette
      const inc = base.increment || 2.5;
      suggestedWeight = +(lastPerf.lastWeight + inc).toFixed(1);
      // Les reps restent à la fourchette de base (on redescend au bas)
      progressionType = "weight";
      progressionMsg = `Tu as validé ${sets}×${base.repsMax} à ${lastPerf.lastWeight} kg la dernière fois. Nouvelle cible : ${base.repsMin}-${base.repsMax} reps à ${suggestedWeight} kg (+${inc} kg).`;
    } else if (!isMachine) {
      // Double progression bodyweight : on monte la fourchette
      repsMin = base.repsMin + 1;
      repsMax = base.repsMax + 1;
      progressionType = "reps";
      progressionMsg = `Tu as validé ${sets}×${base.repsMax} la dernière fois. Nouvelle cible : ${repsMin}-${repsMax} reps.`;
    }
  }

  return {
    ...base,
    key: exKey,
    sets,
    repsMin,
    repsMax,
    reps: `${repsMin}-${repsMax}`,
    rest,
    isMachine,
    suggestedWeight,
    lastWeight: lastPerf?.lastWeight || null,
    lastReps: lastPerf?.performed || null,
    progressionMsg,
    progressionType,
  };
}

// Choisit la séance du jour en fonction de l'historique de la semaine
function pickSessionForDay(iso, sessions, profile) {
  const weekKey = getWeekKey(iso);
  const weekSessions = sessions.filter((s) => getWeekKey(s.date) === weekKey && s.date < iso);
  const count = weekSessions.length;

  // Dernière séance faite (toutes semaines confondues, la plus récente avant ce jour)
  const past = sessions.filter((s) => s.date < iso).sort((a, b) => b.date.localeCompare(a.date));
  const last = past[0];

  // Règle : alterner A et B. Si la dernière était A → B, sinon A.
  let type = "A";
  if (last && last.type === "A") type = "B";

  // Si déjà 3 séances cette semaine → jour de repos suggéré
  let rest = false;
  if (count >= 3) rest = true;

  const dayOfWeek = getDayOfWeek(iso);
  let note = null;
  if (count === 1 && dayOfWeek >= 5) {
    note = "Seconde séance de la semaine : priorité haut du corps. On garde l'alternance A/B.";
  }
  if (count === 0) note = "Première séance de la semaine. On commence par " + type + ".";
  if (count === 2) note = "Troisième séance — semaine complète. Bon travail.";

  return { type, count, rest, note, lastDate: last?.date };
}

// Regarde la dernière fois où l'exercice a été fait et retourne :
//   - performed : les séries de la dernière fois
//   - lastWeight : le poids le plus utilisé (mode des charges) si machine
//   - allMaxed : true si TOUTES les séries ont atteint repsMax
//                ET (si machine) au même poids (sinon ça n'a pas de sens)
function getLastPerf(exKey, sessions) {
  const base = EXERCISES[exKey];
  if (!base) return null;
  const withEx = sessions
    .filter((s) => s.exercises.some((e) => e.key === exKey))
    .sort((a, b) => b.date.localeCompare(a.date));
  if (withEx.length === 0) return null;
  const latest = withEx[0].exercises.find((e) => e.key === exKey);
  const performed = latest.performed || [];
  if (performed.length < base.sets) return null;

  // Calcule le poids "de référence" de la dernière séance : le mode (poids le plus fréquent)
  let lastWeight = null;
  if (base.type === "machine") {
    const weights = performed
      .map((p) => parseFloat(p.weight))
      .filter((w) => !isNaN(w) && w > 0);
    if (weights.length > 0) {
      // Mode = valeur la plus fréquente
      const counts = {};
      weights.forEach((w) => (counts[w] = (counts[w] || 0) + 1));
      lastWeight = parseFloat(
        Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]
      );
    }
  }

  // allMaxed : toutes les reps >= repsMax
  let allMaxed = performed.every((p) => parseInt(p.reps) >= base.repsMax);
  // Pour les machines : il faut aussi que toutes les séries soient au même poids (le lastWeight)
  if (allMaxed && base.type === "machine" && lastWeight !== null) {
    allMaxed = performed.every((p) => parseFloat(p.weight) === lastWeight);
  }

  return { allMaxed, performed, lastWeight, date: withEx[0].date };
}

function TrainSection({ sessions, setSessions, profile, currentWeight }) {
  const [view, setView] = useState("calendar"); // calendar | analysis
  const [selectedDate, setSelectedDate] = useState(todayISO());
  // Séance en cours persistée : si tu refresh ou fermes l'app, tu la retrouves
  const [activeSession, setActiveSession] = useLocalState("mu_activeSession", null);

  // Migration défensive : si la séance persistée contient des exos dont la clé
  // n'existe plus dans EXERCISES (ex: après une mise à jour de l'app), on la reset
  // pour éviter les crashs au render (lecture de ex.sets, ex.reps, etc.).
  useEffect(() => {
    if (!activeSession) return;
    const invalid =
      !Array.isArray(activeSession.exercises) ||
      activeSession.exercises.length === 0 ||
      activeSession.exercises.some((ex) => !ex || !ex.name || ex.sets == null);
    if (invalid) {
      console.warn("[Strenua] activeSession invalide, reset.");
      setActiveSession(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="page">
      <h1 className="page-title">
        <span className="eyebrow">Section 03</span>
        Entraînement
      </h1>

      {!activeSession && (
        <div className="seg">
          <button className={view === "calendar" ? "seg-on" : ""} onClick={() => setView("calendar")}>
            Calendrier
          </button>
          <button className={view === "history" ? "seg-on" : ""} onClick={() => setView("history")}>
            Historique
          </button>
          <button className={view === "analysis" ? "seg-on" : ""} onClick={() => setView("analysis")}>
            Analyse
          </button>
        </div>
      )}

      {activeSession ? (
        <LiveSession
          activeSession={activeSession}
          updateActiveSession={setActiveSession}
          onFinish={(finalPerformed) => {
            // BUG FIX : on préserve les exercices complets (key, name, sets, reps, muscles...)
            // en mergeant les séries effectuées par-dessus. Sinon l'historique, la progression
            // automatique (getLastPerf filtre par e.key) et l'export CSV deviennent cassés.
            const mergedExercises = activeSession.exercises.map((ex, i) => ({
              ...ex,
              performed: (finalPerformed[i]?.performed || [])
                .filter((p) => p.reps && String(p.reps).trim() !== "")
                .map((p) => ({
                  reps: parseInt(p.reps) || 0,
                  weight: p.weight ? parseFloat(p.weight) || 0 : "",
                })),
            }));
            // On remplace la séance du jour si elle existait déjà (pour éviter les doublons
            // si on a lancé live le même jour qu'une saisie manuelle antérieure)
            const others = sessions.filter((s) => s.date !== activeSession.date);
            setSessions(
              [...others, {
                date: activeSession.date,
                type: activeSession.type,
                name: activeSession.name,
                color: activeSession.color,
                focus: activeSession.focus,
                exercises: mergedExercises,
              }].sort((a, b) => a.date.localeCompare(b.date))
            );
            setActiveSession(null);
            showToast("Séance terminée 💪");
          }}
          onCancel={() => setActiveSession(null)}
        />
      ) : (
        <>
          {view === "calendar" && (
            <CalendarView
              sessions={sessions}
              setSessions={setSessions}
              profile={profile}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              onStart={(sess) => {
                // On initialise la séance avec l'état de progression vide
                setActiveSession({
                  ...sess,
                  startedAt: Date.now(),
                  curEx: 0,
                  performed: sess.exercises.map(() => ({ performed: [] })),
                  timerEnd: 0, // timestamp de fin du timer (0 = pas de timer actif)
                  timerMode: "between-sets",
                });
              }}
            />
          )}
          {view === "history" && <SessionHistory sessions={sessions} setSessions={setSessions} />}
          {view === "analysis" && <SessionAnalysis profile={profile} sessions={sessions} currentWeight={currentWeight} />}
        </>
      )}
    </section>
  );
}

// ---------- Vue calendrier mensuel ----------
function CalendarView({ sessions, setSessions, profile, selectedDate, setSelectedDate, onStart }) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  // État édition : null = pas en mode édition, sinon objet séance en cours d'édition
  const [editingSession, setEditingSession] = useState(null);
  // Modale de confirmation suppression
  const [confirmDelete, setConfirmDelete] = useState(null);

  const days = getMonthDays(cursor.y, cursor.m);
  const monthName = new Date(cursor.y, cursor.m, 1).toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
  });
  const byDate = {};
  sessions.forEach((s) => {
    byDate[s.date] = s;
  });

  const plan = pickSessionForDay(selectedDate, sessions, profile);
  const existing = byDate[selectedDate];
  const isPast = selectedDate < todayISO();
  const isToday = selectedDate === todayISO();

  // Construire la séance proposée (pour démarrage live ou édition manuelle)
  const buildSession = (type) => {
    const base = SESSIONS_BASE[type];
    return {
      date: selectedDate,
      type,
      name: base.name,
      color: base.color,
      focus: base.focus,
      exercises: base.exercises.map((k) => {
        const lastPerf = getLastPerf(k, sessions);
        return adaptExercise(k, profile, lastPerf);
      }),
    };
  };

  const todaySession = buildSession(plan.type);

  // Sauvegarder une séance éditée (remplace ou ajoute selon le cas)
  const saveEdited = (edited) => {
    const others = sessions.filter((s) => s.date !== edited.date);
    setSessions([...others, edited].sort((a, b) => a.date.localeCompare(b.date)));
    setEditingSession(null);
    showToast("Séance enregistrée");
  };

  // Supprimer la séance du jour sélectionné
  const deleteSession = () => {
    setSessions(sessions.filter((s) => s.date !== selectedDate));
    setConfirmDelete(null);
    showToast("Séance supprimée");
  };

  // Démarrer l'édition manuelle d'une séance (existante ou nouvelle)
  const startEditing = (type) => {
    if (existing) {
      // On édite la séance existante (on récupère ses exercices avec leurs perfs)
      setEditingSession({
        date: existing.date,
        type: existing.type,
        exercises: existing.exercises.map((ex) => ({
          ...ex,
          // S'assurer que performed existe et reps/weight sont des chaînes éditables
          performed: (ex.performed || []).map((p) => ({
            reps: String(p.reps || ""),
            weight: String(p.weight || ""),
          })),
        })),
      });
    } else {
      // Nouvelle séance manuelle pour ce jour
      const base = buildSession(type);
      setEditingSession({
        date: selectedDate,
        type: base.type,
        exercises: base.exercises.map((ex) => ({
          ...ex,
          performed: Array.from({ length: ex.sets }).map(() => ({ reps: "", weight: "" })),
        })),
      });
    }
  };

  // Si on est en mode édition, on rend l'éditeur à la place du calendrier
  if (editingSession) {
    return (
      <SessionEditor
        session={editingSession}
        onSave={saveEdited}
        onCancel={() => setEditingSession(null)}
      />
    );
  }

  return (
    <>
      <div className="card calendar-card">
        <div className="cal-head">
          <button
            className="ghost-btn"
            aria-label="Mois précédent"
            onClick={() =>
              setCursor({
                y: cursor.m === 0 ? cursor.y - 1 : cursor.y,
                m: cursor.m === 0 ? 11 : cursor.m - 1,
              })
            }
          >
            ‹
          </button>
          <div className="cal-month">{monthName}</div>
          <button
            className="ghost-btn"
            aria-label="Mois suivant"
            onClick={() =>
              setCursor({
                y: cursor.m === 11 ? cursor.y + 1 : cursor.y,
                m: cursor.m === 11 ? 0 : cursor.m + 1,
              })
            }
          >
            ›
          </button>
        </div>
        <div className="cal-grid">
          {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
            <div key={i} className="cal-dow">
              {d}
            </div>
          ))}
          {days.map((iso, i) => {
            if (!iso) return <div key={i} />;
            const s = byDate[iso];
            const isSel = iso === selectedDate;
            const isTodayCell = iso === todayISO();
            return (
              <button
                key={i}
                className={
                  "cal-day" +
                  (isSel ? " sel" : "") +
                  (isTodayCell ? " today" : "") +
                  (s ? " done" : "")
                }
                onClick={() => setSelectedDate(iso)}
              >
                <span>{parseInt(iso.slice(8, 10))}</span>
                {s && <span className="cal-tag" style={{ background: SESSIONS_BASE[s.type]?.color }}>{s.type}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {plan.note && !existing && (
        <div className="card info-card">
          <div className="card-head">
            <Sparkles size={16} color="#7fa689" />
            <span>Contexte semaine</span>
          </div>
          <p className="advice">
            {plan.count} séance{plan.count > 1 ? "s" : ""} cette semaine. {plan.note}
          </p>
        </div>
      )}

      {existing ? (
        <>
          <div className="card">
            <div className="card-head">
              <Check size={16} color="#7fa689" />
              <span>Séance terminée — {fmtDateLong(existing.date)}</span>
            </div>
            <div className="big-sm">
              Séance {existing.type} — {SESSIONS_BASE[existing.type]?.focus}
            </div>
            <div className="sub">{existing.exercises.length} exercices enregistrés</div>
            <div className="prog-body">
              {existing.exercises.map((ex, i) => (
                <div key={i} className="ex-row">
                  <div className="ex-num">{i + 1}</div>
                  <div style={{ flex: 1 }}>
                    <div className="ex-name">{ex.name}</div>
                    <div className="sub">
                      {(ex.performed || [])
                        .map((s) => `${s.reps}${s.weight ? "×" + s.weight + "kg" : ""}`)
                        .join(" · ") || "Aucune série enregistrée"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="action-row">
            <button className="btn" onClick={() => startEditing()}>
              <Edit3 size={16} /> Modifier
            </button>
            <button className="btn danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} /> Supprimer
            </button>
          </div>
        </>
      ) : isPast ? (
        // Jour passé sans séance : on propose d'ajouter une séance manuellement
        <div className="card">
          <div className="card-head">
            <Plus size={16} color="#7fa689" />
            <span>Aucune séance ce jour-là</span>
          </div>
          <p className="sub" style={{ marginBottom: 14 }}>
            Tu as fait une séance ce jour ? Tu peux l'ajouter rétroactivement avec
            les valeurs réelles.
          </p>
          <div className="action-row">
            <button className="btn primary" onClick={() => startEditing("A")}>
              <Plus size={16} /> Ajouter Séance A
            </button>
            <button className="btn primary" onClick={() => startEditing("B")}>
              <Plus size={16} /> Ajouter Séance B
            </button>
          </div>
        </div>
      ) : (
        // Aujourd'hui ou futur : on propose le démarrage live + l'option manuelle
        <>
          <SessionPreview session={todaySession} onStart={() => onStart(todaySession)} />
          {isToday && (
            <button className="btn ghost-link" onClick={() => startEditing(todaySession.type)}>
              ou saisir manuellement
            </button>
          )}
        </>
      )}

      {confirmDelete && (
        <div className="modal-backdrop" onClick={() => setConfirmDelete(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">Supprimer cette séance ?</div>
            <div className="modal-text">
              La séance du {fmtDateLong(selectedDate)} sera définitivement supprimée.
              Cette action est irréversible.
            </div>
            <div className="modal-actions">
              <button className="btn" onClick={() => setConfirmDelete(null)}>
                Annuler
              </button>
              <button className="btn danger" onClick={deleteSession}>
                <Trash2 size={16} /> Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ---------- Éditeur de séance (manuel ou rétroactif) ----------
function SessionEditor({ session, onSave, onCancel }) {
  const [draft, setDraft] = useState(session);

  const updateSet = (exIdx, setIdx, field, value) => {
    const next = { ...draft };
    next.exercises = next.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      const performed = [...(ex.performed || [])];
      performed[setIdx] = { ...performed[setIdx], [field]: value };
      return { ...ex, performed };
    });
    setDraft(next);
  };

  const addSet = (exIdx) => {
    const next = { ...draft };
    next.exercises = next.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      return { ...ex, performed: [...(ex.performed || []), { reps: "", weight: "" }] };
    });
    setDraft(next);
  };

  const removeSet = (exIdx, setIdx) => {
    const next = { ...draft };
    next.exercises = next.exercises.map((ex, i) => {
      if (i !== exIdx) return ex;
      return { ...ex, performed: (ex.performed || []).filter((_, j) => j !== setIdx) };
    });
    setDraft(next);
  };

  const handleSave = () => {
    // Nettoyer : ne garder que les séries avec au moins des reps non vides
    const cleaned = {
      ...draft,
      exercises: draft.exercises.map((ex) => ({
        ...ex,
        performed: (ex.performed || [])
          .filter((p) => p.reps && String(p.reps).trim() !== "")
          .map((p) => ({
            reps: parseInt(p.reps) || 0,
            weight: p.weight ? parseFloat(p.weight) || 0 : "",
          })),
      })),
    };
    onSave(cleaned);
  };

  const baseColor = SESSIONS_BASE[draft.type]?.color || "#7fa689";

  return (
    <>
      <div className="card" style={{ borderColor: baseColor + "66" }}>
        <div className="card-head">
          <Edit3 size={16} color={baseColor} />
          <span>Édition de la séance {draft.type} — {fmtDateLong(draft.date)}</span>
        </div>
        <p className="sub">
          Saisis les vraies reps (et le poids si machine). Tu peux ajouter ou retirer
          des séries pour chaque exercice.
        </p>
      </div>

      {draft.exercises.map((ex, exIdx) => (
        <div key={exIdx} className="card editor-card">
          <div className="editor-ex-head">
            <div className="ex-icon ex-icon-sm">
              {EX_ICONS[ex.key] ? (
                <img src={EX_ICONS[ex.key]} alt={ex.name} />
              ) : (
                <span className="ex-icon-fallback">🏋️</span>
              )}
            </div>
            <div style={{ flex: 1 }}>
              <div className="ex-name">{ex.name}</div>
              <div className="sub">Cible : {ex.sets} × {ex.reps}</div>
            </div>
          </div>
          <div className="editor-sets">
            {(ex.performed || []).map((p, setIdx) => (
              <div key={setIdx} className="editor-set-row">
                <div className="editor-set-n">#{setIdx + 1}</div>
                <input
                  className="inp"
                  type="number"
                  inputMode="numeric"
                  placeholder="Reps"
                  value={p.reps || ""}
                  onChange={(e) => updateSet(exIdx, setIdx, "reps", e.target.value)}
                />
                <input
                  className="inp"
                  type="number"
                  inputMode="decimal"
                  placeholder="kg"
                  value={p.weight || ""}
                  onChange={(e) => updateSet(exIdx, setIdx, "weight", e.target.value)}
                />
                <button
                  className="ghost-btn"
                  aria-label="Retirer cette série"
                  onClick={() => removeSet(exIdx, setIdx)}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
            <button className="btn small-btn" onClick={() => addSet(exIdx)}>
              <Plus size={14} /> Ajouter une série
            </button>
          </div>
        </div>
      ))}

      <div className="action-row sticky-actions">
        <button className="btn" onClick={onCancel}>
          Annuler
        </button>
        <button className="btn primary" onClick={handleSave}>
          <Check size={16} /> Enregistrer
        </button>
      </div>
    </>
  );
}

// ---------- Aperçu d'une séance avant de commencer ----------
function SessionPreview({ session, onStart }) {
  return (
    <div className="card session-preview" style={{ borderColor: session.color + "66" }}>
      <div className="sp-head">
        <div>
          <div className="eyebrow" style={{ color: session.color }}>
            {session.date === todayISO() ? "Aujourd'hui" : fmtDateLong(session.date)}
          </div>
          <div className="sp-name">{session.name}</div>
          <div className="sp-subtitle">{session.subtitle}</div>
          <div className="sub">{session.focus}</div>
        </div>
        <div className="sp-stat">
          <div className="sp-num">{session.exercises.length}</div>
          <div className="sp-lbl">exos</div>
        </div>
      </div>

      <div className="ex-list">
        {session.exercises.map((ex, i) => (
          <div key={i} className="ex-card">
            <div className="ex-card-top">
              <div className="ex-icon">
                {EX_ICONS[ex.key] ? (
                  <img src={EX_ICONS[ex.key]} alt={ex.name} />
                ) : (
                  <span className="ex-icon-fallback">🏋️</span>
                )}
              </div>
              <div className="ex-info">
                <div className="ex-num-inline">#{i + 1}</div>
                <div className="ex-name">
                  {ex.name}
                  {ex.isMachine && <span className="type-tag">machine</span>}
                </div>
                <div className="ex-muscles">{ex.muscles}</div>
                <div className="ex-stats">
                  <span><strong>{ex.sets}</strong> séries</span>
                  <span>·</span>
                  <span><strong>{ex.reps}</strong> reps</span>
                  <span>·</span>
                  <span>repos <strong>{ex.rest}s</strong></span>
                </div>
                {ex.isMachine && ex.suggestedWeight && (
                  <div className="ex-target-weight">
                    <Target size={11} /> Cible : <strong>{ex.suggestedWeight} kg</strong>
                  </div>
                )}
              </div>
            </div>
            {ex.lastReps && ex.lastReps.length > 0 && (
              <div className="ex-last-perf">
                <span className="ex-last-label">Dernière fois</span>
                <span className="ex-last-val">
                  {ex.lastReps
                    .map((p) => `${p.reps}${p.weight ? "×" + p.weight + "kg" : ""}`)
                    .join(" · ")}
                </span>
              </div>
            )}
            {ex.progressionMsg && (
              <div className={"prog-badge " + (ex.progressionType === "weight" ? "prog-weight" : "")}>
                <TrendingUp size={14} /> {ex.progressionMsg}
              </div>
            )}
            <div className="ex-why">
              <div className="ex-why-block">
                <div className="ex-why-label">À quoi ça sert</div>
                <div className="ex-why-text">{ex.why}</div>
              </div>
              <div className="ex-why-block">
                <div className="ex-why-label">Pourquoi à cette position</div>
                <div className="ex-why-text">{ex.whyHere}</div>
              </div>
              <div className="ex-why-block">
                <div className="ex-why-label">Technique</div>
                <div className="ex-why-text">{ex.tip}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <button className="btn primary big-btn" onClick={onStart}>
        <Play size={18} /> Démarrer la séance
      </button>
    </div>
  );
}

// ---------- Séance en direct avec timer (état persisté dans activeSession) ----------
function LiveSession({ activeSession, updateActiveSession, onFinish, onCancel }) {
  const session = activeSession;
  const curEx = session.curEx || 0;
  const performed = session.performed || session.exercises.map(() => ({ performed: [] }));
  const timerEnd = session.timerEnd || 0; // timestamp ms absolu ; 0 = pas de timer
  const timerMode = session.timerMode || "between-sets";

  const [reps, setReps] = useState("");
  const [weight, setWeight] = useState("");
  // "now" tick pour re-render le timer chaque seconde (basé sur timerEnd absolu)
  const [now, setNow] = useState(() => Date.now());
  // Modale de confirmation d'abandon
  const [showCancelModal, setShowCancelModal] = useState(false);

  // Anti double-clic
  const lastAddSetRef = useRef(0);

  // Tick toutes les secondes tant qu'un timer est actif
  useEffect(() => {
    if (!timerEnd || timerEnd <= Date.now()) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [timerEnd]);

  // Au retour au premier plan (onglet redevenu visible), on force un re-render
  // pour que le timer affiche la vraie valeur (au cas où l'onglet aurait été figé)
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible") setNow(Date.now());
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Wake Lock : garde l'écran allumé pendant la séance (Chrome Android + Safari iOS 16.4+)
  useEffect(() => {
    let wakeLock = null;
    let released = false;
    const request = async () => {
      try {
        if ("wakeLock" in navigator) {
          wakeLock = await navigator.wakeLock.request("screen");
        }
      } catch (e) {
        // Pas bloquant : l'utilisateur devra juste toucher l'écran de temps en temps
        console.warn("[Strenua] Wake Lock indisponible.", e);
      }
    };
    request();
    // Re-demander le wake lock si l'onglet redevient visible (iOS le révoque en arrière-plan)
    const onVis = () => {
      if (document.visibilityState === "visible" && !released) request();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      released = true;
      document.removeEventListener("visibilitychange", onVis);
      if (wakeLock) wakeLock.release().catch(() => {});
    };
  }, []);

  const ex = session.exercises[curEx];
  const doneSets = performed[curEx].performed.length;
  const totalSets = ex.sets;
  const isLastExercise = curEx >= session.exercises.length - 1;
  // Transition entre exercices : 2min30-3min pour laisser le SNC redescendre
  // et le cœur se calmer. On prend 2min45 par défaut (milieu de fourchette),
  // et on garantit toujours au moins autant que le repos inter-séries.
  const interExRest = Math.max(165, ex.rest);

  // Pré-remplir le champ poids quand on arrive sur un exercice machine
  // - Si on a déjà fait des séries pour cet exo, on reprend le poids de la dernière série
  // - Sinon, on prend suggestedWeight (proposé par adaptExercise) ou lastWeight
  useEffect(() => {
    if (!ex.isMachine) {
      setWeight("");
      return;
    }
    const setsDone = performed[curEx].performed;
    if (setsDone.length > 0) {
      // Reprend le dernier poids saisi pour cet exo dans cette séance
      setWeight(String(setsDone[setsDone.length - 1].weight || ""));
    } else if (ex.suggestedWeight) {
      setWeight(String(ex.suggestedWeight));
    } else if (ex.lastWeight) {
      setWeight(String(ex.lastWeight));
    } else {
      setWeight("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curEx, ex.key]);

  // Temps restant calculé en direct (basé sur le timestamp absolu)
  const timerRemaining = Math.max(0, Math.ceil((timerEnd - now) / 1000));
  const timerActive = timerEnd > 0 && timerRemaining > 0;

  const addSet = () => {
    if (!reps) return;
    const t = Date.now();
    if (t - lastAddSetRef.current < 400) return;
    lastAddSetRef.current = t;

    const nextPerformed = performed.map((p, i) =>
      i === curEx
        ? { performed: [...p.performed, { reps, weight }] }
        : p
    );
    const newDoneSets = nextPerformed[curEx].performed.length;
    const isLastSet = newDoneSets >= ex.sets;

    let newTimerEnd = 0;
    let newTimerMode = "between-sets";
    if (isLastSet && !isLastExercise) {
      newTimerEnd = Date.now() + interExRest * 1000;
      newTimerMode = "between-exercises";
    } else if (!isLastSet) {
      newTimerEnd = Date.now() + ex.rest * 1000;
      newTimerMode = "between-sets";
    }

    updateActiveSession({
      ...session,
      performed: nextPerformed,
      timerEnd: newTimerEnd,
      timerMode: newTimerMode,
    });
    setReps("");
    // On garde le poids saisi pour les séries suivantes du même exo (gain de temps machine)
    // Il sera réinitialisé via le useEffect quand on changera d'exercice
  };

  const skipTimer = () => {
    updateActiveSession({ ...session, timerEnd: 0 });
  };

  const nextExercise = () => {
    if (curEx < session.exercises.length - 1) {
      updateActiveSession({
        ...session,
        curEx: curEx + 1,
        timerEnd: 0,
        timerMode: "between-sets",
      });
    } else {
      onFinish(performed);
    }
  };

  const fmtTimer = (s) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  const progress = ((curEx + doneSets / totalSets) / session.exercises.length) * 100;

  return (
    <div className="live">
      <div className="live-head">
        <button
          className="ghost-btn"
          onClick={() => setShowCancelModal(true)}
          aria-label="Annuler la séance"
        >
          <X size={18} />
        </button>
        <div>
          <div className="eyebrow">En cours</div>
          <div className="live-name">{session.name}</div>
        </div>
        <div className="live-count">
          {curEx + 1}/{session.exercises.length}
        </div>
      </div>
      <div className="progress">
        <div className="progress-bar" style={{ width: progress + "%" }} />
      </div>

      <div className="card live-card" style={{ borderColor: session.color + "66" }}>
        <div className="live-ex-icon">
          {EX_ICONS[ex.key] ? (
            <img src={EX_ICONS[ex.key]} alt={ex.name} />
          ) : (
            <span className="ex-icon-fallback live">🏋️</span>
          )}
        </div>
        <div className="live-ex-name">
          {ex.name}
          {ex.isMachine && <span className="type-tag">machine</span>}
        </div>
        <div className="live-ex-muscles">{ex.muscles}</div>
        <div className="live-ex-target">
          {ex.sets} × {ex.reps}
          {ex.isMachine && ex.suggestedWeight && (
            <span className="live-ex-target-weight"> @ {ex.suggestedWeight} kg</span>
          )}
        </div>
        {ex.lastReps && ex.lastReps.length > 0 && (
          <div className="live-last-perf">
            <span className="live-last-label">Dernière fois :</span>{" "}
            {ex.lastReps
              .map((p) => `${p.reps}${p.weight ? "×" + p.weight + "kg" : ""}`)
              .join(" · ")}
          </div>
        )}
        {ex.progressionMsg && (
          <div className={"prog-badge live-prog " + (ex.progressionType === "weight" ? "prog-weight" : "")}>
            <TrendingUp size={14} />{" "}
            {ex.progressionType === "weight"
              ? `Nouvelle cible : ${ex.repsMin}-${ex.repsMax} reps à ${ex.suggestedWeight} kg`
              : `Nouvelle cible : ${ex.reps} reps`}
          </div>
        )}
        <div className="live-ex-tip">{ex.tip}</div>

        <div className="sets-grid">
          {Array.from({ length: ex.sets }).map((_, i) => {
            const done = performed[curEx].performed[i];
            const hitMax = done && parseInt(done.reps) >= ex.repsMax;
            return (
              <div key={i} className={"set-chip" + (done ? " done" : "") + (hitMax ? " maxed" : "")}>
                <div className="set-n">Série {i + 1}</div>
                {done ? (
                  <div className="set-val">
                    {done.reps}
                    {done.weight && <span> × {done.weight}kg</span>}
                  </div>
                ) : (
                  <div className="set-val empty">—</div>
                )}
              </div>
            );
          })}
        </div>

        {doneSets < totalSets && (
          <div className="set-input">
            <div className="row">
              <input
                className="inp"
                type="number"
                inputMode="numeric"
                placeholder="Reps"
                value={reps}
                onChange={(e) => setReps(e.target.value)}
              />
              {ex.isMachine && (
                <input
                  className="inp"
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  placeholder="kg"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                />
              )}
            </div>
            <button className="btn primary" onClick={addSet}>
              <Check size={16} /> Valider série {doneSets + 1}
            </button>
          </div>
        )}

        {timerActive && (
          <div className={"timer " + (timerMode === "between-exercises" ? "long" : "")}>
            <div className="timer-label">
              {timerMode === "between-exercises" ? "Repos inter-exercices" : "Repos inter-séries"}
            </div>
            <div className="timer-val">{fmtTimer(timerRemaining)}</div>
            <button className="btn" onClick={skipTimer}>
              Passer
            </button>
          </div>
        )}

        {doneSets >= totalSets && (
          <button className="btn primary big-btn" onClick={nextExercise}>
            {!isLastExercise ? (
              <>Exercice suivant →</>
            ) : (
              <>
                <Check size={18} /> Terminer la séance
              </>
            )}
          </button>
        )}
      </div>

      {showCancelModal && (
        <div className="modal-backdrop" onClick={() => setShowCancelModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">Abandonner la séance ?</div>
            <div className="modal-text">
              Les séries saisies seront perdues. Tu peux aussi simplement fermer l'app
              pour reprendre plus tard.
            </div>
            <div className="modal-actions">
              <button className="btn" onClick={() => setShowCancelModal(false)}>
                Continuer la séance
              </button>
              <button
                className="btn danger"
                onClick={() => {
                  setShowCancelModal(false);
                  onCancel();
                }}
              >
                Abandonner
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Historique ----------
function SessionHistory({ sessions, setSessions }) {
  const [confirmDeleteDate, setConfirmDeleteDate] = useState(null);

  if (sessions.length === 0)
    return (
      <div className="card">
        <p className="sub">Aucune séance enregistrée. Va dans "Calendrier" et lance-toi !</p>
      </div>
    );

  const doDelete = () => {
    setSessions(sessions.filter((s) => s.date !== confirmDeleteDate));
    setConfirmDeleteDate(null);
    showToast("Séance supprimée");
  };

  return (
    <div>
      {[...sessions].reverse().map((s, i) => (
        <div key={i} className="card">
          <div className="card-head">
            <span
              className="prog-dot"
              style={{ background: SESSIONS_BASE[s.type]?.color || "#888" }}
            />
            <span>Séance {s.type}</span>
            <span className="sub" style={{ marginLeft: "auto" }}>
              {fmtDate(s.date)}
            </span>
            <button
              className="ghost-btn"
              aria-label="Supprimer cette séance"
              onClick={() => setConfirmDeleteDate(s.date)}
            >
              <Trash2 size={14} />
            </button>
          </div>
          {s.exercises.map((ex, j) => (
            <div key={j} className="ex-row">
              <div className="ex-num">{j + 1}</div>
              <div style={{ flex: 1 }}>
                <div className="ex-name">{ex.name}</div>
                <div className="sub">
                  {(ex.performed || [])
                    .map((set) => `${set.reps}${set.weight ? "×" + set.weight + "kg" : ""}`)
                    .join(" · ") || `${ex.sets}×${ex.reps}`}
                </div>
              </div>
            </div>
          ))}
        </div>
      ))}

      {confirmDeleteDate && (
        <div className="modal-backdrop" onClick={() => setConfirmDeleteDate(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">Supprimer cette séance ?</div>
            <div className="modal-text">
              La séance du {fmtDateLong(confirmDeleteDate)} sera définitivement supprimée.
              Cette action est irréversible.
            </div>
            <div className="modal-actions">
              <button className="btn" onClick={() => setConfirmDeleteDate(null)}>
                Annuler
              </button>
              <button className="btn danger" onClick={doDelete}>
                <Trash2 size={16} /> Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Analyse + profil ----------
function SessionAnalysis({ profile, sessions, currentWeight }) {
  const weightForBmi = currentWeight || profile.startWeight;
  const bmi = computeBMI(weightForBmi, profile.height);
  const totalSessions = sessions.length;
  const thisWeek = sessions.filter(
    (s) => getWeekKey(s.date) === getWeekKey(todayISO())
  ).length;

  return (
    <>
      <div className="card">
        <div className="card-head">
          <Activity size={18} color="#c9a96e" />
          <span>Ton profil</span>
        </div>
        <div className="profile-grid">
          <div className="pg-item">
            <div className="pg-lbl">Taille</div>
            <div className="pg-val">{profile.height} cm</div>
          </div>
          <div className="pg-item">
            <div className="pg-lbl">Poids actuel</div>
            <div className="pg-val">{weightForBmi} kg</div>
          </div>
          <div className="pg-item">
            <div className="pg-lbl">IMC</div>
            <div className="pg-val">{bmi.toFixed(1)}</div>
          </div>
          <div className="pg-item">
            <div className="pg-lbl">Morpho</div>
            <div className="pg-val">Ecto</div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <TrendingUp size={18} color="#7fa689" />
          <span>Cette semaine</span>
        </div>
        <div className="big">{thisWeek} / 3</div>
        <div className="sub">
          {thisWeek === 0 && "Aucune séance — objectif 3 séances cette semaine."}
          {thisWeek === 1 && "1 séance faite — il t'en reste 2 pour la semaine parfaite."}
          {thisWeek === 2 && "2 séances — tu peux t'arrêter là ou ajouter une 3e."}
          {thisWeek >= 3 && "Semaine complète. Récupération prioritaire maintenant."}
        </div>
      </div>

      <div className="card info-card">
        <div className="card-head">
          <Sparkles size={16} color="#7fa689" />
          <span>Pourquoi ce programme pour toi</span>
        </div>
        <div className="info-box">
          <strong>Profil ectomorphe (IMC {bmi.toFixed(1)})</strong>
          <p>
            Grand et mince = métabolisme rapide, récupération plus lente sur les séries lourdes.
            Temps de repos calibrés par exercice : <strong>2 min sur les mouvements lourds</strong> (tractions,
            dips, presse) pour régénérer l'ATP, et <strong>1 min 30 sur l'isolation</strong> pour garder le
            stress métabolique. Entre deux exercices, <strong>2 min 45 de transition</strong> pour laisser
            le système nerveux redescendre.
          </p>
        </div>
        <div className="info-box">
          <strong>Volume modéré, intensité prioritaire</strong>
          <p>
            3 séries par exercice, pas 5. Pour un ecto, le volume excessif brûle plus de calories qu'il
            n'en construit. On privilégie la surcharge progressive : +1 rep par semaine, puis +charge.
          </p>
        </div>
        <div className="info-box warn">
          <strong>2 séances/semaine minimum</strong>
          <p>
            Si tu ne peux faire que 2 séances, la logique alterne A et B normalement. Tu ne perds
            rien tant que chaque groupe musculaire est touché au moins 1× tous les 5-6 jours.
          </p>
        </div>
        <div className="info-box">
          <strong>3 séances/semaine optimal</strong>
          <p>
            Lun : A · Mer/Jeu : B · Sam : A (ou B si tu veux équilibrer). Les jambes reviennent 2× par
            semaine en alternance leg extension / presse+leg curl — parfait pour rattraper ton retard
            sans te cramer.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <span>Stats globales</span>
        </div>
        <div className="profile-grid">
          <div className="pg-item">
            <div className="pg-lbl">Séances total</div>
            <div className="pg-val">{totalSessions}</div>
          </div>
          <div className="pg-item">
            <div className="pg-lbl">Séance A</div>
            <div className="pg-val">{sessions.filter((s) => s.type === "A").length}</div>
          </div>
          <div className="pg-item">
            <div className="pg-lbl">Séance B</div>
            <div className="pg-val">{sessions.filter((s) => s.type === "B").length}</div>
          </div>
        </div>
      </div>
    </>
  );
}

// =========================================================================
// ONBOARDING (premier lancement)
// =========================================================================
function Onboarding({ profile, onComplete }) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState({
    name: "",
    sex: "male",
    age: "",
    height: "",
    startWeight: "",
    goal: "prise_de_masse",
    goalWeight: "",
    activity: 1.55,
    level: { pushups: "", pullups: "", dips: "" },
  });

  const update = (patch) => setDraft({ ...draft, ...patch });
  const updateLevel = (patch) =>
    setDraft({ ...draft, level: { ...draft.level, ...patch } });

  const steps = [
    {
      title: "Bienvenue sur Strenua",
      sub: "L'app de suivi de prise de masse pensée pour le calisthenics. On va configurer ton profil en moins d'une minute.",
      valid: () => true,
      content: (
        <div className="onb-hero">
          <div className="onb-logo">◭</div>
          <div className="onb-feature-list">
            <div>📊 Suivi du poids et des macros</div>
            <div>🏋️ Programmes adaptés à ton niveau</div>
            <div>📈 Progression automatique</div>
          </div>
        </div>
      ),
    },
    {
      title: "Comment t'appelles-tu ?",
      sub: "Juste pour personnaliser l'app.",
      valid: () => draft.name.trim().length > 0,
      content: (
        <input
          className="inp big-inp"
          placeholder="Ton prénom"
          value={draft.name}
          onChange={(e) => update({ name: e.target.value })}
          autoFocus
        />
      ),
    },
    {
      title: "Quelques infos sur toi",
      sub: "Indispensables pour calculer tes besoins caloriques.",
      valid: () =>
        draft.age && draft.age > 0 && draft.height && draft.height > 0,
      content: (
        <div className="stack">
          <div className="onb-row">
            <button
              className={"chip " + (draft.sex === "male" ? "on" : "")}
              onClick={() => update({ sex: "male" })}
            >
              Homme
            </button>
            <button
              className={"chip " + (draft.sex === "female" ? "on" : "")}
              onClick={() => update({ sex: "female" })}
            >
              Femme
            </button>
          </div>
          <label className="onb-label">Âge</label>
          <input
            className="inp"
            type="number"
            inputMode="numeric"
            placeholder="Ex: 20"
            value={draft.age}
            onChange={(e) => update({ age: e.target.value })}
          />
          <label className="onb-label">Taille (cm)</label>
          <input
            className="inp"
            type="number"
            inputMode="numeric"
            placeholder="Ex: 192"
            value={draft.height}
            onChange={(e) => update({ height: e.target.value })}
          />
        </div>
      ),
    },
    {
      title: "Ton poids actuel",
      sub: "Pèse-toi à jeun le matin pour une mesure fiable.",
      valid: () => draft.startWeight && draft.startWeight > 0,
      content: (
        <div className="stack">
          <input
            className="inp big-inp"
            type="number"
            step="0.1"
            inputMode="decimal"
            placeholder="kg"
            value={draft.startWeight}
            onChange={(e) => update({ startWeight: e.target.value })}
            autoFocus
          />
        </div>
      ),
    },
    {
      title: "Ton objectif",
      sub: "Tu peux le changer plus tard.",
      valid: () => draft.goalWeight && draft.goalWeight > 0,
      content: (
        <div className="stack">
          <div className="onb-goals">
            <button
              className={"goal-card-btn " + (draft.goal === "prise_de_masse" ? "on" : "")}
              onClick={() => update({ goal: "prise_de_masse" })}
            >
              <div className="gcb-emoji">💪</div>
              <div className="gcb-name">Prise de masse</div>
              <div className="gcb-desc">+400 kcal/jour</div>
            </button>
            <button
              className={"goal-card-btn " + (draft.goal === "maintien" ? "on" : "")}
              onClick={() => update({ goal: "maintien" })}
            >
              <div className="gcb-emoji">⚖️</div>
              <div className="gcb-name">Maintien</div>
              <div className="gcb-desc">Stabiliser</div>
            </button>
            <button
              className={"goal-card-btn " + (draft.goal === "perte" ? "on" : "")}
              onClick={() => update({ goal: "perte" })}
            >
              <div className="gcb-emoji">🔥</div>
              <div className="gcb-name">Perte</div>
              <div className="gcb-desc">-400 kcal/jour</div>
            </button>
          </div>
          <label className="onb-label">Poids cible (kg)</label>
          <input
            className="inp"
            type="number"
            step="0.1"
            inputMode="decimal"
            placeholder="Ex: 78"
            value={draft.goalWeight}
            onChange={(e) => update({ goalWeight: e.target.value })}
          />
        </div>
      ),
    },
    {
      title: "Niveau d'activité",
      sub: "Hors entraînements Strenua : ton quotidien (travail, marche, etc.).",
      valid: () => true,
      content: (
        <div className="stack">
          {ACTIVITY_LEVELS.map((a) => (
            <button
              key={a.value}
              className={"act-btn " + (draft.activity === a.value ? "on" : "")}
              onClick={() => update({ activity: a.value })}
            >
              <div className="act-name">{a.label}</div>
              <div className="act-desc">{a.desc}</div>
            </button>
          ))}
        </div>
      ),
    },
    {
      title: "Tes maxes calisthenics",
      sub: "Si tu débutes, mets 0. Sert à calibrer les programmes.",
      valid: () => true,
      content: (
        <div className="stack">
          <label className="onb-label">Pompes max</label>
          <input
            className="inp"
            type="number"
            inputMode="numeric"
            placeholder="0"
            value={draft.level.pushups}
            onChange={(e) => updateLevel({ pushups: e.target.value })}
          />
          <label className="onb-label">Tractions max</label>
          <input
            className="inp"
            type="number"
            inputMode="numeric"
            placeholder="0"
            value={draft.level.pullups}
            onChange={(e) => updateLevel({ pullups: e.target.value })}
          />
          <label className="onb-label">Dips max</label>
          <input
            className="inp"
            type="number"
            inputMode="numeric"
            placeholder="0"
            value={draft.level.dips}
            onChange={(e) => updateLevel({ dips: e.target.value })}
          />
        </div>
      ),
    },
  ];

  const cur = steps[step];
  const isLast = step === steps.length - 1;

  const finish = () => {
    onComplete({
      name: draft.name.trim(),
      sex: draft.sex,
      age: parseInt(draft.age) || 20,
      height: parseFloat(draft.height) || 175,
      startWeight: parseFloat(draft.startWeight) || 70,
      goal: draft.goal,
      goalWeight: parseFloat(draft.goalWeight) || 75,
      activity: draft.activity,
      level: {
        pushups: parseInt(draft.level.pushups) || 0,
        pullups: parseInt(draft.level.pullups) || 0,
        dips: parseInt(draft.level.dips) || 0,
      },
    });
  };

  return (
    <div className="onb">
      <div className="onb-progress">
        {steps.map((_, i) => (
          <div key={i} className={"onb-dot " + (i <= step ? "on" : "")} />
        ))}
      </div>
      <div className="onb-card">
        <h1 className="onb-title">{cur.title}</h1>
        <p className="onb-sub">{cur.sub}</p>
        <div className="onb-content">{cur.content}</div>
      </div>
      <div className="onb-actions">
        {step > 0 && (
          <button className="btn" onClick={() => setStep(step - 1)}>
            <ArrowLeft size={16} /> Retour
          </button>
        )}
        <button
          className="btn primary"
          disabled={!cur.valid()}
          onClick={() => {
            if (isLast) finish();
            else setStep(step + 1);
          }}
        >
          {isLast ? "Démarrer" : "Suivant"} <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}

// =========================================================================
// PROFIL (modifiable depuis l'app)
// =========================================================================
function ProfileSection({
  profile,
  setProfile,
  targets,
  weights,
  setWeights,
  meals,
  setMeals,
  sessions,
  setSessions,
  favorites,
  setFavorites,
  customFoods,
  setCustomFoods,
}) {
  const [draft, setDraft] = useState(profile);
  const [saved, setSaved] = useState(false);
  const importInputRef = useRef(null);

  // Si le profil parent change (improbable ici, mais sécurité), on resync
  useEffect(() => setDraft(profile), [profile]);

  const update = (patch) => {
    setDraft({ ...draft, ...patch });
    setSaved(false);
  };
  const updateLevel = (patch) => {
    setDraft({ ...draft, level: { ...draft.level, ...patch } });
    setSaved(false);
  };

  const save = () => {
    setProfile({
      ...draft,
      age: parseInt(draft.age) || 20,
      height: parseFloat(draft.height) || 175,
      startWeight: parseFloat(draft.startWeight) || 70,
      goalWeight: parseFloat(draft.goalWeight) || 75,
      level: {
        pushups: parseInt(draft.level.pushups) || 0,
        pullups: parseInt(draft.level.pullups) || 0,
        dips: parseInt(draft.level.dips) || 0,
      },
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    showToast("Profil enregistré");
  };

  // ---- Export JSON (backup complet réimportable) ----
  const exportJSON = () => {
    const payload = {
      app: "Strenua",
      version: 1,
      exportedAt: new Date().toISOString(),
      profile,
      weights,
      meals,
      sessions,
      favorites,
      customFoods,
    };
    const json = JSON.stringify(payload, null, 2);
    const stamp = todayISO();
    const ok = downloadFile(`strenua-backup-${stamp}.json`, json, "application/json");
    showToast(ok ? "Backup JSON téléchargé" : "Échec du téléchargement", ok ? "success" : "error");
  };

  // ---- Export CSV (3 fichiers : poids, repas, séances) ----
  const exportCSV = () => {
    const stamp = todayISO();

    // Poids
    const wRows = [...weights]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((w) => ({ date: w.date, kg: w.kg, note: w.note || "" }));
    const wCSV = toCSV(wRows, ["date", "kg", "note"]);

    // Repas : on aplatit l'objet {date: [...]} en lignes
    const mRows = [];
    Object.keys(meals)
      .sort()
      .forEach((date) => {
        (meals[date] || []).forEach((m) => {
          mRows.push({
            date,
            name: m.name,
            qty: m.qty,
            unit: m.unit || "g",
            kcal: m.kcal,
            proteines: m.p,
            glucides: m.c,
            lipides: m.f,
          });
        });
      });
    const mCSV = toCSV(mRows, [
      "date", "name", "qty", "unit", "kcal", "proteines", "glucides", "lipides",
    ]);

    // Séances : une ligne par set (format long, facile à pivoter dans un tableur)
    const sRows = [];
    [...sessions]
      .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
      .forEach((s) => {
        (s.exercises || []).forEach((ex) => {
          (ex.sets || []).forEach((set, idx) => {
            sRows.push({
              date: s.date || "",
              session: s.name || s.type || "",
              exercise: ex.name || ex.key || "",
              set: idx + 1,
              reps: set.reps ?? "",
              weight: set.weight ?? "",
              done: set.done ? 1 : 0,
            });
          });
        });
      });
    const sCSV = toCSV(sRows, [
      "date", "session", "exercise", "set", "reps", "weight", "done",
    ]);

    const a = downloadFile(`strenua-poids-${stamp}.csv`, wCSV, "text/csv");
    // Petits délais pour que le navigateur accepte les 3 téléchargements
    setTimeout(() => downloadFile(`strenua-repas-${stamp}.csv`, mCSV, "text/csv"), 150);
    setTimeout(() => downloadFile(`strenua-seances-${stamp}.csv`, sCSV, "text/csv"), 300);
    showToast(a ? "3 fichiers CSV téléchargés" : "Échec du téléchargement", a ? "success" : "error");
  };

  // ---- Import JSON (restaure un backup) ----
  const onImportFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // reset pour permettre de réimporter le même fichier
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (!data || (data.app !== "Strenua" && data.app !== "MassUp")) {
          showToast("Fichier non reconnu", "error");
          return;
        }
        const ok = window.confirm(
          "Importer ce backup va ÉCRASER toutes tes données actuelles (profil, poids, repas, séances, favoris). Continuer ?"
        );
        if (!ok) return;
        if (data.profile) setProfile({ ...data.profile, onboarded: true });
        if (Array.isArray(data.weights)) setWeights(data.weights);
        if (data.meals && typeof data.meals === "object") setMeals(data.meals);
        if (Array.isArray(data.sessions)) setSessions(data.sessions);
        if (Array.isArray(data.favorites)) setFavorites(data.favorites);
        if (Array.isArray(data.customFoods)) setCustomFoods(data.customFoods);
        showToast("Backup restauré");
      } catch (err) {
        console.warn("[Strenua] Import JSON échoué", err);
        showToast("Fichier JSON invalide", "error");
      }
    };
    reader.onerror = () => showToast("Lecture du fichier impossible", "error");
    reader.readAsText(file);
  };

  return (
    <section className="page">
      <h1 className="page-title">
        <span className="eyebrow">Paramètres</span>
        Mon profil
      </h1>

      <div className="card">
        <div className="card-head">
          <User size={18} color="#7fa689" />
          <span>Identité</span>
        </div>
        <div className="stack">
          <label className="onb-label">Prénom</label>
          <input
            className="inp"
            value={draft.name || ""}
            onChange={(e) => update({ name: e.target.value })}
          />
          <label className="onb-label">Sexe</label>
          <div className="onb-row">
            <button
              className={"chip " + (draft.sex === "male" ? "on" : "")}
              onClick={() => update({ sex: "male" })}
            >
              Homme
            </button>
            <button
              className={"chip " + (draft.sex === "female" ? "on" : "")}
              onClick={() => update({ sex: "female" })}
            >
              Femme
            </button>
          </div>
          <label className="onb-label">Âge</label>
          <input
            className="inp"
            type="number"
            inputMode="numeric"
            value={draft.age || ""}
            onChange={(e) => update({ age: e.target.value })}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <Target size={18} color="#7fa689" />
          <span>Mesures</span>
        </div>
        <div className="stack">
          <label className="onb-label">Taille (cm)</label>
          <input
            className="inp"
            type="number"
            inputMode="numeric"
            value={draft.height || ""}
            onChange={(e) => update({ height: e.target.value })}
          />
          <label className="onb-label">Poids de départ (kg)</label>
          <input
            className="inp"
            type="number"
            step="0.1"
            inputMode="decimal"
            value={draft.startWeight || ""}
            onChange={(e) => update({ startWeight: e.target.value })}
          />
          <label className="onb-label">Poids cible (kg)</label>
          <input
            className="inp"
            type="number"
            step="0.1"
            inputMode="decimal"
            value={draft.goalWeight || ""}
            onChange={(e) => update({ goalWeight: e.target.value })}
          />
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <Flame size={18} color="#c9a96e" />
          <span>Objectif</span>
        </div>
        <div className="onb-goals">
          <button
            className={"goal-card-btn " + (draft.goal === "prise_de_masse" ? "on" : "")}
            onClick={() => update({ goal: "prise_de_masse" })}
          >
            <div className="gcb-emoji">💪</div>
            <div className="gcb-name">Prise de masse</div>
          </button>
          <button
            className={"goal-card-btn " + (draft.goal === "maintien" ? "on" : "")}
            onClick={() => update({ goal: "maintien" })}
          >
            <div className="gcb-emoji">⚖️</div>
            <div className="gcb-name">Maintien</div>
          </button>
          <button
            className={"goal-card-btn " + (draft.goal === "perte" ? "on" : "")}
            onClick={() => update({ goal: "perte" })}
          >
            <div className="gcb-emoji">🔥</div>
            <div className="gcb-name">Perte</div>
          </button>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <Activity size={18} color="#7fa689" />
          <span>Niveau d'activité quotidien</span>
        </div>
        <div className="stack">
          {ACTIVITY_LEVELS.map((a) => (
            <button
              key={a.value}
              className={"act-btn " + (draft.activity === a.value ? "on" : "")}
              onClick={() => update({ activity: a.value })}
            >
              <div className="act-name">{a.label}</div>
              <div className="act-desc">{a.desc}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <Dumbbell size={18} color="#7fa689" />
          <span>Maxes calisthenics</span>
        </div>
        <div className="stack">
          <label className="onb-label">Pompes max</label>
          <input
            className="inp"
            type="number"
            inputMode="numeric"
            value={draft.level?.pushups || ""}
            onChange={(e) => updateLevel({ pushups: e.target.value })}
          />
          <label className="onb-label">Tractions max</label>
          <input
            className="inp"
            type="number"
            inputMode="numeric"
            value={draft.level?.pullups || ""}
            onChange={(e) => updateLevel({ pullups: e.target.value })}
          />
          <label className="onb-label">Dips max</label>
          <input
            className="inp"
            type="number"
            inputMode="numeric"
            value={draft.level?.dips || ""}
            onChange={(e) => updateLevel({ dips: e.target.value })}
          />
        </div>
      </div>

      <div className="card info-card">
        <div className="card-head">
          <Sparkles size={16} color="#7fa689" />
          <span>Tes besoins calculés</span>
        </div>
        <div className="profile-grid">
          <div className="pg-item">
            <div className="pg-lbl">TDEE</div>
            <div className="pg-val">{targets.tdee}</div>
          </div>
          <div className="pg-item">
            <div className="pg-lbl">Cible kcal</div>
            <div className="pg-val">{targets.kcal}</div>
          </div>
          <div className="pg-item">
            <div className="pg-lbl">Protéines</div>
            <div className="pg-val">{targets.protein}g</div>
          </div>
          <div className="pg-item">
            <div className="pg-lbl">Lipides</div>
            <div className="pg-val">{targets.fat}g</div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <Download size={18} color="#7fa689" />
          <span>Données</span>
        </div>
        <p className="sub" style={{ marginBottom: 12 }}>
          Sauvegarde ou restaure toutes tes données Strenua. Le JSON contient tout
          (profil, poids, repas, séances, favoris) et peut être ré-importé. Le CSV
          génère 3 fichiers (poids, repas, séances) lisibles dans un tableur.
        </p>
        <div className="stack">
          <button className="btn" onClick={exportJSON}>
            <Download size={16} /> Exporter en JSON (backup complet)
          </button>
          <button className="btn" onClick={exportCSV}>
            <Download size={16} /> Exporter en CSV (3 fichiers)
          </button>
          <button className="btn" onClick={() => importInputRef.current?.click()}>
            <Upload size={16} /> Importer un backup JSON
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={onImportFile}
            style={{ display: "none" }}
          />
        </div>
      </div>

      <button className="btn primary big-btn" onClick={save}>
        {saved ? <><Check size={18} /> Enregistré</> : "Enregistrer les modifications"}
      </button>
    </section>
  );
}

// =========================================================================
// CSS
// =========================================================================
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600;700&family=Manrope:wght@300;400;500;600;700;800&display=swap');

:root {
  /* === Palette premium verte/crème === */
  --bg: #0e1411;
  --bg-grad: #131a16;
  --surface: #171f1a;
  --surface-2: #1e2922;
  --surface-3: #243029;
  --border: #2a3830;
  --border-strong: #364a3d;

  /* Verts (accent principal) */
  --green: #7fa689;          /* vert sauge clair */
  --green-deep: #3d5c47;     /* vert profond pour CTA */
  --green-bright: #9bc4a4;   /* highlight clair */
  --green-soft: #1e2d23;     /* fond vert très sombre */

  /* Doré (accent secondaire premium) */
  --gold: #c9a96e;
  --gold-soft: #2a2317;

  /* Avertissement / danger */
  --warn: #d4a85a;
  --danger: #c9685e;

  /* Textes (blanc cassé / crème) */
  --text: #faf8f3;
  --text-2: #a8b3ab;
  --text-3: #6e7a72;
  --text-muted: #4a5650;
}

* { box-sizing: border-box; margin: 0; padding: 0; }
html, body, #root { height: 100%; }
body {
  font-family: 'Manrope', -apple-system, sans-serif;
  background: var(--bg);
  color: var(--text);
  -webkit-font-smoothing: antialiased;
  font-weight: 400;
  letter-spacing: 0.01em;
}

.app {
  max-width: 500px;
  margin: 0 auto;
  min-height: 100vh;
  padding-bottom: calc(90px + env(safe-area-inset-bottom, 0px));
  background: linear-gradient(180deg, var(--bg) 0%, var(--bg-grad) 100%);
}

/* Header */
.header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 28px 20px 18px;
  border-bottom: 1px solid var(--border);
}
.brand {
  font-family: 'Cormorant Garamond', serif;
  font-size: 28px;
  font-weight: 600;
  letter-spacing: 0.5px;
}
.brand-accent { color: var(--green); font-style: italic; }
.logo { color: var(--gold); margin-right: 4px; font-size: 24px; }
.hello { font-size: 13px; color: var(--text-3); margin-top: 4px; font-style: italic; font-family: 'Cormorant Garamond', serif; }
.header-stat { text-align: right; }
.hs-label { font-size: 10px; color: var(--text-3); text-transform: uppercase; letter-spacing: 1.2px; font-weight: 600; }
.hs-val {
  font-family: 'Cormorant Garamond', serif;
  font-size: 28px;
  font-weight: 600;
  color: var(--text);
}
.hs-val span { font-size: 13px; color: var(--text-3); font-family: 'Manrope'; font-weight: 500; }
.hs-diff { font-size: 12px; font-weight: 600; letter-spacing: 0.3px; }
.hs-diff.up { color: var(--green); }
.hs-diff.down { color: var(--danger); }

/* Main */
.main { padding: 20px; }
.page { display: flex; flex-direction: column; gap: 16px; }
.page-title {
  font-family: 'Cormorant Garamond', serif;
  font-size: 36px;
  font-weight: 500;
  line-height: 1;
  margin-bottom: 10px;
  letter-spacing: 0.3px;
}
.eyebrow {
  display: block;
  font-family: 'Manrope';
  font-size: 10px;
  font-weight: 700;
  color: var(--gold);
  text-transform: uppercase;
  letter-spacing: 2px;
  margin-bottom: 8px;
}

/* Cards */
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 20px;
  transition: all 0.2s;
}
.card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-2);
  text-transform: uppercase;
  letter-spacing: 1.2px;
  margin-bottom: 12px;
}
.big-card { background: linear-gradient(135deg, var(--surface-2) 0%, var(--surface) 100%); }
.goal-card { border-color: var(--green-deep); }
.goal-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 16px;
  color: var(--green);
}
.goal-vals {
  font-family: 'Cormorant Garamond', serif;
  font-size: 28px;
  font-weight: 600;
  color: var(--text);
  margin-top: 4px;
  letter-spacing: 0.3px;
}
.goal-foot { font-size: 12px; color: var(--text-3); margin-top: 10px; font-style: italic; font-family: 'Cormorant Garamond', serif; }

.progress {
  height: 6px;
  background: var(--surface-3);
  border-radius: 3px;
  overflow: hidden;
}
.progress-bar {
  height: 100%;
  background: linear-gradient(90deg, var(--green-deep), var(--green));
  transition: width 0.5s ease;
}

.grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.big {
  font-family: 'Cormorant Garamond', serif;
  font-size: 38px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.3px;
}
.big-sm {
  font-family: 'Cormorant Garamond', serif;
  font-size: 22px;
  font-weight: 600;
}
.sub { font-size: 12px; color: var(--text-3); margin-top: 4px; }
.macro-mini { display: flex; gap: 10px; margin-top: 10px; font-size: 11px; color: var(--text-2); }
.macro-mini span { display: flex; align-items: center; gap: 3px; }

.advice { font-size: 14px; line-height: 1.6; color: var(--text-2); font-weight: 400; }

.quick-actions {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 10px;
}
.qa {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 14px 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  color: var(--text);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  font-family: inherit;
}
.qa:hover, .qa:active { border-color: var(--green); color: var(--green); }

/* Forms */
.stack { display: flex; flex-direction: column; gap: 10px; }
.row { display: flex; gap: 10px; align-items: center; }
.row .inp { flex: 1; }
.inp {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 13px 15px;
  color: var(--text);
  font-size: 14px;
  font-family: inherit;
  width: 100%;
  outline: none;
  transition: border-color 0.2s;
}
.inp:focus { border-color: var(--green); box-shadow: 0 0 0 3px rgba(127, 166, 137, 0.15); }
.inp::placeholder { color: var(--text-muted); }

.btn {
  background: var(--surface-2);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 13px 18px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-family: inherit;
  transition: all 0.2s;
  letter-spacing: 0.3px;
}
.btn:hover { background: var(--surface-3); border-color: var(--border-strong); }
.btn:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
.btn.primary {
  background: var(--green-deep);
  color: var(--text);
  border-color: var(--green-deep);
}
.btn.primary:hover { background: var(--green); border-color: var(--green); color: var(--bg); }
.btn.primary:disabled {
  background: var(--surface-2);
  color: var(--text-muted);
  border-color: var(--border);
  cursor: not-allowed;
}
.btn.danger {
  background: transparent;
  color: var(--danger);
  border-color: var(--danger);
}
.btn.danger:hover { background: var(--danger); color: var(--text); }
.btn.file-btn { cursor: pointer; }

.ghost-btn {
  background: transparent;
  border: none;
  color: var(--text-3);
  cursor: pointer;
  padding: 6px 10px;
  margin-left: auto;
  border-radius: 6px;
  transition: all 0.2s;
}
.ghost-btn:hover { color: var(--green); background: var(--surface-2); }
.ghost-btn:focus-visible { outline: 2px solid var(--green); outline-offset: 1px; }

/* ===== Modale ===== */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(6px);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  animation: fadeIn 0.15s ease;
}
.modal {
  background: var(--surface-2);
  border: 1px solid var(--border-strong);
  border-radius: 16px;
  padding: 26px;
  max-width: 400px;
  width: 100%;
  animation: modalPop 0.2s ease;
}
.modal-title {
  font-family: 'Cormorant Garamond', serif;
  font-size: 24px;
  font-weight: 600;
  margin-bottom: 12px;
  letter-spacing: 0.3px;
}
.modal-text {
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.6;
  margin-bottom: 22px;
}
.modal-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.modal-actions .btn { width: 100%; padding: 14px; }

/* ===== Ligne d'actions ===== */
.action-row { display: flex; gap: 10px; }
.action-row .btn { flex: 1; padding: 14px; }
.sticky-actions {
  position: sticky;
  bottom: calc(90px + env(safe-area-inset-bottom, 0px));
  background: linear-gradient(180deg, transparent 0%, var(--bg) 30%);
  padding-top: 16px;
  margin-top: 8px;
  z-index: 10;
}
.ghost-link {
  background: transparent !important;
  color: var(--text-3) !important;
  border: none !important;
  text-decoration: underline;
  font-size: 13px;
  margin-top: -4px;
  padding: 8px !important;
  font-style: italic;
}

/* ===== Éditeur ===== */
.editor-card { padding: 16px; }
.editor-ex-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}
.ex-icon-sm { width: 48px; height: 48px; border-radius: 8px; }
.editor-sets { display: flex; flex-direction: column; gap: 8px; }
.editor-set-row { display: flex; align-items: center; gap: 8px; }
.editor-set-n {
  width: 28px;
  font-size: 12px;
  font-weight: 700;
  color: var(--text-3);
  text-align: center;
  flex-shrink: 0;
}
.editor-set-row .inp { flex: 1; padding: 10px 12px; font-size: 14px; }
.small-btn { padding: 10px 14px !important; font-size: 13px !important; align-self: flex-start; margin-top: 4px; }

@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes modalPop {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}

/* Segments */
.seg {
  display: flex;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 4px;
  gap: 2px;
}
.seg button {
  flex: 1;
  background: transparent;
  border: none;
  color: var(--text-3);
  padding: 11px 8px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.2s;
  letter-spacing: 0.3px;
}
.seg button.seg-on {
  background: var(--green-deep);
  color: var(--text);
}
.seg.small { margin-bottom: 12px; }
.seg.small button { padding: 8px 6px; font-size: 11px; }

/* History */
.history { display: flex; flex-direction: column; gap: 8px; }
.hist-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 14px;
  background: var(--bg);
  border-radius: 10px;
  border: 1px solid var(--border);
}
.hist-date { font-size: 13px; font-weight: 600; }
.hist-note { font-size: 11px; color: var(--text-3); margin-top: 2px; font-style: italic; font-family: 'Cormorant Garamond', serif; font-size: 12px; }
.hist-right { display: flex; align-items: center; gap: 8px; }
.hist-val { font-family: 'Cormorant Garamond', serif; font-size: 18px; font-weight: 600; }

/* Macros */
.macro-card { background: linear-gradient(135deg, var(--surface-2) 0%, var(--surface) 100%); }
.kcal-big { text-align: center; margin-bottom: 14px; }
.kcal-num { font-family: 'Cormorant Garamond', serif; font-size: 52px; font-weight: 600; line-height: 1; }
.kcal-lbl { font-size: 13px; color: var(--text-3); margin-top: 4px; font-style: italic; font-family: 'Cormorant Garamond', serif; }
.macros { display: flex; flex-direction: column; gap: 14px; margin-top: 18px; }
.macro-bar { font-size: 12px; }
.macro-bar-head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
  color: var(--text-2);
}
.macro-bar-head span:first-child { display: flex; align-items: center; gap: 4px; }
.mb-track {
  height: 6px;
  background: var(--surface-3);
  border-radius: 3px;
  overflow: hidden;
}
.mb-fill { height: 100%; transition: width 0.4s; }

/* Meals */
.meal-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 13px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  margin-bottom: 8px;
}
.meal-name { font-weight: 600; font-size: 14px; }
.meal-qty { font-size: 12px; color: var(--text-2); margin-top: 2px; }
.meal-macro { font-size: 11px; color: var(--text-3); margin-top: 2px; }
.meal-actions { display: flex; gap: 6px; align-items: center; flex-shrink: 0; }
.fav-btn { transition: color 0.2s; }
.fav-btn.on { color: var(--gold, #c9a96e); }
.fav-btn:hover { color: var(--gold, #c9a96e); }
.fav-add:hover { color: var(--green, #7fa689); }

/* Suggest */
.suggest {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  max-height: 260px;
  overflow-y: auto;
}
.sug-item {
  display: flex;
  justify-content: space-between;
  width: 100%;
  padding: 12px 14px;
  background: transparent;
  border: none;
  border-bottom: 1px solid var(--border);
  color: var(--text);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
  font-family: inherit;
}
.sug-item:hover { background: var(--surface); }
.sug-name { display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1; }
.sug-right { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
.sug-kcal { color: var(--text-3); font-size: 11px; }
.sug-badge {
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--gold-soft, rgba(201, 169, 110, 0.15));
  color: var(--gold, #c9a96e);
  border: 1px solid rgba(201, 169, 110, 0.4);
}
.sug-del {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  color: var(--text-3);
  transition: all 0.15s;
}
.sug-del:hover { color: var(--danger, #d97757); background: rgba(217, 119, 87, 0.1); }

.save-toggle {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  color: var(--text-2);
  cursor: pointer;
  padding: 8px 2px;
  font-style: italic;
  font-family: 'Cormorant Garamond', serif;
  font-size: 14px;
}
.save-toggle input[type="checkbox"] {
  width: 16px;
  height: 16px;
  accent-color: var(--green, #7fa689);
  cursor: pointer;
}
.selected-food {
  background: var(--bg);
  border: 1px solid var(--green-deep);
  border-radius: 10px;
  padding: 13px 15px;
}

/* Recipes */
.recipe-head { display: flex; align-items: center; gap: 10px; cursor: pointer; }
.recipe-name { font-family: 'Cormorant Garamond', serif; font-weight: 600; font-size: 17px; }
.recipe-body { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--border); }
.recipe-body ul, .recipe-body ol { padding-left: 20px; margin: 6px 0 14px; font-size: 13px; color: var(--text-2); }
.recipe-body li { margin-bottom: 4px; }

/* Programs */
.program-card .prog-head { display: flex; align-items: center; gap: 12px; cursor: pointer; }
.prog-dot { width: 12px; height: 12px; border-radius: 50%; }
.prog-name { font-family: 'Cormorant Garamond', serif; font-weight: 600; font-size: 17px; }
.prog-body { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--border); }
.ex-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 0;
  border-bottom: 1px solid var(--border);
}
.ex-row:last-child { border-bottom: none; }
.ex-num {
  width: 26px;
  height: 26px;
  background: var(--surface-3);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  color: var(--text-3);
}
.ex-name { font-weight: 600; font-size: 14px; }

.info-card { border-color: rgba(127, 166, 137, 0.3); }
.alert-card { border-color: rgba(212, 168, 90, 0.4); background: linear-gradient(135deg, var(--gold-soft) 0%, var(--surface) 100%); }

/* ===== Carte tendance ===== */
.trend-card {
  background: linear-gradient(135deg, var(--green-soft) 0%, var(--surface) 100%);
  border-color: rgba(127, 166, 137, 0.3);
}
.trend-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-bottom: 14px;
}
.trend-block {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 14px;
}
.trend-lbl {
  font-size: 10px;
  color: var(--text-3);
  text-transform: uppercase;
  letter-spacing: 1.2px;
  font-weight: 600;
  margin-bottom: 6px;
}
.trend-val {
  font-family: 'Cormorant Garamond', serif;
  font-size: 28px;
  font-weight: 600;
  line-height: 1;
}
.trend-val span { font-size: 12px; color: var(--text-3); font-family: 'Manrope', sans-serif; font-weight: 500; }
.trend-val.up { color: var(--green); }
.trend-val.down { color: var(--danger); }
.trend-val.muted { color: var(--text-muted); }
.trend-verdict {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.6;
  padding: 12px 14px;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 8px;
}

/* Légende graphique */
.chart-legend {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 11px;
  color: var(--text-3);
  margin-bottom: 10px;
}
.legend-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 5px;
  vertical-align: middle;
}
.legend-dot.raw { background: var(--text-muted); }
.legend-dot.ma { background: var(--green); }

/* ===== Calendrier ===== */
.calendar-card { padding: 18px; }
.cal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
}
.cal-head .ghost-btn {
  font-size: 24px;
  padding: 4px 14px;
  color: var(--text);
}
.cal-month {
  font-family: 'Cormorant Garamond', serif;
  font-size: 20px;
  font-weight: 600;
  text-transform: capitalize;
  letter-spacing: 0.5px;
}
.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}
.cal-dow {
  text-align: center;
  font-size: 10px;
  color: var(--text-3);
  padding: 6px 0;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1px;
}
.cal-day {
  aspect-ratio: 1 / 1;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 8px;
  color: var(--text-2);
  font-size: 13px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 2px;
  transition: all 0.15s;
  position: relative;
}
.cal-day:hover { border-color: var(--green); }
.cal-day.today { border-color: var(--gold); color: var(--gold); }
.cal-day.sel {
  background: var(--green-deep);
  border-color: var(--green);
  color: var(--text);
}
.cal-day.done::before {
  content: "";
  position: absolute;
  top: 4px;
  right: 4px;
  width: 6px;
  height: 6px;
  background: var(--green);
  border-radius: 50%;
}
.cal-tag {
  font-size: 8px;
  font-weight: 800;
  padding: 1px 4px;
  border-radius: 3px;
  color: var(--bg);
}

/* ===== Session Preview ===== */
.session-preview { padding: 22px; }
.sp-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20px;
}
.sp-name {
  font-family: 'Cormorant Garamond', serif;
  font-size: 28px;
  font-weight: 600;
  margin-top: 4px;
  letter-spacing: 0.3px;
}
.sp-subtitle {
  font-size: 13px;
  color: var(--text-2);
  font-weight: 500;
  margin-top: 4px;
  font-style: italic;
  font-family: 'Cormorant Garamond', serif;
}
.sp-stat {
  text-align: center;
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px 16px;
}
.sp-num {
  font-family: 'Cormorant Garamond', serif;
  font-size: 26px;
  font-weight: 600;
  line-height: 1;
}
.sp-lbl { font-size: 10px; color: var(--text-3); text-transform: uppercase; margin-top: 2px; letter-spacing: 1px; }

.ex-list { display: flex; flex-direction: column; gap: 12px; margin-bottom: 16px; }
.ex-card { background: var(--bg); border-radius: 12px; padding: 14px; border: 1px solid var(--border); }
.ex-card-top { display: flex; gap: 12px; }
.ex-icon {
  width: 72px;
  height: 72px;
  background: var(--text);
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  overflow: hidden;
}
.ex-icon img { width: 100%; height: 100%; object-fit: contain; }
.ex-icon-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  font-size: 28px;
  line-height: 1;
}
.ex-icon-fallback.live { font-size: 56px; }
.ex-info { flex: 1; min-width: 0; position: relative; }
.ex-num-inline {
  position: absolute;
  top: 0;
  right: 0;
  font-size: 10px;
  font-weight: 700;
  color: var(--text-3);
  background: var(--surface);
  padding: 2px 6px;
  border-radius: 4px;
}
.ex-muscles {
  font-size: 10px;
  color: var(--text-3);
  text-transform: uppercase;
  letter-spacing: 1px;
  margin-top: 2px;
  font-weight: 700;
}
.ex-stats { display: flex; gap: 6px; font-size: 12px; color: var(--text-2); margin-top: 8px; }
.ex-stats strong { color: var(--text); }
.ex-tip { font-size: 11px; color: var(--text-3); margin-top: 6px; line-height: 1.4; font-style: italic; }
.ex-why {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ex-why-label {
  font-size: 9px;
  color: var(--gold);
  text-transform: uppercase;
  letter-spacing: 1.5px;
  font-weight: 800;
  margin-bottom: 4px;
}
.ex-why-text { font-size: 12px; color: var(--text-2); line-height: 1.6; }

/* Badge progression */
.prog-badge {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  background: var(--green-soft);
  border: 1px solid var(--green);
  border-radius: 8px;
  padding: 11px 13px;
  margin-top: 12px;
  font-size: 11px;
  color: var(--green-bright);
  font-weight: 600;
  line-height: 1.5;
}
.prog-badge svg { flex-shrink: 0; margin-top: 1px; }
.prog-badge.prog-weight {
  background: var(--gold-soft);
  border-color: var(--gold);
  color: var(--gold);
}
.live-prog {
  margin: 8px 18% 12px;
  justify-content: center;
  text-align: center;
}

/* Tag machine */
.type-tag {
  display: inline-block;
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 1px;
  padding: 2px 7px;
  border-radius: 4px;
  background: var(--gold-soft);
  color: var(--gold);
  margin-left: 8px;
  vertical-align: middle;
}

.ex-target-weight {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--gold);
  margin-top: 6px;
  padding: 4px 9px;
  background: var(--gold-soft);
  border-radius: 6px;
  font-weight: 600;
}

.ex-last-perf {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 12px;
  padding: 10px 12px;
  background: var(--surface);
  border-radius: 8px;
  border-left: 2px solid var(--text-muted);
}
.ex-last-label {
  font-size: 9px;
  text-transform: uppercase;
  letter-spacing: 1px;
  color: var(--text-3);
  font-weight: 700;
}
.ex-last-val { font-size: 12px; color: var(--text-2); font-weight: 600; }

.live-last-perf { font-size: 11px; color: var(--text-3); margin-top: -4px; margin-bottom: 8px; }
.live-last-label { color: var(--text-3); font-weight: 700; text-transform: uppercase; font-size: 10px; letter-spacing: 0.5px; }

.live-ex-target-weight { font-size: 18px; color: var(--gold); margin-left: 4px; }

.big-btn { width: 100%; padding: 16px; font-size: 15px; }

/* ===== Live Session ===== */
.live { display: flex; flex-direction: column; gap: 14px; }
.live-head { display: flex; align-items: center; gap: 12px; }
.live-head > div:nth-child(2) { flex: 1; }
.live-name {
  font-family: 'Cormorant Garamond', serif;
  font-size: 22px;
  font-weight: 600;
}
.live-count {
  background: var(--green-deep);
  color: var(--text);
  padding: 7px 13px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.5px;
}
.live-card { padding: 24px 18px; text-align: center; }
.live-ex-icon {
  width: 140px;
  height: 140px;
  margin: 0 auto 14px;
  background: var(--text);
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.live-ex-icon img { width: 100%; height: 100%; object-fit: contain; }
.live-ex-name {
  font-family: 'Cormorant Garamond', serif;
  font-size: 26px;
  font-weight: 600;
  line-height: 1.1;
  letter-spacing: 0.3px;
}
.live-ex-muscles {
  font-size: 11px;
  color: var(--text-3);
  text-transform: uppercase;
  letter-spacing: 1px;
  margin-top: 4px;
  font-weight: 600;
}
.live-ex-target {
  font-family: 'Cormorant Garamond', serif;
  font-size: 28px;
  font-weight: 600;
  color: var(--green);
  margin: 12px 0;
  letter-spacing: 0.3px;
}
.live-ex-tip {
  font-size: 12px;
  color: var(--text-3);
  font-style: italic;
  margin-bottom: 18px;
  line-height: 1.5;
  font-family: 'Cormorant Garamond', serif;
  font-size: 13px;
}

.sets-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 16px; }
.set-chip {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 11px 6px;
  text-align: center;
}
.set-chip.done { background: var(--green-soft); border-color: var(--green-deep); }
.set-chip.maxed {
  background: var(--green-soft);
  border-color: var(--green);
  box-shadow: 0 0 0 1px rgba(127, 166, 137, 0.4);
}
.set-chip.maxed .set-val { color: var(--green-bright); }
.set-n { font-size: 10px; color: var(--text-3); text-transform: uppercase; font-weight: 700; margin-bottom: 4px; letter-spacing: 0.5px; }
.set-val { font-family: 'Cormorant Garamond', serif; font-size: 18px; font-weight: 600; color: var(--green); }
.set-val.empty { color: var(--text-muted); }
.set-val span { font-size: 11px; font-family: 'Manrope', sans-serif; font-weight: 600; }

.set-input { display: flex; flex-direction: column; gap: 10px; }

.timer {
  margin-top: 16px;
  padding: 20px;
  background: linear-gradient(135deg, var(--surface-2) 0%, var(--surface) 100%);
  border: 1px solid rgba(201, 169, 110, 0.3);
  border-radius: 14px;
  text-align: center;
}
.timer.long {
  border-color: var(--gold);
  background: linear-gradient(135deg, var(--gold-soft) 0%, var(--surface) 100%);
}
.timer.long .timer-label, .timer.long .timer-val { color: var(--gold); }
.timer-label {
  font-size: 11px;
  color: var(--gold);
  text-transform: uppercase;
  letter-spacing: 2px;
  font-weight: 700;
}
.timer-val {
  font-family: 'Cormorant Garamond', serif;
  font-size: 52px;
  font-weight: 600;
  color: var(--gold);
  margin: 8px 0 12px;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

/* Profile grid */
.profile-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.pg-item { background: var(--bg); border: 1px solid var(--border); border-radius: 10px; padding: 14px; }
.pg-lbl { font-size: 10px; color: var(--text-3); text-transform: uppercase; letter-spacing: 1px; font-weight: 700; }
.pg-val { font-family: 'Cormorant Garamond', serif; font-size: 22px; font-weight: 600; margin-top: 4px; }

.info-box {
  background: var(--bg);
  border-left: 3px solid var(--green);
  border-radius: 8px;
  padding: 13px 15px;
  margin-top: 12px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-2);
}
.info-box.warn { border-left-color: var(--gold); }
.info-box strong { display: block; margin-bottom: 6px; color: var(--text); font-family: 'Cormorant Garamond', serif; font-size: 15px; font-weight: 600; }
.info-box ul { padding-left: 18px; margin-top: 6px; }
.info-box li { margin-bottom: 6px; }

.loading { text-align: center; padding: 30px; color: var(--text-3); font-size: 13px; font-style: italic; font-family: 'Cormorant Garamond', serif; font-size: 15px; }
.err { color: var(--danger); font-size: 13px; padding: 10px 0; }

/* Bottom tabs */
.tabs {
  position: fixed;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 100%;
  max-width: 500px;
  display: flex;
  background: rgba(14, 20, 17, 0.92);
  backdrop-filter: blur(20px);
  border-top: 1px solid var(--border);
  padding: 8px 0 calc(20px + env(safe-area-inset-bottom, 0px));
  z-index: 100;
}
.tab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  background: transparent;
  border: none;
  color: var(--text-3);
  font-size: 10px;
  font-weight: 600;
  padding: 8px 4px;
  cursor: pointer;
  font-family: inherit;
  transition: color 0.2s;
  letter-spacing: 0.5px;
}
.tab.active { color: var(--green); }
.tab span { text-transform: uppercase; letter-spacing: 1px; }

@media (min-width: 500px) {
  .app { box-shadow: 0 0 100px rgba(127, 166, 137, 0.06); }
}

/* Header bouton */
.brand-btn {
  background: transparent;
  border: none;
  padding: 0;
  text-align: left;
  cursor: pointer;
  font-family: inherit;
  color: inherit;
}
.header-right { display: flex; align-items: center; gap: 12px; }
.header-icon-btn {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  width: 42px;
  height: 42px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
  cursor: pointer;
  transition: all 0.2s;
}
.header-icon-btn:hover { color: var(--green); border-color: var(--green); }

/* ===== Onboarding ===== */
.onb {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  padding: 50px 24px 30px;
  max-width: 500px;
  margin: 0 auto;
}
.onb-progress { display: flex; gap: 6px; justify-content: center; margin-bottom: 36px; }
.onb-dot { width: 32px; height: 3px; border-radius: 2px; background: var(--surface-3); transition: background 0.3s; }
.onb-dot.on { background: var(--green); }
.onb-card { flex: 1; display: flex; flex-direction: column; }
.onb-title {
  font-family: 'Cormorant Garamond', serif;
  font-size: 36px;
  font-weight: 500;
  line-height: 1.1;
  margin-bottom: 10px;
  letter-spacing: 0.3px;
}
.onb-sub {
  font-size: 14px;
  color: var(--text-2);
  line-height: 1.6;
  margin-bottom: 32px;
  font-family: 'Cormorant Garamond', serif;
  font-size: 16px;
  font-style: italic;
}
.onb-content { flex: 1; }
.onb-label {
  font-size: 11px;
  color: var(--text-3);
  text-transform: uppercase;
  letter-spacing: 1.2px;
  font-weight: 700;
  margin-top: 4px;
}
.big-inp {
  font-size: 32px !important;
  font-family: 'Cormorant Garamond', serif !important;
  font-weight: 600 !important;
  text-align: center;
  padding: 26px !important;
}
.onb-actions { display: flex; gap: 10px; margin-top: 28px; }
.onb-actions .btn { flex: 1; padding: 16px; font-size: 15px; }
.onb-row { display: flex; gap: 10px; }
.chip {
  flex: 1;
  background: var(--bg);
  border: 1px solid var(--border);
  color: var(--text-2);
  padding: 14px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.2s;
}
.chip.on { background: var(--green-deep); border-color: var(--green); color: var(--text); }
.onb-goals { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
.goal-card-btn {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 14px 8px;
  text-align: center;
  cursor: pointer;
  font-family: inherit;
  color: var(--text-2);
  transition: all 0.2s;
}
.goal-card-btn.on { background: var(--surface); border-color: var(--green); color: var(--text); }
.gcb-emoji { font-size: 24px; line-height: 1; }
.gcb-name { font-size: 12px; font-weight: 700; margin-top: 6px; }
.gcb-desc { font-size: 10px; color: var(--text-3); margin-top: 2px; }
.act-btn {
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 14px;
  text-align: left;
  cursor: pointer;
  font-family: inherit;
  color: var(--text-2);
  transition: all 0.2s;
}
.act-btn.on { background: var(--surface); border-color: var(--green); color: var(--text); }
.act-name { font-size: 14px; font-weight: 700; }
.act-desc { font-size: 11px; color: var(--text-3); margin-top: 2px; font-style: italic; font-family: 'Cormorant Garamond', serif; font-size: 12px; }
.onb-hero { text-align: center; padding: 30px 0; }
.onb-logo { font-size: 72px; color: var(--green); margin-bottom: 28px; }
.onb-feature-list { display: flex; flex-direction: column; gap: 14px; font-size: 15px; color: var(--text-2); font-family: 'Cormorant Garamond', serif; font-style: italic; font-size: 17px; }

/* ===== Toast ===== */
.toast {
  position: fixed;
  bottom: calc(110px + env(safe-area-inset-bottom, 0px));
  left: 50%;
  transform: translateX(-50%);
  background: var(--surface-2);
  border: 1px solid var(--green);
  color: var(--text);
  padding: 12px 20px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 200;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  animation: toastIn 0.3s ease;
}
.toast.success { border-color: var(--green); color: var(--green-bright); }
.toast.error { border-color: var(--danger); color: var(--danger); }
@keyframes toastIn {
  from { opacity: 0; transform: translateX(-50%) translateY(20px); }
  to { opacity: 1; transform: translateX(-50%) translateY(0); }
}
`;
