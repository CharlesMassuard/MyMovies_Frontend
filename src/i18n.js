import { createI18n } from 'vue-i18n'

const supportedLocales = ['fr', 'en']

const browserLocale = () => {
  const language = navigator.language?.toLowerCase() || 'fr'
  return language.startsWith('fr') ? 'fr' : 'en'
}

const getStoredPreference = () => localStorage.getItem('mymovies-language') || 'auto'

const resolveLocale = (preference = getStoredPreference()) => {
  if (preference === 'fr' || preference === 'en') return preference
  return browserLocale()
}

const messages = {
  fr: {
    language: { auto: 'Automatique', french: 'Français', english: 'Anglais', label: 'Langue' },
    theme: { system: 'Appareil', light: 'Clair', dark: 'Sombre', label: 'Thème' },
    common: {
      cancel: 'Annuler', confirm: 'Confirmer', validate: 'Valider', delete: 'Supprimer',
      close: 'Fermer', loading: 'Chargement...', error: 'Une erreur est survenue',
      retry: 'Réessayer', movie: 'Film', series: 'Série', movies: 'Films', seriesPlural: 'Séries',
      rating: 'Note', notRated: 'Non noté', unknownDate: 'Date inconnue', noDescription: 'Aucune description disponible',
      noResults: 'Aucun résultat', noData: 'Aucune donnée disponible', watch: 'À voir', watching: 'En cours', watched: 'Vu', dropped: 'Abandonné',
      details: 'Détails', synopsis: 'Synopsis', officialWebsite: 'Site officiel', streaming: 'Disponible en streaming :', durationUnknown: 'Durée inconnue', budget: 'Budget', revenue: 'Revenus', today: 'Aujourd’hui', yearsOld: 'an | ans', upcomingShort: 'À venir', readMore: 'Lire la suite', readLess: 'Moins', asCharacter: 'en tant que',
      explore: 'Explorer le catalogue', score: 'Score d’évaluation', tmdb: 'TMDB',
      history: 'Historique de visionnage', addHistory: 'Ajouter un visionnage',
      share: 'Partager', linkCopied: 'Lien copié !', backToTop: 'Retour en haut',
      previous: 'Précédent', next: 'Suivant', refresh: 'Actualiser', save: 'Enregistrer', copy: 'Copier'
    },
    header: {
      menu: 'Menu de navigation',
      search: 'Rechercher', searchPlaceholder: 'Inception, Stranger Things, Christopher Nolan, ...',
      searchPlaceholderHoliday: 'Maman j’ai raté l’avion, Love Actually, Klaus, Le Grinch, ...',
      profile: 'Mon Profil', library: 'Ma Bibliothèque', explore: 'Explorer', calendar: 'Calendrier', logout: 'Déconnexion', login: 'Se connecter',
      logoutQuestion: 'Êtes-vous sûr de vouloir vous déconnecter ?', typeMovie: 'Film', typeSeries: 'Série', typePerson: 'Personne',
      recentSearches: 'Recherches récentes', clearHistory: 'Tout effacer'
    },
    explore: {
      subtitle: 'Filtrez par genre, année, note ou plateforme de streaming',
      genre: 'Genre', year: 'Année', minRating: 'Note min.', provider: 'Plateforme', sortBy: 'Trier par',
      sortPopular: 'Popularité', sortRating: 'Mieux notés', sortNewest: 'Plus récents', reset: 'Réinitialiser', loadMore: 'Charger plus'
    },
    search: { people: 'Personnes' },
    footer: {
      tagline: 'Suivez vos films et séries, notez vos coups de cœur, explorez les sagas, suivez vos artistes favoris et ne manquez aucune sortie.',
      navigation: 'Navigation', info: 'Informations',
      home: 'Accueil', library: 'Ma Bibliothèque', profile: 'Mon Profil', legal: 'Mentions légales', privacy: 'Confidentialité',
      tmdbNotice: 'Ce produit utilise l’API TMDB mais n’est ni approuvé ni certifié par TMDB.', rights: 'Tous droits réservés.',
      holidayGreeting: 'Bonnes fêtes de fin d’année sur MyMovies',
      createdByPrefix: 'Site créé et maintenu par',
      moreProjectsPrefix: 'Plus de projets sur'
    },
    auth: {
      login: 'Connexion', register: 'Inscription', username: 'Nom d’utilisateur', email: 'Email', password: 'Mot de passe',
      submitLogin: 'Se connecter', submitRegister: 'S’inscrire', switchToRegister: 'Pas de compte ? Créer un compte',
      switchToLogin: 'Déjà un compte ? Se connecter', authError: 'Erreur d’authentification', emailRequired: 'Email requis',
      emailInvalid: 'L’email doit être valide', passwordRequired: 'Mot de passe requis', passwordLength: 'Le mot de passe doit contenir au moins 6 caractères',
      emailAndPasswordRequired: 'L’email et le mot de passe sont requis.', usernameRequired: 'Le nom d’utilisateur est requis pour l’inscription.', mustLogin: 'Vous devez être connecté pour effectuer cette action.',
      invalidEmail: 'L’adresse email n’est pas valide.', networkError: 'Impossible de joindre le serveur. Vérifiez votre connexion internet.', generic: 'Une erreur est survenue. Veuillez réessayer plus tard.',
      requiredField: 'Ce champ est requis.', forgotPassword: 'Mot de passe oublié',
      forgotPasswordTitle: 'Réinitialisation du mot de passe', forgotPasswordInstructions: 'Entrez votre adresse email pour recevoir un lien de réinitialisation du mot de passe.', sendResetLink: 'Envoyer le lien de réinitialisation', backToLogin: 'Retour à la connexion',
      resetLinkSent: 'Lien de réinitialisation envoyé. Veuillez vérifier votre email.', resetPasswordTitle: 'Réinitialiser le mot de passe', newPassword: 'Nouveau mot de passe', confirmPassword: 'Confirmer le nouveau mot de passe', submitReset: 'Réinitialiser le mot de passe', passwordsDoNotMatch: 'Les mots de passe ne correspondent pas.', passwordResetSuccess: 'Mot de passe réinitialisé avec succès ! Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.', invalidToken: 'Le lien de réinitialisation est invalide ou expiré.', redirectingToLogin: 'Redirection vers la page de connexion...',
      showcaseEyebrow: 'Votre compagnon cinéma & séries',
      showcaseTitle: 'Suivez chaque film, chaque épisode, sans rien manquer.',
      showcaseSubtitle: 'Centralisez votre bibliothèque, vos notes, vos artistes favoris et votre agenda de sorties sur tous vos appareils.',
      highlightTrackTitle: 'Bibliothèque & épisodes synchronisés',
      highlightTrackDesc: 'Suivez vos films, séries, épisodes vus et revisionnages depuis n’importe quel appareil.',
      highlightCalendarTitle: 'Calendrier & alertes de sorties',
      highlightCalendarDesc: 'Ne manquez aucune sortie de votre liste ni aucun nouvel épisode de vos séries suivies.',
      highlightStatsTitle: 'Statistiques & notes personnelles',
      highlightStatsDesc: 'Visualisez votre temps de visionnage, la répartition de vos notes et votre activité mensuelle.',
      welcomeBack: 'Bon retour parmi nous',
      welcomeBackSubtitle: 'Connectez-vous pour retrouver votre bibliothèque et vos suivis.',
      createAccountTitle: 'Créer un compte',
      createAccountSubtitle: 'Rejoignez MyMovies gratuitement et commencez votre suivi.',
      confirmPasswordShort: 'Confirmer le mot de passe',
      strengthWeak: 'Faible', strengthFair: 'Moyen', strengthGood: 'Bon', strengthStrong: 'Fort',
      strengthMinChars: '6 caractères minimum requis',
      strengthTip: 'Ajoutez majuscules, chiffres ou symboles',
      checkInboxTitle: 'Vérifiez votre boîte mail',
      tryAnotherEmail: 'Utiliser une autre adresse email',
      resetPasswordSubtitle: 'Choisissez un nouveau mot de passe sécurisé pour votre compte.',
      passwordResetSuccessTitle: 'Mot de passe mis à jour',
      redirectingIn: 'Redirection automatique dans {seconds}s…',
      requestNewLink: 'Demander un nouveau lien',
      loginRequiredTitle: 'Connexion requise',
      createAccountAction: 'Créer un compte',
      displayName: 'Nom affiché',
      uniqueUsername: 'Nom d’utilisateur',
      handleInvalid: '3 à 30 caractères (lettres minuscules, chiffres, - ou _)',
      handleTaken: 'Ce nom d’utilisateur est déjà pris',
      handleAvailable: 'Nom d’utilisateur disponible',
      handleHint: 'Unique, utilisé pour trouver votre profil et vos amis (modifiable 1 fois/mois)'
    },
    home: {
      featured: 'À la une', recommended: 'Recommandé pour vous', general: 'Général', trending: 'Tendances du jour', popular: 'Populaires', theaters: 'En salles', upcoming: 'Bientôt', followUp: 'Votre suivi',
      releasedRecently: 'Films sortis depuis 40 jours', added: 'Ajouter à ma liste', details: 'Détails',
      watched: 'Vu', watching: 'En cours', toWatch: 'À voir', film: 'Film',
      newEpisodes: 'Nouveaux épisodes', newEpisode: 'Nouvel épisode', newSeason: 'Nouvelle saison', resumeWatching: 'Reprendre (En cours)',
      christmasSpecial: 'Spécial Noël',
      annualRecapBanner: 'Regardez et partagez votre bilan {year}',
      annualRecapSubtitle: 'Temps de visionnage, coups de cœur, graphiques et carte prête à partager',
      annualRecapAction: 'Voir mon bilan'
    },
    library: {
      title: 'Ma Bibliothèque', all: 'Général', movies: 'Films', series: 'Séries', artists: 'Artistes', sagas: 'Sagas', allStatus: 'Tous',
      dateWatched: 'Date de visionnage', recentActivity: 'Activité récente', dateAdded: 'Date d’ajout',
      ratingDesc: 'Note (décroissante)', ratingAsc: 'Note (croissante)', alphabetical: 'Alphabétique (A-Z)',
      longAgo: 'Il y a longtemps', emptyTitle: 'Aucun résultat', emptyDescription: 'Modifiez vos filtres ou ajoutez de nouvelles œuvres à votre bibliothèque.',
      filterArtists: 'Rechercher un artiste...', removeArtistFavorite: 'Retirer des favoris',
      emptyArtistsTitle: 'Aucun artiste en favori', emptyArtistsDescription: 'Ajoutez vos acteurs et réalisateurs préférés en favoris depuis leur fiche pour les retrouver ici et suivre leurs prochaines sorties.'
    },
    media: {
      trailer: 'Bande-annonce', rateMovie: 'Noter ce film', rateSeries: 'Noter cette série', yourRating: 'Votre note',
      add: 'Ajouter à ma liste', remove: 'Retirer de ma liste', released: 'Sorti', upcoming: 'À venir',
      showOn: 'Diffusé sur :', creators: 'Créateurs', creator: 'Créateur', seasons: 'saison | saisons', seasonsPlural: 'saisons',
      episodes: 'épisode | épisodes', episodeShort: 'ép.', watchedOn: 'Vu le', finishedOn: 'Terminée le', finishedLongAgo: 'Terminée il y a longtemps',
      deleteMovie: 'Supprimer le film de votre liste', deleteSeries: 'Supprimer la série', deleteQuestionMovie: 'Êtes-vous sûr de vouloir supprimer ce film ?',
      deleteQuestionSeries: 'Êtes-vous sûr de vouloir supprimer cette série ?', deleteAccount: 'Supprimer mon compte',
      deleteAccountQuestion: 'Êtes-vous sûr de vouloir supprimer votre compte ? Cette action est irréversible.',
      reviewMovie: 'Votre avis sur le film...', reviewSeries: 'Votre avis sur la série...', defaultReview: 'Écrivez ce que vous voulez retenir...', commentLength: 'Le commentaire ne doit pas dépasser 500 caractères.', authRateMovie: 'Connectez-vous pour noter ce film.',
      authRateSeries: 'Connectez-vous pour noter cette série.', nextEpisode: 'Prochain épisode à venir', lastEpisode: 'Dernier épisode diffusé',
      broadcast: 'Diffusion', cast: 'Têtes d’affiche', fullCastTitle: 'Distribution complète', viewFullCast: 'Tout voir', searchCastPlaceholder: 'Rechercher un acteur, un rôle ou un poste...', showMoreCast: 'Afficher plus ({count} restants)', similar: 'Les spectateurs ont aussi aimé', knownFor: 'Connu(e) pour', filmography: 'Filmographie', changeDate: 'Changer la date', deleteFromList: 'Supprimer de la liste', watchedLongAgo: 'Vu il y a longtemps', sessionExpired: 'Votre session a expiré. Veuillez vous reconnecter.', production: 'En production', returningSeries: 'En cours de production', ended: 'Terminée', canceled: 'Annulée',
      watchHistory: 'Historique de visionnage', addWatchHistory: 'Ajouter un visionnage', editWatchHistory: 'Modifier le visionnage', noHistory: 'Aucun historique disponible.', firstWatch: 'Premier visionnage', watchDate: 'Date du visionnage', deleteHistoryTitle: 'Supprimer le visionnage', deleteHistoryQuestion: 'Êtes-vous sûr de vouloir supprimer ce visionnage de votre historique ?',
      watchings: 'visionnage | visionnages',
      tabs: { overview: 'Aperçu', cast: 'Distribution', gallery: 'Vidéos et images', similar: 'Similaires' },
      saga: 'Saga', currentWork: 'Œuvre actuelle', showMore: 'Voir plus', showLess: 'Voir moins',
      direction: 'Réalisation', screenplay: 'Scénario', creation: 'Création', duration: 'Durée', episodeDuration: 'Durée / épisode',
      releaseDate: 'Sortie', classification: 'Classification', tmdbRating: 'Note TMDB', statusLabel: 'Statut',
      votes: 'vote | votes', minutes: 'minute | minutes', tmdbAttribution: 'Les infos et les dates viennent de la base publique TMDB. Il peut y avoir des erreurs.',
      videos: 'Vidéos', backdrops: 'Fonds d’écran', posters: 'Affiches',
      originalTitle: 'Titre original', spokenLanguages: 'Langues parlées', productionCountries: 'Pays de production',
      productionInfo: 'Informations de production', productionCompanies: 'Sociétés de production',
      christmasMovie: 'Film de Noël', christmasSeries: 'Série de Noël'
    },
    profile: {
      profile: 'Profil', settings: 'Paramètres', memberSince: 'Membre depuis le', lastLogin: 'Dernière connexion le',
      changeUsername: 'Changer le pseudo', changeEmail: 'Changer l’adresse mail', changePassword: 'Changer le mot de passe',
      deleteAccount: 'Supprimer le compte', editUsername: 'Modifier le pseudo', editEmail: 'Modifier l’email', editPassword: 'Modifier le mot de passe',
      newUsername: 'Nouveau pseudo', newEmail: 'Nouvel email', oldPassword: 'Ancien mot de passe', newPassword: 'Nouveau mot de passe',
      confirmPassword: 'Confirmer le nouveau mot de passe', enterUsername: 'Veuillez entrer un pseudo.', enterEmail: 'Veuillez entrer une adresse email.',
      emailUpdated: 'Email mis à jour avec succès !', passwordUpdated: 'Mot de passe modifié avec succès !', fillAll: 'Veuillez remplir tous les champs.',
      passwordsMismatch: 'Les nouveaux mots de passe ne correspondent pas.', newPasswordLength: 'Le nouveau mot de passe doit contenir au moins 6 caractères.',
      updateError: 'Une erreur est survenue lors de la mise à jour.', currentPasswordError: 'L’ancien mot de passe est incorrect.',
      changePasswordError: 'Erreur lors du changement de mot de passe.', languageHelp: 'Choisissez la langue de l’application. En mode automatique, celle de votre appareil est utilisée.', themeHelp: 'Choisissez l’apparence de l’application. En mode appareil, le thème de votre appareil est utilisé.',
      showMyWatchlist: 'Afficher la section "Votre suivi" sur la page d\'accueil',
      accountSecurity: 'Compte & Sécurité', editBtn: 'Modifier', dangerZone: 'Zone de danger',
      statsTitle: 'Statistiques de visionnage', statsThisMonth: 'Ce mois-ci', statsThisYear: 'Cette année',
      statsMoviesWatched: 'Film vu | Films vus', statsSeriesWatched: 'Série vue | Séries vues', statsWatchTime: 'Temps de visionnage', statsAvgRating: 'Note moyenne',
      holidayBadge: 'Joyeuses fêtes',
      favoriteArtists: 'Artistes favoris', viewAllArtists: 'Voir tout', noFavoriteArtists: 'Aucun artiste en favori pour le moment. Ajoutez des acteurs ou réalisateurs depuis leur fiche pour les retrouver ici.',
      chartMonthlyTitle: 'Visionnages par mois', chartLast12Months: '12 derniers mois', chartNoMonthlyData: 'Aucun visionnage daté sur les 12 derniers mois.',
      chartRatingsTitle: 'Répartition des notes', chartNoRatingsData: 'Notez vos films et séries pour voir votre distribution.',
      chartMediaSplit: 'Films vs Séries', chartStatusSplit: 'Répartition par statut',
      chartGenresTitle: 'Genres préférés', chartDirectorsTitle: 'Réalisateurs & créateurs préférés',
      insightsEmpty: 'Marquez des films et séries comme « Vu » pour découvrir vos tendances.',
      worksWatched: 'œuvre vue | œuvres vues'
    },
    calendar: {
      title: 'Calendrier des sorties',
      subtitle: 'Prochaines sorties de votre bibliothèque, épisodes de vos séries suivies et projets de vos artistes favoris.',
      tomorrow: 'Demain',
      seriesAndEpisodes: 'Séries & Épisodes',
      favoriteArtists: 'Artistes favoris',
      gridView: 'Vue mensuelle',
      listView: 'Vue liste',
      emptyMonthTitle: 'Aucune sortie prévue ce mois-ci',
      emptyAllTitle: 'Aucune sortie prévue prochainement',
      emptyMonthDesc: 'Ajoutez des films « À voir », suivez des séries en cours ou mettez vos artistes préférés en favoris pour remplir votre agenda.',
      jumpNextEvent: 'Aller au prochain événement',
      showPastMonths: 'Mois précédents',
      hidePastMonths: 'Masquer mois précédents'
    },
    settings: {
      subtitle: 'Personnalisez l’apparence, la langue, les alertes et la sécurité de votre compte.',
      appearanceLanguage: 'Apparence & Langue',
      experience: 'Affichage & Alertes',
      browserAlertsDesc: 'Recevez une notification sur cet appareil lors d’une nouvelle sortie ou d’un nouvel épisode.',
      deleteTypeConfirm: 'Pour confirmer la suppression définitive, tapez exactement :',
      holidayLabel: 'Thèmes',
      holidayAuto: 'Auto',
      holidayChristmas: 'Noël',
      holidayOff: 'Aucun',
      holidayHelp: 'En mode Auto, les thèmes saisonniers s’activent automatiquement (Noël du 1er déc. au 10 janv.).',
      accountIdentity: 'Compte & Identité',
      editDisplayName: 'Modifier le nom affiché',
      editUniqueUsername: 'Modifier le nom d’utilisateur',
      displayNameUpdated: 'Nom affiché mis à jour !',
      usernameUpdated: 'Nom d’utilisateur mis à jour !',
      usernameRateLimitHint: 'Modifiable 1 fois par mois maximum · utilisé pour trouver votre profil.',
      usernameCooldown: 'Prochaine modification possible le {date}.',
      publicProfileTitle: 'Confidentialité & Profil public',
      publicProfileSubtitle: 'Choisissez qui peut consulter votre page profil.',
      publicProfileToggle: 'Rendre mon profil public',
      publicProfileToggleHelp: 'Si désactivé, seuls vous et vos amis acceptés pouvez voir votre profil.',
      profileCodeLabel: 'Votre nom d’utilisateur',
      profileCodeHelp: '3 à 30 caractères (lettres minuscules, chiffres, - ou _).',
      publicProfileSaved: 'Paramètres enregistrés.',
      viewPublicProfile: 'Voir mon profil public'
    },
    episodes: { seasons: 'Saisons', seasonFinale: 'Final de saison', seasonPremiere: 'Début de saison', midSeason: 'Mi-saison', seriesFinale: 'Final de la série', pilot: 'Pilote', noOverview: 'Aucun résumé disponible pour cet épisode.', markSeasonWatched: 'Tout marquer vu', unmarkSeason: 'Tout décocher', watchedLatestEpisode: 'J’ai vu le dernier épisode', notReleasedYet: 'Épisode non sorti' },
    recommendations: { because: 'Parce que vous avez aimé' },
    person: {
      personalInfo: 'Infos personnelles', job: 'Métier', gender: 'Sexe', birth: 'Naissance', death: 'Décès', birthPlace: 'Lieu de naissance',
      noBiography: 'Aucune biographie n’est disponible pour le moment.', female: 'Femme', male: 'Homme', nonBinary: 'Non-binaire', unspecified: 'Non spécifié',
      acting: 'Interprétation', crew: 'Équipe', director: 'Réalisateur', actor: 'Acteur / Actrice', writer: 'Scénariste', producer: 'Producteur',
      directedCount: 'réalisation | réalisations', actedCount: 'rôle | rôles', filterFilmography: 'Filtrer par titre ou rôle...',
      addFavorite: 'Ajouter aux favoris', favorited: 'En favori'
    },
    notifications: {
      title: 'Notifications', empty: 'Aucune notification pour le moment.', markAllRead: 'Tout lire', clearAll: 'Tout effacer', deleteOne: 'Supprimer',
      workReleased: 'Sorti !', favRelease: 'Sortie favori', favUpcoming: 'Bientôt (favori)', mediaUpdate: 'Mise à jour',
      friendRequest: 'Demande d’ami', friendAccepted: 'Nouvel ami',
      friendRequestText: '{handle} souhaite vous ajouter en ami',
      friendAcceptedText: '{handle} a accepté votre demande d’ami',
      browserAlerts: 'Alertes navigateur', enable: 'Activer', enabled: 'Activées'
    },
    legal: {
      title: 'Mentions légales', legalInfo: 'Informations légales', websiteName: 'Nom du site web', owner: 'Propriétaire / Éditeur', contact: 'Contact',
      hosting: 'Hébergement', frontendHosting: 'Hébergement de l’interface (Frontend)', backendHosting: 'Hébergement de l’API et de la base de données (Backend)',
      backendText: 'L’infrastructure backend (Spring Boot) et la base de données PostgreSQL sont hébergées sur Oracle Cloud Infrastructure (Oracle Free Tier).',
      domain: 'Nom de domaine', domainText: 'Le nom de domaine "mymovies.charlesmassuard.com" est enregistré auprès d’OVHcloud.', intellectual: 'Propriété intellectuelle et API tierces', movieDatabase: 'Base de données cinématographique',
      intellectualText: 'L’ensemble de ce site relève de la législation française et internationale sur le droit d’auteur et la propriété intellectuelle.',
      tmdbText: 'Ce produit utilise l’API TMDB (The Movie Database) pour récupérer les métadonnées, affiches et images relatives aux films, séries et personnalités du cinéma. MyMovies n’est ni approuvé ni certifié par TMDB. Toutes les images, titres et informations appartiennent à leurs propriétaires respectifs et à TMDB.',
      liability: 'Limites de responsabilité', liabilityText: 'Charles MASSUARD s’efforce d’assurer au mieux de ses possibilités l’exactitude des informations. Toutefois, MyMovies dépend de l’API externe TMDB et ne peut garantir l’exactitude absolue ou l’exhaustivité des données cinématographiques affichées.'
    },
    privacy: {
      title: 'Politique de confidentialité', intro: 'Introduction', introText: 'La présente Politique de Confidentialité décrit la manière dont MyMovies collecte, utilise et protège vos informations personnelles sur mymovies.charlesmassuard.com. Nous nous engageons à respecter le Règlement Général sur la Protection des Données (RGPD).',
      collected: 'Données que nous collectons', collectedText: 'Nous collectons les données suivantes et les stockons dans notre base de données sécurisée (PostgreSQL) :', identity: 'Données d’identification', identityText: 'Nom d’utilisateur, adresse e-mail, mot de passe (strictement chiffré et illisible).', movieData: 'Données relatives à votre bibliothèque', movieDataText: 'Vos films et séries suivis (statut, notes, commentaires, dates et historiques de revisionnages), votre progression d’épisodes vus, vos personnalités favorites (acteurs, réalisateurs), ainsi que l’état de lecture ou de suppression de vos notifications.', technical: 'Données techniques', technicalText: 'Adresse IP, type de navigateur pour la sécurisation de l’API.',
      thirdParty: 'Services tiers (TMDB, OVHcloud, YouTube)', thirdPartyText: 'MyMovies utilise l’API de The Movie Database (TMDB) pour afficher le catalogue de films, séries et personnalités. Les requêtes vers TMDB transitent par notre serveur backend : aucune donnée personnelle (e-mail, mot de passe, nom ou adresse IP) n’est transmise à TMDB. Les e-mails de réinitialisation de mot de passe sont envoyés via le serveur SMTP sécurisé d’OVHcloud. Enfin, la lecture d’une bande-annonce intègre un lecteur YouTube (Google) uniquement lorsque vous ouvrez manuellement une vidéo.',
      usage: 'Comment nous utilisons vos données', usageIntro: 'Nous utilisons les données collectées exclusivement pour :', usageAccount: 'Gérer votre compte utilisateur (inscription, connexion).', usagePreferences: 'Sauvegarder et restituer vos préférences cinématographiques de manière persistante via notre API backend Spring Boot.', usageSecurity: 'Garantir la sécurité de vos sessions (ex : authentification par token).',
      storage: 'Stockage et sécurité des données', storageText: 'Vos données sont stockées sur les serveurs de notre backend, géré par l’API MyMovies. Nous mettons en œuvre des mesures avancées (Spring Security, hachage des mots de passe) pour protéger vos données contre l’accès non autorisé. Les communications avec notre serveur se font via HTTPS.', cookies: 'Stockage local, PWA et sessions', cookiesText: 'MyMovies n’utilise aucun cookie publicitaire ni traceur tiers. L’application utilise exclusivement le stockage local de votre navigateur (localStorage) pour conserver vos jetons d’authentification (JWT d’accès et de rafraîchissement), vos préférences (langue, thème, affichage du suivi) et vos recherches récentes, ainsi qu’un Service Worker (PWA) pour la mise en cache technique de l’interface.', rights: 'Vos droits (RGPD)', rightsIntro: 'Vous disposez des droits suivants concernant vos données personnelles :', access: 'Droit d’accès et portabilité', accessText: 'Demander une copie des données de votre compte.', correction: 'Droit de rectification', correctionText: 'Corriger toute information inexacte.', deletion: 'Droit à l’effacement', deletionText: 'Supprimer définitivement votre compte et l’ensemble de vos données directement depuis la page Paramètres, ou sur simple demande par e-mail.', contactText: 'Pour exercer ces droits, veuillez nous contacter à charles{\'@\'}charlesmassuard.com.'
    },
    notFound: {
      eyebrow: 'Erreur 404',
      title: 'Scène coupée au montage',
      text: 'La page ou l’œuvre que vous recherchez est introuvable ou a été déplacée.',
      holidayTitle: 'Ce film s’est perdu dans la neige…',
      holidayText: 'Impossible de retrouver cette bobine sous les flocons. Retournez bien au chaud sur l’accueil ou explorez le catalogue.',
      home: 'Retour à l’accueil',
      explore: 'Explorer le catalogue',
      back: 'Page précédente'
    },
    share: {
      shareMyStats: 'Partager mes stats',
      shareMyTop: 'Partager mon top',
      statsModalTitle: 'Partager mon récap MyMovies',
      topModalTitle: 'Partager mon Top 10',
      mediaModalTitle: 'Partager cette œuvre',
      previewAlt: 'Aperçu de la carte à partager',
      formatLabel: 'Format',
      periodLabel: 'Période',
      topCategoryLabel: 'Classement',
      styleLabel: 'Style visuel',
      periodAll: 'Depuis toujours',
      periodAllBadge: 'Bilan global',
      recapLabel: 'Bilan',
      themeBackdrop: 'Affiche',
      includeComment: 'Afficher mon commentaire',
      includeDate: 'Afficher la date de visionnage',
      shareImage: 'Partager l’image',
      downloadPng: 'Télécharger en PNG',
      copyImage: 'Copier l’image',
      imageCopied: 'Image copiée !',
      copyLink: 'Copier le lien',
      statsHeadlineUser: 'Le récap de {pseudo}',
      statsHeadlineDefault: 'Mon récap MyMovies',
      topHeadlineGlobalUser: 'Mon Top 10',
      topHeadlineMoviesUser: 'Mon Top 10 films',
      topHeadlineSeriesUser: 'Mon Top 10 séries',
      topWorksTitle: 'Mes coups de cœur',
      myTopThree: 'Mon Top 3',
      chooseTopWorks: 'Choisir les 3 affiches',
      topArtistLabel: 'Artiste le plus vu',
      worksCount: 'œuvre | œuvres',
      ratedBy: 'Note de {pseudo}',
      sharedBy: 'Partagé par {pseudo}',
      averageAcrossWatches: 'Moyenne sur {count} visionnages',
      highRatingTitle: 'Coup de cœur !',
      highRatingSubtitle: 'Partagez votre note en image',
      myStatus: 'Mon suivi',
      footerTagline: 'Suivez vos films & séries'
    },
    topTen: {
      title: 'Mes Top 10',
      global: 'Global',
      movies: 'Films',
      series: 'Séries',
      globalShareHint: 'Les 3 premiers de votre Top Global apparaissent sur votre bilan global à partager.',
      createBtn: 'Créer mon Top 10',
      editTitle: 'Modifier mon Top 10 · {category}',
      yourRanking: 'Votre classement',
      editorEmptyHint: 'Ajoutez jusqu’à 10 œuvres depuis votre bibliothèque ou le catalogue, puis classez-les par glisser-déposer ou avec les flèches.',
      addTitle: 'Ajouter une œuvre',
      fromLibrary: 'Bibliothèque',
      searchCatalog: 'Catalogue',
      filterLibraryPlaceholder: 'Filtrer ma bibliothèque...',
      searchCatalogPlaceholder: 'Rechercher un film ou une série...',
      searchHint: 'Tapez au moins 2 caractères pour rechercher dans le catalogue TMDB.',
      added: 'Ajouté',
      moveUp: 'Monter',
      moveDown: 'Descendre',
      emptyTitle: 'Aucun classement pour le moment',
      emptyDesc: 'Composez votre Top 10 personnel de films, séries ou global pour garder vos incontournables à portée de main.'
    },
    sagas: {
      title: 'Sagas entamées',
      summary: '{inProgress} en cours · {completed} terminée(s)',
      viewAll: 'Voir tout',
      filterAll: 'Toutes',
      filterInProgress: 'En cours',
      filterCompleted: 'Terminées',
      watchedUnit: 'vus',
      completedBadge: 'Terminée',
      upcoming: 'à venir',
      upNext: 'À suivre',
      allWatched: 'Tous les films sortis sont vus !',
      showParts: 'Voir les {count} films',
      hideParts: 'Masquer les films',
      soon: 'Bientôt',
      emptyTitle: 'Aucune saga entamée pour le moment',
      emptySubtitle: 'Dès que vous regardez au moins un film appartenant à une saga, votre progression apparaîtra ici.',
      emptyFilter: 'Aucune saga dans cette catégorie.'
    },
    friends: {
      title: 'Amis',
      subtitle: 'Comparez vos goûts et voyez les notes de vos amis sur chaque fiche.',
      pendingBadge: 'en attente',
      myCode: 'Mon code',
      managePublicProfile: 'Gérer mon profil public',
      searchPlaceholder: 'Rechercher ou ajouter par nom d’utilisateur...',
      addBtn: 'Ajouter',
      addFriend: 'Ajouter en ami',
      nowFriends: 'Vous êtes maintenant amis !',
      requestSent: 'Demande d’ami envoyée !',
      requestError: 'Utilisateur introuvable ou demande impossible.',
      actionError: 'Une erreur est survenue.',
      accept: 'Accepter',
      decline: 'Refuser',
      sent: 'Demande envoyée',
      alreadyFriends: 'Amis',
      incomingTitle: 'Demandes reçues',
      outgoingTitle: 'Invitations envoyées',
      common: 'en commun',
      affinity: 'd’affinité',
      noCommonYet: 'Pas encore de notes en commun',
      remove: 'Retirer',
      removeConfirmTitle: 'Retirer cet ami ?',
      removeConfirmText: 'Voulez-vous vraiment retirer {name} de votre liste d’amis ?',
      emptyTitle: 'Aucun ami pour le moment',
      emptySubtitle: 'Ajoutez vos amis grâce à leur nom d’utilisateur pour voir leurs notes sur chaque fiche.',
      mediaRatingsTitle: 'Avis de vos amis'
    },
    publicProfile: {
      notFoundTitle: 'Profil introuvable ou privé',
      notFoundSubtitle: 'Ce profil n’existe pas ou son propriétaire a choisi de le garder privé.',
      backHome: 'Retour à l’accueil',
      ownerPrivateNotice: 'Votre profil est actuellement privé : seuls vous et vos amis pouvez le consulter.',
      openSettings: 'Paramètres',
      youBadge: 'Votre profil',
      memberSince: 'Membre depuis le {date}',
      compatibility: '{score}% d’affinité · {count} en commun',
      copyLink: 'Copier le lien',
      linkCopied: 'Lien copié !',
      topTenTitle: 'Top 10',
      emptyTopCategory: 'Aucun classement dans cette catégorie.',
      ratedWorks: 'œuvres notées',
      recentRatings: 'Notes récentes'
    },
    errors: { generic: 'Une erreur est survenue', load: 'Impossible de charger les données.' },
    maintenance: { title: 'De retour très vite !', message: 'MyMovies est actuellement en cours de maintenance. Nous mettons à jour notre infrastructure pour vous offrir une expérience encore plus fluide et de nouvelles fonctionnalités. Merci de votre patience !', checkStatus: 'Vérifier le statut' }
  },
  en: {
    language: { auto: 'Automatic', french: 'French', english: 'English', label: 'Language' },
    theme: { system: 'Device', light: 'Light', dark: 'Dark', label: 'Theme' },
    common: {
      cancel: 'Cancel', confirm: 'Confirm', validate: 'Save', delete: 'Delete', close: 'Close', loading: 'Loading...', error: 'An error occurred', retry: 'Retry',
      movie: 'Movie', series: 'Series', movies: 'Movies', seriesPlural: 'Series', rating: 'Rating', notRated: 'Not rated', unknownDate: 'Unknown date', noDescription: 'No description available', noResults: 'No results', noData: 'No data available', watch: 'To watch', watching: 'Watching', watched: 'Watched', dropped: 'Dropped', details: 'Details', synopsis: 'Synopsis', officialWebsite: 'Official website', streaming: 'Available to stream:', durationUnknown: 'Unknown duration', budget: 'Budget', revenue: 'Revenue', today: 'Today', yearsOld: 'year old | years old', upcomingShort: 'Coming soon', readMore: 'Read more', readLess: 'Show less', asCharacter: 'as', score: 'Rating score', tmdb: 'TMDB', explore: 'Explore the catalog',
      history: 'Watch history', addHistory: 'Add watch history', share: 'Share', linkCopied: 'Link copied!', backToTop: 'Back to top', previous: 'Previous', next: 'Next', refresh: 'Refresh', save: 'Save', copy: 'Copy'
    },
    header: { menu: 'Navigation menu', search: 'Search', searchPlaceholder: 'Inception, Stranger Things, Christopher Nolan, ...', searchPlaceholderHoliday: 'Home Alone, Love Actually, Klaus, The Grinch, ...', profile: 'My Profile', library: 'My Library', explore: 'Explore', calendar: 'Calendar', logout: 'Log out', login: 'Log in', logoutQuestion: 'Are you sure you want to log out?', typeMovie: 'Movie', typeSeries: 'Series', typePerson: 'Person', recentSearches: 'Recent searches', clearHistory: 'Clear all' },
    explore: { subtitle: 'Filter by genre, year, rating or streaming platform', genre: 'Genre', year: 'Year', minRating: 'Min rating', provider: 'Platform', sortBy: 'Sort by', sortPopular: 'Popularity', sortRating: 'Top rated', sortNewest: 'Newest', reset: 'Reset', loadMore: 'Load more' },
    search: { people: 'People' },
    footer: { tagline: 'Track your movies and series, rate your favorites, explore sagas, follow your favorite artists and never miss a release.', navigation: 'Navigation', info: 'Information', home: 'Home', library: 'My Library', profile: 'My Profile', legal: 'Legal notice', privacy: 'Privacy', tmdbNotice: 'This product uses the TMDB API but is not endorsed or certified by TMDB.', rights: 'All rights reserved.', holidayGreeting: 'Happy Holidays on MyMovies', createdByPrefix: 'Site created and maintained by', moreProjectsPrefix: 'More projects on' },
    auth: { login: 'Log in', register: 'Sign up', username: 'Username', email: 'Email', password: 'Password', submitLogin: 'Log in', submitRegister: 'Sign up', switchToRegister: 'No account? Create one', switchToLogin: 'Already have an account? Log in', authError: 'Authentication error', mustLogin: 'You must be logged in to perform this action.', emailRequired: 'Email is required', emailInvalid: 'Email must be valid', passwordRequired: 'Password is required', passwordLength: 'Password must contain at least 6 characters', emailAndPasswordRequired: 'Email and password are required.', usernameRequired: 'Username is required to sign up.', invalidEmail: 'Email address is not valid.', networkError: 'Unable to reach the server. Check your internet connection.', commentLength: 'Comments cannot exceed 500 characters.', generic: 'An error occurred. Please try again later.', requiredField: 'This field is required.', forgotPassword: 'Forgot password?', forgotPasswordTitle: 'Password Reset', forgotPasswordInstructions: 'Enter your email address to receive a password reset link.', sendResetLink: 'Send reset link', backToLogin: 'Back to login', resetLinkSent: 'Reset link sent. Please check your email.', resetPasswordTitle: 'Reset Password', newPassword: 'New password', confirmPassword: 'Confirm new password', submitReset: 'Reset password', passwordsDoNotMatch: 'Passwords do not match.', passwordResetSuccess: 'Password reset successfully! You can now log in with your new password.', invalidToken: 'The reset link is invalid or expired.', redirectingToLogin: 'Redirecting to login page...', showcaseEyebrow: 'Your movie & TV companion', showcaseTitle: 'Track every movie, every episode, never miss a release.', showcaseSubtitle: 'Keep your library, ratings, favorite artists and personal release calendar synced across all your devices.', highlightTrackTitle: 'Synced library & episodes', highlightTrackDesc: 'Track movies, series, watched episodes and rewatches from any device.', highlightCalendarTitle: 'Release calendar & alerts', highlightCalendarDesc: 'Never miss an upcoming release from your watchlist or a new episode.', highlightStatsTitle: 'Visual stats & ratings', highlightStatsDesc: 'Explore your watch time, score distribution and monthly activity.', welcomeBack: 'Welcome back', welcomeBackSubtitle: 'Sign in to access your library and tracked shows.', createAccountTitle: 'Create your account', createAccountSubtitle: 'Join MyMovies for free and start tracking.', confirmPasswordShort: 'Confirm password', strengthWeak: 'Weak', strengthFair: 'Fair', strengthGood: 'Good', strengthStrong: 'Strong', strengthMinChars: 'At least 6 characters required', strengthTip: 'Mix uppercase, numbers or symbols', checkInboxTitle: 'Check your inbox', tryAnotherEmail: 'Use another email address', resetPasswordSubtitle: 'Choose a strong new password for your account.', passwordResetSuccessTitle: 'Password updated', redirectingIn: 'Redirecting automatically in {seconds}s…', requestNewLink: 'Request a new link', loginRequiredTitle: 'Sign in required', createAccountAction: 'Create an account', displayName: 'Display name', uniqueUsername: 'Username', handleInvalid: '3 to 30 characters (lowercase letters, numbers, - or _)', handleTaken: 'This username is already taken', handleAvailable: 'Username available', handleHint: 'Unique handle used to find your profile and friends (editable once/month)' },
    home: { featured: 'Featured', recommended: 'Recommended for you', general: 'General', trending: 'Trending today', popular: 'Popular', theaters: 'In theaters', upcoming: 'Coming soon', followUp: 'Your watchlist', releasedRecently: 'Movies released in the last 40 days', added: 'Add to my list', details: 'Details', watched: 'Watched', watching: 'Watching', toWatch: 'To watch', film: 'Movie', newEpisodes: 'New episodes', newEpisode: 'New episode', newSeason: 'New season', resumeWatching: 'Resume (Watching)', christmasSpecial: 'Christmas Specials', annualRecapBanner: 'View and share your {year} recap', annualRecapSubtitle: 'Watch time, top picks, charts and a ready-to-share card', annualRecapAction: 'View my recap' },
    library: { title: 'My Library', all: 'General', movies: 'Movies', series: 'Series', artists: 'Artists', sagas: 'Sagas', allStatus: 'All', dateWatched: 'Watch date', recentActivity: 'Recent activity', dateAdded: 'Date added', ratingDesc: 'Rating (descending)', ratingAsc: 'Rating (ascending)', alphabetical: 'Alphabetical (A-Z)', longAgo: 'A long time ago', emptyTitle: 'No results', emptyDescription: 'Change your filters or add new titles to your library.', filterArtists: 'Filter artists...', removeArtistFavorite: 'Remove from favorites', emptyArtistsTitle: 'No favorite artists yet', emptyArtistsDescription: 'Favorite your preferred actors and directors from their profile page to keep track of them and their upcoming releases here.' },
    episodes: { seasons: 'Seasons', seasonFinale: 'Season finale', seasonPremiere: 'Season premiere', midSeason: 'Mid-season', seriesFinale: 'Series finale', pilot: 'Pilot', noOverview: 'No summary available for this episode.', markSeasonWatched: 'Mark all watched', unmarkSeason: 'Unmark all', watchedLatestEpisode: 'I watched the latest episode', notReleasedYet: 'Episode not released yet' },
    recommendations: { because: 'Because you liked' },
    media: { trailer: 'Trailer', rateMovie: 'Rate this movie', rateSeries: 'Rate this series', yourRating: 'Your rating', add: 'Add to my list', remove: 'Remove from my list', released: 'Released', upcoming: 'Coming soon', showOn: 'Available on:', creators: 'Creators', creator: 'Creator', seasons: 'season | seasons', seasonsPlural: 'seasons', episodes: 'episode | episodes', episodeShort: 'ep.', watchedOn: 'Watched on', finishedOn: 'Finished on', finishedLongAgo: 'Finished a long time ago', deleteMovie: 'Remove movie from your list', deleteSeries: 'Remove series from your list', deleteQuestionMovie: 'Are you sure you want to remove this movie?', deleteQuestionSeries: 'Are you sure you want to remove this series?', deleteAccount: 'Delete my account', deleteAccountQuestion: 'Are you sure you want to delete your account? This action cannot be undone.', reviewMovie: 'Your review of the movie...', reviewSeries: 'Your review of the series...', defaultReview: 'Write what you want to remember...', commentLength: 'Comments cannot exceed 500 characters.', authRateMovie: 'Log in to rate this movie.', authRateSeries: 'Log in to rate this series.', nextEpisode: 'Next episode', lastEpisode: 'Last episode aired', broadcast: 'Broadcast', cast: 'Top cast', fullCastTitle: 'Full cast & crew', viewFullCast: 'See all', searchCastPlaceholder: 'Search an actor, character or role...', showMoreCast: 'Show more ({count} remaining)', similar: 'Viewers also liked', knownFor: 'Known for', filmography: 'Filmography', changeDate: 'Change date', deleteFromList: 'Remove from list', watchedLongAgo: 'Watched a long time ago', sessionExpired: 'Your session has expired. Please log in again.', production: 'In production', returningSeries: 'Returning series', ended: 'Ended', canceled: 'Canceled', watchHistory: 'Watch history', addWatchHistory: 'Add a watch', editWatchHistory: 'Edit watch', noHistory: 'No history available.', firstWatch: 'First watch', watchDate: 'Watch date', deleteHistoryTitle: 'Delete history entry', deleteHistoryQuestion: 'Are you sure you want to delete this watch history entry?', watchings: 'watch | watches', tabs: { overview: 'Overview', cast: 'Cast', gallery: 'Videos & Images', similar: 'Similar' }, saga: 'Saga', currentWork: 'Current', showMore: 'Show more', showLess: 'Show less', direction: 'Director', screenplay: 'Screenplay', creation: 'Created by', duration: 'Runtime', episodeDuration: 'Episode runtime', releaseDate: 'Release date', classification: 'Rating', tmdbRating: 'TMDB Rating', statusLabel: 'Status', votes: 'vote | votes', minutes: 'minute | minutes', tmdbAttribution: 'Information and dates are sourced from the public TMDB database. Errors may occur.', videos: 'Videos', backdrops: 'Backdrops', posters: 'Posters', originalTitle: 'Original title', spokenLanguages: 'Spoken languages', productionCountries: 'Production countries', productionInfo: 'Production information', productionCompanies: 'Production companies', christmasMovie: 'Christmas movie', christmasSeries: 'Christmas series' }, 
    profile: { profile: 'Profile', settings: 'Settings', memberSince: 'Member since', lastLogin: 'Last login on', changeUsername: 'Change username', changeEmail: 'Change email address', changePassword: 'Change password', deleteAccount: 'Delete account', editUsername: 'Edit username', editEmail: 'Edit email', editPassword: 'Edit password', newUsername: 'New username', newEmail: 'New email', oldPassword: 'Current password', newPassword: 'New password', confirmPassword: 'Confirm new password', enterUsername: 'Please enter a username.', enterEmail: 'Please enter an email address.', emailUpdated: 'Email updated successfully!', passwordUpdated: 'Password changed successfully!', fillAll: 'Please fill in all fields.', passwordsMismatch: 'The new passwords do not match.', newPasswordLength: 'The new password must contain at least 6 characters.', updateError: 'An error occurred while updating.', currentPasswordError: 'The current password is incorrect.', changePasswordError: 'Error while changing the password.', languageHelp: 'Choose the application language. Automatic uses your device language.', themeHelp: 'Choose the application appearance. Device uses your device theme.', showMyWatchlist: 'Show the "Your watchlist" section on the home page', accountSecurity: 'Account & Security', editBtn: 'Edit', dangerZone: 'Danger zone', statsTitle: 'Watch statistics', statsThisMonth: 'This month', statsThisYear: 'This year', statsMoviesWatched: 'Movie watched | Movies watched', statsSeriesWatched: 'Series watched | Series watched', statsWatchTime: 'Watch time', statsAvgRating: 'Average rating', holidayBadge: 'Happy Holidays', favoriteArtists: 'Favorite artists', viewAllArtists: 'View all', noFavoriteArtists: 'No favorite artists yet. Favorite actors or directors from their page to see them here.', chartMonthlyTitle: 'Monthly watch activity', chartLast12Months: 'Last 12 months', chartNoMonthlyData: 'No dated watches over the last 12 months.', chartRatingsTitle: 'Rating distribution', chartNoRatingsData: 'Rate your movies and series to see your score breakdown.', chartMediaSplit: 'Movies vs Series', chartStatusSplit: 'Status breakdown', chartGenresTitle: 'Favorite genres', chartDirectorsTitle: 'Favorite directors & creators', insightsEmpty: 'Mark movies and series as watched to unlock your taste breakdown.', worksWatched: 'title watched | titles watched' },
    calendar: { title: 'Release calendar', subtitle: 'Upcoming releases from your library, episodes from tracked series and projects from your favorite artists.', tomorrow: 'Tomorrow', seriesAndEpisodes: 'Series & Episodes', favoriteArtists: 'Favorite artists', gridView: 'Month view', listView: 'List view', emptyMonthTitle: 'No releases scheduled this month', emptyAllTitle: 'No upcoming releases scheduled', emptyMonthDesc: 'Add upcoming movies to your watchlist, track ongoing series or favorite artists to populate your calendar.', jumpNextEvent: 'Jump to next event', showPastMonths: 'Past months', hidePastMonths: 'Hide past months' },
    settings: { subtitle: 'Customize appearance, language, alerts and account security.', appearanceLanguage: 'Appearance & Language', experience: 'Display & Alerts', browserAlertsDesc: 'Receive a notification on this device when a new release or episode drops.', deleteTypeConfirm: 'To confirm permanent deletion, type exactly:', holidayLabel: 'Themes', holidayAuto: 'Auto', holidayChristmas: 'Christmas', holidayOff: 'None', holidayHelp: 'In Auto mode, seasonal themes activate automatically (Christmas from Dec 1 to Jan 10).', accountIdentity: 'Account & Identity', editDisplayName: 'Edit display name', editUniqueUsername: 'Edit username', displayNameUpdated: 'Display name updated!', usernameUpdated: 'Username updated!', usernameRateLimitHint: 'Editable once per month max · used to find your profile.', usernameCooldown: 'Next change available on {date}.', publicProfileTitle: 'Privacy & Public profile', publicProfileSubtitle: 'Choose who can view your profile page.', publicProfileToggle: 'Make my profile public', publicProfileToggleHelp: 'When off, only you and your accepted friends can view your profile.', profileCodeLabel: 'Your username', profileCodeHelp: '3 to 30 characters (lowercase letters, numbers, - or _).', publicProfileSaved: 'Settings saved.', viewPublicProfile: 'View public profile' },
    person: { personalInfo: 'Personal information', job: 'Occupation', gender: 'Gender', birth: 'Birth', death: 'Death', birthPlace: 'Place of birth', noBiography: 'No biography is available at the moment.', female: 'Female', male: 'Male', nonBinary: 'Non-binary', unspecified: 'Not specified', acting: 'Acting', crew: 'Crew', director: 'Director', actor: 'Actor / Actress', writer: 'Writer', producer: 'Producer', directedCount: 'directed | directed', actedCount: 'role | roles', filterFilmography: 'Filter by title or role...', addFavorite: 'Add to favorites', favorited: 'Favorited' },
    notifications: { title: 'Notifications', empty: 'No notifications yet.', markAllRead: 'Mark all read', clearAll: 'Clear all', deleteOne: 'Dismiss', workReleased: 'Released!', favRelease: 'Favorite release', favUpcoming: 'Upcoming (favorite)', mediaUpdate: 'Update', friendRequest: 'Friend request', friendAccepted: 'New friend', friendRequestText: '{handle} wants to add you as a friend', friendAcceptedText: '{handle} accepted your friend request', browserAlerts: 'Browser alerts', enable: 'Enable', enabled: 'Enabled' },
    legal: { title: 'Legal notice', legalInfo: 'Legal information', websiteName: 'Website name', owner: 'Owner / Publisher', contact: 'Contact', hosting: 'Hosting', frontendHosting: 'Frontend hosting', backendHosting: 'API and database hosting', backendText: 'The Spring Boot backend infrastructure and PostgreSQL database are hosted on Oracle Cloud Infrastructure (Oracle Free Tier).', domain: 'Domain name', domainText: 'The domain name "mymovies.charlesmassuard.com" is registered with OVHcloud.', intellectual: 'Intellectual property and third-party APIs', movieDatabase: 'Movie & TV database', intellectualText: 'This website is governed by French and international copyright and intellectual property law.', tmdbText: 'This product uses the TMDB API (The Movie Database) to retrieve metadata, posters and images for movies, series and cast/crew personalities. MyMovies is not endorsed or certified by TMDB. All images, titles and metadata belong to their respective owners and TMDB.', liability: 'Limitation of liability', liabilityText: 'Charles MASSUARD makes every effort to ensure the accuracy of the information. However, MyMovies relies on the external TMDB API and cannot guarantee the absolute accuracy or completeness of the displayed movie data.' },
    privacy: { title: 'Privacy policy', intro: 'Introduction', introText: 'This Privacy Policy describes how MyMovies collects, uses and protects your personal information on mymovies.charlesmassuard.com. We are committed to complying with the General Data Protection Regulation (GDPR).', collected: 'Data we collect', collectedText: 'We collect the following data and store it in our secure database (PostgreSQL):', identity: 'Identification data', identityText: 'Username, email address, password (strictly encrypted and unreadable).', movieData: 'Library and activity data', movieDataText: 'Your tracked movies and series (status, ratings, reviews, watch dates and rewatch history), your watched episode progress, your favorite people (actors, directors), as well as the read/dismissed state of your notifications.', technical: 'Technical data', technicalText: 'IP address and browser type for API security.', thirdParty: 'Third-party services (TMDB, OVHcloud, YouTube)', thirdPartyText: 'MyMovies uses The Movie Database (TMDB) API to display the catalog of movies, series and personalities. Requests to TMDB are proxied through our backend server: no personal data (email, password, name or IP address) is transmitted to TMDB. Password reset emails are sent via OVHcloud’s secure SMTP server. Finally, playing a trailer embeds a YouTube (Google) player only when you manually open a video.', usage: 'How we use your data', usageIntro: 'We use the collected data exclusively to:', usageAccount: 'Manage your user account (sign-up and login).', usagePreferences: 'Persist and restore your movie preferences through our Spring Boot backend API.', usageSecurity: 'Ensure the security of your sessions (e.g. token authentication).', storage: 'Data storage and security', storageText: 'Your data is stored on our backend servers, managed by the MyMovies API. We use advanced measures (Spring Security and password hashing) to protect your data against unauthorized access. Communications with our server use HTTPS.', cookies: 'Local storage, PWA and sessions', cookiesText: 'MyMovies does not use any advertising cookies or third-party trackers. The application relies solely on your browser’s local storage (localStorage) to store authentication tokens (access and refresh JWTs), preferences (language, theme, watchlist visibility) and recent searches, along with a Service Worker (PWA) for technical interface caching.', rights: 'Your rights (GDPR)', rightsIntro: 'You have the following rights regarding your personal data:', access: 'Right of access and portability', accessText: 'Request a copy of your account data.', correction: 'Right to rectification', correctionText: 'Correct any inaccurate information.', deletion: 'Right to erasure', deletionText: 'Permanently delete your account and all associated data directly from the Settings page, or upon request by email.', contactText: 'To exercise these rights, contact us at charles{\'@\'}charlesmassuard.com.' },
    notFound: { eyebrow: 'Error 404', title: 'Left on the cutting room floor', text: 'The page or title you are looking for could not be found or has been moved.', holidayTitle: 'This movie got lost in the snow…', holidayText: 'We couldn’t find this reel under the snowflakes. Head back inside to the home page or explore the catalog.', home: 'Back to home', explore: 'Explore the catalog', back: 'Previous page' },
    share: { shareMyStats: 'Share my stats', shareMyTop: 'Share my top', statsModalTitle: 'Share my MyMovies recap', topModalTitle: 'Share my Top 10', mediaModalTitle: 'Share this title', previewAlt: 'Share card preview', formatLabel: 'Format', periodLabel: 'Timeframe', topCategoryLabel: 'Ranking', styleLabel: 'Visual style', periodAll: 'All time', periodAllBadge: 'All-time recap', recapLabel: 'Recap', themeBackdrop: 'Poster', includeComment: 'Show my review', includeDate: 'Show watch date', shareImage: 'Share image', downloadPng: 'Download PNG', copyImage: 'Copy image', imageCopied: 'Image copied!', copyLink: 'Copy link', statsHeadlineUser: '{pseudo}’s recap', statsHeadlineDefault: 'My MyMovies recap', topHeadlineGlobalUser: 'My Top 10', topHeadlineMoviesUser: 'My Top 10 Movies', topHeadlineSeriesUser: 'My Top 10 Series', topWorksTitle: 'Top favorites', myTopThree: 'My Top 3', chooseTopWorks: 'Pick 3 posters to feature', topArtistLabel: 'Most watched artist', worksCount: 'title | titles', ratedBy: '{pseudo}’s rating', sharedBy: 'Shared by {pseudo}', averageAcrossWatches: 'Average across {count} watches', highRatingTitle: 'Loved it!', highRatingSubtitle: 'Share your rating card', myStatus: 'My watchlist', footerTagline: 'Track your movies & series' },
    topTen: { title: 'My Top 10', global: 'Overall', movies: 'Movies', series: 'Series', globalShareHint: 'The top 3 of your Overall Top 10 are featured on your all-time shareable recap.', createBtn: 'Build my Top 10', editTitle: 'Edit my Top 10 · {category}', yourRanking: 'Your ranking', editorEmptyHint: 'Add up to 10 titles from your library or the catalog, then reorder them by drag & drop or using the arrows.', addTitle: 'Add a title', fromLibrary: 'Library', searchCatalog: 'Catalog', filterLibraryPlaceholder: 'Filter my library...', searchCatalogPlaceholder: 'Search a movie or series...', searchHint: 'Type at least 2 characters to search the TMDB catalog.', added: 'Added', moveUp: 'Move up', moveDown: 'Move down', emptyTitle: 'No ranking yet', emptyDesc: 'Curate your personal Top 10 overall, movies, or series to showcase your all-time favorites.' },
    sagas: { title: 'Started sagas', summary: '{inProgress} in progress · {completed} completed', viewAll: 'View all', filterAll: 'All', filterInProgress: 'In progress', filterCompleted: 'Completed', watchedUnit: 'watched', completedBadge: 'Completed', upcoming: 'upcoming', upNext: 'Up next', allWatched: 'All released movies watched!', showParts: 'Show {count} movies', hideParts: 'Hide movies', soon: 'Soon', emptyTitle: 'No sagas started yet', emptySubtitle: 'Watch at least one movie from a franchise and your progress will appear here.', emptyFilter: 'No sagas in this category.' },
    friends: { title: 'Friends', subtitle: 'Compare tastes and see your friends’ ratings right on movie & series pages.', pendingBadge: 'pending', myCode: 'My code', managePublicProfile: 'Manage public profile', searchPlaceholder: 'Search or add by username...', addBtn: 'Add', addFriend: 'Add friend', nowFriends: 'You are now friends!', requestSent: 'Friend request sent!', requestError: 'User not found or request failed.', actionError: 'An error occurred.', accept: 'Accept', decline: 'Decline', sent: 'Request sent', alreadyFriends: 'Friends', incomingTitle: 'Incoming requests', outgoingTitle: 'Sent invitations', common: 'in common', affinity: 'match', noCommonYet: 'No shared ratings yet', remove: 'Remove', removeConfirmTitle: 'Remove this friend?', removeConfirmText: 'Are you sure you want to remove {name} from your friends?', emptyTitle: 'No friends yet', emptySubtitle: 'Add friends using their username to see their ratings right on every title page.', mediaRatingsTitle: 'Friends’ reviews' },
    publicProfile: { notFoundTitle: 'Profile not found or private', notFoundSubtitle: 'This profile does not exist or its owner chose to keep it private.', backHome: 'Back to home', ownerPrivateNotice: 'Your profile is currently private: only you and your friends can view it.', openSettings: 'Settings', youBadge: 'Your profile', memberSince: 'Member since {date}', compatibility: '{score}% match · {count} in common', copyLink: 'Copy link', linkCopied: 'Link copied!', topTenTitle: 'Top 10', emptyTopCategory: 'No ranking in this category.', ratedWorks: 'rated titles', recentRatings: 'Recent ratings' },
    errors: { generic: 'An error occurred', load: 'Unable to load the data.' },
    maintenance: { title: 'Back soon!', message: 'MyMovies is currently undergoing maintenance. We are updating our infrastructure to provide you with an even smoother experience and new features. Thank you for your patience!', checkStatus: 'Check status' }
  }
}

export const languagePreference = () => getStoredPreference()

export const setLanguagePreference = (preference) => {
  const normalized = ['auto', ...supportedLocales].includes(preference) ? preference : 'auto'
  localStorage.setItem('mymovies-language', normalized)
  const locale = resolveLocale(normalized)
  i18n.global.locale.value = locale
  document.documentElement.lang = locale
  return locale
}

const i18n = createI18n({
  legacy: false,
  locale: resolveLocale(),
  fallbackLocale: 'fr',
  pluralRules: {
    fr: (choice) => (choice < 2 ? 0 : 1),
    en: (choice) => (choice === 1 ? 0 : 1)
  },
  messages
})

document.documentElement.lang = i18n.global.locale.value

export { supportedLocales }
export default i18n