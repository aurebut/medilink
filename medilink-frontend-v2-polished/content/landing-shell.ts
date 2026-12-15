// Local section links and cross-site destinations for the public navigation.
export const journeys = {
  candidate: [['#parcours', 'Les missions'], ['#echanges', 'Les échanges'], ['#documents', 'Les documents']],
  establishment: [['#vivier', 'Les remplaçants'], ['#activite', 'Le suivi'], ['#tarifs', 'Les tarifs']],
};
export const audiences = [
  ['/remplacement-medical', 'Médecin remplaçant'],
  ['/trouver-medecin-remplacant', 'Médecin remplacé'],
];
export const footerLinks = {
  pricing: [
    { title: 'Médecin remplaçant', links: [['/remplacement-medical', 'Découvrir le parcours'], ['/search', 'Voir les missions'], ['/register?type=candidate', 'Créer un profil']] },
    { title: 'Cabinet / médecin installé', links: [['/trouver-medecin-remplacant', 'Découvrir le parcours'], ['/register?type=establishment', 'Créer un espace'], ['/login', 'Se connecter']] },
    { title: 'Mely', links: [['/#matching', 'Comment ça marche'], ['/#matching', 'Le matching'], ['/#faq', 'Questions fréquentes']] },
  ],
  guides: [
    { title: 'Médecin remplaçant', links: [['/remplacement-medical', 'Préparer mes remplacements'], ['/register?type=candidate', 'Créer mon profil'], ['/search', 'Consulter les missions']] },
    { title: 'Cabinet médical', links: [['/trouver-medecin-remplacant', 'Trouver un médecin remplaçant'], ['/register?type=establishment', 'Créer mon espace'], ['/demo', 'Demander une démo']] },
    { title: 'Ressources', links: [['/guides', 'Tous les guides'], ['/guides/premier-remplacement-medical-checklist', 'Premier remplacement'], ['/guides/annonce-remplacement-medical-cabinet', 'Rédiger une annonce']] },
  ],
  persona: [
    { title: 'Découvrir Mely', links: [['/', 'Accueil'], ...audiences] },
    { title: 'Pour aller plus loin', links: [['/demo', 'Demander une démo'], ['/guides', 'Guides pratiques'], ['/login', 'Se connecter']] },
  ],
};
