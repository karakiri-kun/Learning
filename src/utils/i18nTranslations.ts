export type AppLanguage = 'en' | 'id';

export const EN_TRANSLATIONS = {
  // Brand & TopBar
  'brand.name': 'Mastery Workbench',
  'nav.home': 'Home',
  'nav.studyPlan': 'Study Plan',
  'nav.openStudyPlan': 'Open Study Plan',
  'nav.openStudyPlanTitle': 'Open Study Plan & Focus Timer',
  'nav.openActiveTimerTitle': 'Click to view active timer in Study Plan',
  'nav.pauseFocusTimer': 'Pause focus timer',
  'nav.resumeFocusTimer': 'Resume focus timer',
  'nav.install': 'Install',
  'nav.installApp': 'Install app',
  'nav.installTitle': 'Install Mastery Workbench as an offline app',
  'nav.preferences': 'Preferences',
  'nav.updatedStep': 'updated step',
  'nav.updatedSteps': 'updated steps',
  'nav.updatedStepsTitle': 'View updated curriculum steps requiring verification',
  'nav.soundOn': 'Sound On',
  'nav.soundOff': 'Sound Off',
  'nav.muteTitle': 'Mute all sound & haptic cues',
  'nav.unmuteTitle': 'Unmute sound & haptic cues (currently muted)',
  'nav.languageLabel': 'Language',
  'nav.switchToId': 'Switch language to Indonesian (Bahasa Indonesia)',
  'nav.switchToEn': 'Switch language to English',
  'nav.switchCourse': 'Switch course (current: {title})',
  'nav.availableCourses': 'Available courses',
  'nav.comingSoon': 'Coming soon',
  'nav.signIn': 'Sign in',
  'nav.signingIn': 'Signing in…',
  'nav.signInWithGoogle': 'Sign in with Google',
  'nav.signInTooltip': 'Sign in with Google to save progress across devices',
  'nav.signedIn': 'Signed in',
  'nav.accountMenu': 'Account menu',
  'nav.whatsNew': "What's new (v{version})",
  'nav.signOut': 'Sign out',

  // Home Dashboard
  'home.coursesHeadingOnboarding': 'Choose a course to start',
  'home.coursesHeadingReturning': 'All courses',
  'home.currentCourseFocus': 'Current course focus',
  'home.completed': 'Completed',
  'home.courseComplete': '{title} complete',
  'home.oneDayCram': '1-Day Cram',
  'home.reviewsCaughtUp': 'Reviews · Caught up',
  'home.setDailyGoal': 'Set daily goal',
  'home.dueCount': '{count} due',

  // Math Course Tabs & Lessons
  'math.mastery': 'Mastery',

  // Retention, Diagnostics & Planner
  'retention.weakSpotDrill': '5-Question Weak-Spot Drill',
  'retention.allCaughtUp': 'All caught up',

  // Rust Workbench & Mastery
  'rust.tab.lesson': 'Lesson',
  'rust.tab.mastery': 'Mastery',
  'rust.specQaTitle': 'Rust Spec Q&A',
  'rust.ieeeSpecQaTitle': 'IEEE 754 Spec Q&A',
  'rust.mastery.codeDrills': 'Code Drills',
  'rust.mastery.timedExam': 'Timed Exam',
  'rust.mastery.examinerCamp': 'Examiner Camp',
  'rust.mastery.problemBank': 'Problem Bank',

  // Preferences Modal & Command Palette
  'prefs.title': 'Preferences',
  'prefs.maintainerTitle': 'Preferences & Curriculum Rules',
  'prefs.tab.backup': 'Backup & Snapshots',
  'prefs.tab.localAi': 'Local AI',
  'prefs.tab.offline': 'Offline Packs',
  'prefs.tab.integrations': 'Integrations',
  'prefs.tab.syntaxRules': 'Syntax Rules',
  'prefs.tab.lessonNotes': 'Lesson Notes',
  'prefs.languageSection': 'Interface & AI Tutor Language',
  'prefs.languageHelp': 'Switches app labels, navigation, voice dictation, and AI tutor responses immediately.',
} as const;

export type TranslationKey = keyof typeof EN_TRANSLATIONS;

export const ID_TRANSLATIONS: Record<TranslationKey, string> = {
  // Brand & TopBar
  'brand.name': 'Mastery Workbench',
  'nav.home': 'Beranda',
  'nav.studyPlan': 'Rencana Belajar',
  'nav.openStudyPlan': 'Buka Rencana Belajar',
  'nav.openStudyPlanTitle': 'Buka Rencana Belajar & Timer Fokus',
  'nav.openActiveTimerTitle': 'Klik untuk melihat timer aktif di Rencana Belajar',
  'nav.pauseFocusTimer': 'Jeda timer fokus',
  'nav.resumeFocusTimer': 'Lanjutkan timer fokus',
  'nav.install': 'Pasang',
  'nav.installApp': 'Pasang aplikasi',
  'nav.installTitle': 'Pasang Mastery Workbench sebagai aplikasi offline',
  'nav.preferences': 'Preferensi',
  'nav.updatedStep': 'langkah diperbarui',
  'nav.updatedSteps': 'langkah diperbarui',
  'nav.updatedStepsTitle': 'Lihat langkah kurikulum yang perlu diverifikasi ulang',
  'nav.soundOn': 'Suara Aktif',
  'nav.soundOff': 'Suara Mati',
  'nav.muteTitle': 'Matikan semua efek suara & haptik',
  'nav.unmuteTitle': 'Aktifkan efek suara & haptik (saat ini mati)',
  'nav.languageLabel': 'Bahasa',
  'nav.switchToId': 'Ganti bahasa ke Bahasa Indonesia',
  'nav.switchToEn': 'Ganti bahasa ke Bahasa Inggris (English)',
  'nav.switchCourse': 'Ganti mata kuliah (aktif: {title})',
  'nav.availableCourses': 'Mata kuliah tersedia',
  'nav.comingSoon': 'Segera hadir',
  'nav.signIn': 'Masuk',
  'nav.signingIn': 'Sedang masuk…',
  'nav.signInWithGoogle': 'Masuk dengan Google',
  'nav.signInTooltip': 'Masuk dengan Google untuk menyimpan progres lintas perangkat',
  'nav.signedIn': 'Sudah masuk',
  'nav.accountMenu': 'Menu akun',
  'nav.whatsNew': 'Yang baru (v{version})',
  'nav.signOut': 'Keluar',

  // Home Dashboard
  'home.coursesHeadingOnboarding': 'Pilih mata kuliah untuk mulai',
  'home.coursesHeadingReturning': 'Semua mata kuliah',
  'home.currentCourseFocus': 'Fokus mata kuliah saat ini',
  'home.completed': 'Selesai',
  'home.courseComplete': '{title} selesai',
  'home.oneDayCram': 'Kebut 1 Hari',
  'home.reviewsCaughtUp': 'Ulasan · Tuntas',
  'home.setDailyGoal': 'Atur target harian',
  'home.dueCount': '{count} perlu diulas',

  // Math Course Tabs & Lessons
  'math.mastery': 'Penguasaan',

  // Retention, Diagnostics & Planner
  'retention.weakSpotDrill': 'Latihan 5 Soal Titik Lemah',
  'retention.allCaughtUp': 'Semua sudah tuntas',

  // Rust Workbench & Mastery
  'rust.tab.lesson': 'Materi',
  'rust.tab.mastery': 'Penguasaan',
  'rust.specQaTitle': 'Tanya Spek Rust',
  'rust.ieeeSpecQaTitle': 'Tanya Spek IEEE 754',
  'rust.mastery.codeDrills': 'Latihan Kode',
  'rust.mastery.timedExam': 'Ujian Berwaktu',
  'rust.mastery.examinerCamp': 'Kamp Penguji',
  'rust.mastery.problemBank': 'Bank Soal',

  // Preferences Modal & Command Palette
  'prefs.title': 'Preferensi',
  'prefs.maintainerTitle': 'Preferensi & Aturan Kurikulum',
  'prefs.tab.backup': 'Cadangan & Snapshot',
  'prefs.tab.localAi': 'AI Lokal',
  'prefs.tab.offline': 'Paket Offline',
  'prefs.tab.integrations': 'Integrasi',
  'prefs.tab.syntaxRules': 'Aturan Sintaks',
  'prefs.tab.lessonNotes': 'Catatan Materi',
  'prefs.languageSection': 'Bahasa Antarmuka & Tutor AI',
  'prefs.languageHelp': 'Mengubah label aplikasi, navigasi, dikte suara, dan jawaban tutor AI secara instan.',
};
