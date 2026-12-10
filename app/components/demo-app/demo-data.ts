// Données fictives de la démo de l'app (accueil). Aucune personne ni prestation réelle.
import { initialProfile, type Profile } from "@/lib/profile";

export const now = Date.now();
export const ago = (minutes: number) => new Date(now - minutes * 60000).toISOString();
export const day = 1440;

export const demoUser = { id: "demo-user", name: "Camille Durand", email: "camille@demo.invalid" };

export function person(id: string, name: string, role: "mentor" | "beginner", photo: number, extra: Partial<Profile>): Profile {
  return {
    ...initialProfile,
    ...extra,
    id,
    name,
    role,
    discord: "",
    discordId: "",
    visible: true,
    photo: `/accueil/demo/a${photo}.jpg`,
    memberSince: ago(extra.experience ? 200 * day : 40 * day),
    lastActiveAt: ago(35),
    followerCount: role === "mentor" ? 12 + photo * 7 : 2,
    followingCount: 4 + photo,
    completedCount: role === "mentor" ? 6 + photo * 3 : 0,
    activeCount: role === "mentor" ? 2 : 0,
    ratingAverage: role === "mentor" ? 4.8 : 0,
    ratingCount: role === "mentor" ? 5 + photo * 2 : 0,
    verification: null,
  } as Profile;
}

export const me = person("demo-me", demoUser.name, "beginner", 4, {
  specialty: ["Vintage", "Expert en photo"],
  availability: "En soirée",
  bio: "Je revends sur Vinted depuis 3 mois, surtout de la mode femme. J’aimerais structurer mon activité et mieux fixer mes prix.",
  goals: "Atteindre 300 € de ventes par mois d’ici l’été.",
  experience: 3,
});
export const mentors = [
  person("demo-p1", "Clara Martin", "mentor", 0, { specialty: ["Vintage", "Expert en photo"], experience: 48, bio: "Mode femme vintage depuis 4 ans. Je t’aide à soigner tes photos, tes annonces et tes prix.", teaching: "Photos, annonces, prix.", responseTime: "Sous 24 h", availability: "En soirée", revenue: "2 000–3 000 €", goals: "Transmettre une méthode simple et durable.", capacity: 3 }),
  person("demo-p2", "Hugo Bernard", "mentor", 1, { specialty: ["Brocante", "Généraliste"], experience: 72, bio: "Lots en friperie et vide-greniers. Je t’apprends à repérer les bonnes pièces et à estimer un lot.", teaching: "Sourcing et estimation de lots.", responseTime: "Sous 24 h", availability: "Le week-end", revenue: "3 000–5 000 €", goals: "Aider les débutants à acheter malin.", capacity: 2 }),
  person("demo-p3", "Yanis Laurent", "mentor", 2, { specialty: ["Sneakers", "Luxe"], experience: 36, bio: "Streetwear et pièces de marque. Authentification, prix justes et envois soignés.", teaching: "Legit-check et sneakers.", responseTime: "Sous 48 h", availability: "Flexible", revenue: "1 000–2 000 €", goals: "Éviter les mauvaises surprises à mes binômes.", capacity: 2 }),
  person("demo-p4", "Sofia Roux", "mentor", 3, { specialty: ["Généraliste", "Expert en photo"], experience: 24, bio: "J’ai lancé mon compte de zéro. Je t’aide à poser une routine simple qui tient dans le temps.", teaching: "Routine et organisation.", responseTime: "Sous 24 h", availability: "En journée", revenue: "1 000–2 000 €", goals: "Partager ce qui m’a fait gagner du temps.", capacity: 4 }),
  person("demo-p5", "Malik Traoré", "mentor", 5, { specialty: ["Luxe", "Généraliste"], experience: 60, bio: "Objets de collection et pièces de marque. Négociation et envois sans casse.", teaching: "Négociation, luxe et expédition.", responseTime: "Sous 48 h", availability: "En soirée", revenue: "3 000–5 000 €", goals: "Montrer qu’on peut vendre cher sans stress.", capacity: 2 }),
];
export const byId = (id: string) => mentors.find((m) => m.id === id) || me;
export const ref = (p: Profile) => ({ id: p.id, name: p.name, role: p.role });

export const services = [
  { id: "demo-s1", owner: mentors[0], data: { title: "Relooker tes annonces en 48 h", description: "Je reprends 10 de tes annonces : titres, photos, prix et description, avec mes conseils pour les suivantes.", credits: 600, published: true, image: "demo-2", category: "Annonces", duration: 0, calls: 0, followup: "48 h de suivi par message" } },
  { id: "demo-s2", owner: mentors[1], data: { title: "Estimer un lot avant achat", description: "Envoie les photos du lot : je te dis ce qui vaut le coup, à quel prix revendre et ce qu’il faut laisser.", credits: 450, published: true, image: "demo-10", category: "Sourcing", duration: 0, calls: 0, followup: "Réponse sous 24 h" } },
  { id: "demo-s3", owner: mentors[2], data: { title: "Legit-check de tes pièces de marque", description: "On vérifie ensemble les étiquettes, coutures et détails clés avant d’acheter ou de revendre une pièce.", credits: 900, published: true, image: "demo-0", category: "Authentification", duration: 60, calls: 1, followup: "" } },
  { id: "demo-s4", owner: mentors[3], data: { title: "Plan de lancement sur 30 jours", description: "Un plan simple, semaine par semaine, pour publier régulièrement et décrocher tes premières ventes.", credits: 1200, published: true, image: "demo-4", category: "Accompagnement", duration: 30, calls: 2, followup: "Suivi par message pendant 30 jours" } },
  { id: "demo-s5", owner: mentors[4], data: { title: "Négocier et expédier sans stress", description: "Les réponses types pour négocier, et la méthode pour emballer et envoyer sans casse ni litige.", credits: 800, published: true, image: "demo-11", category: "Vente", duration: 45, calls: 1, followup: "" } },
];
export const serviceList = services.map((s) => ({ id: s.id, data: s.data, profile: ref(s.owner) }));
export const bookings = [
  { id: "demo-b1", service: services[1], status: "accepted", at: ago(95), notes: "Lot de 15 pièces trouvé à 40 € en vide-grenier." },
  { id: "demo-b2", service: services[0], status: "completed", at: ago(3 * day), notes: "" },
  { id: "demo-b3", service: services[3], status: "reserved", at: ago(25), notes: "Je publie 2 annonces par semaine, j’aimerais passer à un rythme régulier." },
];
export const requests = bookings.map((b) => ({
  id: b.id, owner_id: demoUser.id, profile_id: me.id, service_id: b.service.id, name: b.service.owner.name, snapshot: b.service.data,
  credits: b.service.data.credits, status: b.status, notes: b.notes, reason: "", created_at: b.at, side: "buyer", selfTest: false, mentor: b.service.owner.id,
}));

type Msg = { id: string; role: string; kind: string; body: string; revision: number; created_at: string };
const msg = (id: string, role: string, body: string, minutes: number): Msg => ({ id, role, kind: "text", body, revision: 0, created_at: ago(minutes) });
export const threadMessages: Record<string, Msg[]> = {
  "demo-b1": [
    msg("m1", "buyer", "Bonjour Hugo ! J’ai trouvé un lot de 15 pièces à 40 €, je t’envoie les photos ?", 94),
    msg("m2", "mentor", "Bonjour Camille, oui envoie tout, même les étiquettes et les défauts.", 80),
    msg("m3", "buyer", "C’est envoyé, 12 photos.", 70),
    msg("m4", "mentor", "Le lot vaut le coup : les 3 vestes en laine peuvent partir à 25–30 € chacune. Le reste en lots de 3.", 12),
  ],
  "demo-b2": [
    msg("n1", "buyer", "Merci pour les conseils sur mes annonces !", 3 * day),
    msg("n2", "mentor", "Avec plaisir. Lumière du jour et fond uni, ça change tout 👌", 3 * day - 30),
    msg("n3", "buyer", "J’ai refait mes photos, deux ventes ce week-end 🎉", 2 * day),
    msg("n4", "mentor", "Bravo Camille ! Continue comme ça.", 2 * day - 20),
  ],
};
export const counterpart = (p: Profile) => ({ name: p.name, profileId: p.id, photo: true });
export const threads = bookings.filter((b) => threadMessages[b.id]).map((b) => {
  const m = threadMessages[b.id];
  const last = m[m.length - 1];
  return { id: b.id, snapshot: b.service.data, status: b.status, created_at: b.at, last_at: last.created_at, last_body: last.body, last_role: last.role, viewerRole: "buyer", selfTest: false, counterpart: counterpart(b.service.owner) };
});

export const balance = 1200;
export const ledger = [
  { delta: -1200, kind: "Réservation · Plan de lancement sur 30 jours", created_at: ago(25) },
  { delta: -450, kind: "Réservation · Estimer un lot avant achat", created_at: ago(95) },
  { delta: -600, kind: "Prestation · Relooker tes annonces en 48 h", created_at: ago(3 * day) },
  { delta: 2000, kind: "Achat · Pack 2 000 crédits", created_at: ago(5 * day) },
  { delta: 1450, kind: "Crédits offerts à l’inscription", created_at: ago(40 * day) },
];
export const payments = [{ id: "demo-pay1", amount: 1899, credits: 2000, invoice_url: null, created_at: ago(5 * day) }];

export const notices = [
  { id: "chat:demo-b1:m4", read: false, title: "Hugo Bernard", body: "Le lot vaut le coup : les 3 vestes en laine…", created_at: ago(12) },
];


// ---------- Version « parrain » de la démo : Camille propose ses prestations ----------
export const meMentor = person("demo-me", demoUser.name, "mentor", 4, {
  specialty: ["Vintage", "Expert en photo"],
  availability: "En soirée",
  bio: "Je revends de la mode femme vintage depuis 3 ans. J’aide les débutants à faire des photos et des annonces qui vendent.",
  teaching: "Photos, annonces et prix justes.",
  responseTime: "Sous 24 h",
  goals: "Transmettre une méthode simple, qui tient dans le temps.",
  revenue: "1 000–2 000 €",
  experience: 36,
  capacity: 3,
});
const buyer = (id: string, name: string) => ({ ...person(id, name, "beginner", 0, { experience: 1, bio: "Je me lance dans la revente." }), photo: "" } as Profile);
export const buyers = [buyer("demo-d1", "Lucas Petit"), buyer("demo-d2", "Inès Garcia"), buyer("demo-d3", "Nolan Fabre")];
export const myServices = [
  { id: "demo-ms1", data: { title: "Des photos qui vendent", description: "Lumière, fond, angles : je corrige 10 de tes photos et je te donne ma routine pour les suivantes.", credits: 500, published: true, image: "demo-2", category: "Photos", duration: 0, calls: 0, followup: "48 h de suivi par message" } },
  { id: "demo-ms2", data: { title: "Fixer le bon prix", description: "On reprend tes annonces ensemble pour fixer des prix qui partent vite, sans brader.", credits: 700, published: true, image: "demo-4", category: "Prix", duration: 45, calls: 1, followup: "" } },
];
export const mentorBookings = [
  { id: "demo-mb1", service: myServices[0], buyer: buyers[0], status: "reserved", at: ago(18), notes: "Mes photos sont sombres, je ne sais pas comment les rendre plus nettes." },
  { id: "demo-mb2", service: myServices[1], buyer: buyers[1], status: "accepted", at: ago(5 * 60), notes: "J’ai 20 annonces en ligne et peu de ventes." },
  { id: "demo-mb3", service: myServices[0], buyer: buyers[2], status: "completed", at: ago(4 * day), notes: "" },
];
export const mentorRequests = mentorBookings.map((b) => ({
  id: b.id, owner_id: demoUser.id, profile_id: b.buyer.id, service_id: b.service.id, name: b.buyer.name, snapshot: b.service.data,
  credits: b.service.data.credits, status: b.status, notes: b.notes, reason: "", created_at: b.at, side: "mentor", selfTest: false, mentor: me.id,
}));
export const mentorMessages: Record<string, Msg[]> = {
  "demo-mb2": [
    msg("p1", "buyer", "Bonjour Camille ! Voici le lien de mes 20 annonces.", 5 * 60),
    msg("p2", "mentor", "Merci Inès ! Tes prix sont un peu hauts pour l’état indiqué. On en parle à l’appel de demain ?", 4 * 60),
    msg("p3", "buyer", "Parfait, 18 h ça te va ?", 3 * 60),
  ],
  "demo-mb3": [
    msg("q1", "buyer", "J’ai suivi ta routine, mes photos n’ont plus rien à voir !", 4 * day),
    msg("q2", "mentor", "Super Nolan 👏 Garde toujours le même fond, ton profil sera reconnaissable.", 4 * day - 40),
    msg("q3", "buyer", "Trois ventes cette semaine. Merci !", 3 * day),
  ],
};
export const mentorThreads = mentorBookings.filter((b) => mentorMessages[b.id]).map((b) => {
  const m = mentorMessages[b.id];
  const last = m[m.length - 1];
  return { id: b.id, snapshot: b.service.data, status: b.status, created_at: b.at, last_at: last.created_at, last_body: last.body, last_role: last.role, viewerRole: "mentor", selfTest: false, counterpart: { name: b.buyer.name, profileId: b.buyer.id, photo: false } };
});
export const payoutRate = 1.6;
export const mentorMonetization = {
  services: myServices,
  bookings: mentorBookings.map((b) => ({ id: b.id, snapshot: b.service.data, credits: b.service.data.credits, payout_cents: Math.round(b.service.data.credits * payoutRate), status: b.status })),
};
export const mentorBank = {
  withdrawalsEnabled: true, configured: true,
  bank: { holder: demoUser.name, country: "FR", ibanCountry: "FR", last4: "0000" },
  availableCents: 4800, pendingCents: 1120,
  history: [{ id: "demo-w1", amount_cents: 3200, status: "paid", created_at: ago(9 * day), kind: "manual" }],
};
export const mentorNotices = [
  { id: "booking:demo-mb1", read: false, title: "Nouvelle demande", body: "Lucas Petit a réservé « Des photos qui vendent ».", created_at: ago(18) },
];
