const en = {
  appName: 'GeoGame',
  tagline: 'Learn the map of Uzbekistan',

  chooseMode: 'Choose game mode',
  chooseDifficulty: 'Choose difficulty',
  start: 'Start',
  stats: 'Statistics',
  settings: 'Settings',
  back: 'Back',

  cat_geography: 'ECONOMIC & SOCIAL GEOGRAPHY',
  cat_nature: 'PHYSICAL GEOGRAPHY',
  cat_culture: 'HISTORY & CULTURE',

  mode_provinces: 'Find Provinces',
  mode_provinces_desc: 'Find the named province on the map',
  mode_districts: 'Find Districts',
  mode_districts_desc: 'Find the named district on the map',
  mode_capitals: 'Province Capitals',
  mode_capitals_desc: 'Find the capital of a province',
  mode_cities: 'Find Cities',
  mode_cities_desc: 'Find the named city on the map',

  mode_mountains: 'Find Mountains',
  mode_mountains_desc: 'Which province contains this mountain or mountain range?',
  mode_rivers: 'Find Rivers',
  mode_rivers_desc: 'Which province does this river flow through?',
  mode_historical: 'Historical Places',
  mode_historical_desc: 'Which province contains this historical monument?',
  mode_attractions: 'Famous Places',
  mode_attractions_desc: 'Which province is this attraction located in?',
  mode_reservoirs: 'Reservoirs',
  mode_reservoirs_desc: 'Which province is this reservoir located in?',
  mode_forests: 'Forests & Parks',
  mode_forests_desc: 'Which province contains this national park or reserve?',
  mode_powerplants: 'Power Plants',
  mode_powerplants_desc: 'Which province is this power plant located in?',
  mode_lakes: 'Find Lakes',
  mode_lakes_desc: 'Which province is this lake located in?',

  easy: 'Easy',
  easy_desc: '45 sec, more time',
  medium: 'Medium',
  medium_desc: '30 sec, moderate time',
  hard: 'Hard',
  hard_desc: '15 sec, less time',

  score: 'Score',
  lives: 'Lives',
  timer: 'Time',
  question: 'Question',
  of: '/',
  findProvince: 'Find this province:',
  findDistrict: 'Find this district:',
  findCapital: 'Find the capital of:',
  findCity: 'Find this city:',
  findMountain: 'Which province has this mountain?',
  findRiver: 'Which province does this river flow through?',
  findHistorical: 'Which province has this historical site?',
  findAttraction: 'Which province has this attraction?',
  findReservoir: 'Which province has this reservoir?',
  findForest: 'Which province has this park/reserve?',
  findPowerplant: 'Which province has this power plant?',
  findLake: 'Which province has this lake?',
  inProvince: 'Province:',
  clickMap: 'Click on the map',
  skip: 'Skip',
  correct: 'Correct!',
  wrong: 'Wrong!',
  correctAnswer: 'Correct answer:',
  timeUp: 'Time up!',
  nextQuestion: 'Next question',
  km: 'km',
  perfect: 'Perfect!',
  great: 'Great!',
  good: 'Good!',
  miss: 'Missed',

  gameOver: 'Game Over!',
  finalScore: 'Final Score',
  correctAnswers: 'Correct Answers',
  wrongAnswers: 'Wrong Answers',
  accuracy: 'Accuracy',
  totalAttempts: 'Attempts',
  newHighScore: 'New High Score!',
  playAgain: 'Play Again',
  mainMenu: 'Main Menu',
  share: 'Share',

  statsTitle: 'Statistics',
  gamesPlayed: 'Games Played',
  totalCorrect: 'Total Correct',
  totalWrong: 'Total Wrong',
  bestScore: 'Best Score',
  totalTime: 'Total Time',
  streak: 'Streak',
  bestStreak: 'Best Streak',
  clearStats: 'Clear Statistics',
  noStats: 'No games played yet',
  minutes: 'min',
  hours: 'h',

  language: 'Language',
  theme: 'Theme',
  light: 'Light',
  dark: 'Dark',

  // Encyclopedia
  encyclopedia: 'Encyclopedia',
  encyclopediaSubtitle: 'Learn everything about the regions of Uzbekistan',
  searchProvince: 'Search a region...',
  area: 'Area',
  population: 'Population',
  capital: 'Capital',
  founded: 'Founded',
  districtsCount: 'Districts',
  funFact: 'Fun fact',
  majorCities: 'Major cities',
  findOnMap: 'Find this region',
  noResults: 'Nothing found',
  backToList: 'Back to list',
  km2: 'km²',
  people: 'people',
  year: '',

  // Result analysis
  mistakesTitle: 'Regions to review',
  mistakesSubtitle: 'Review the following',

  // Game strategy
  strategyLabel: 'Game style',
  strategy_seterra: 'Seterra style',
  strategy_seterra_desc: '3 attempts · Color hints',
  strategy_worldgeo: 'WorldGeo style',
  strategy_worldgeo_desc: 'Unlimited attempts · Colored map',

  // Count selector
  countLabel: 'Number of questions',
  count_10: '10',
  count_15: '15',
  count_20: '20',
  count_all: 'All',

  // Scope
  scopeAll: 'All of Uzbekistan',

  // Attempts
  attemptsLeft: 'Attempt',

  // Weather
  currentWeather: 'Current weather',
  loading: 'Loading...',
  kmh: 'km/h',
  weatherUnavailable: 'Weather data unavailable',

  // Wikipedia
  wikiDesc: 'Brief description',

  // 360 tour
  virtualTour: '360° Virtual Tour',
  virtualTourDesc: 'Explore city streets in 360° format',

  // Source
  sourceLabel: 'Source',

  // Retry wrong answers
  retryWrong: 'Replay wrong answers',

  // Chat bot
  chatTitle: 'Geo Assistant',
  chatPlaceholder: 'Ask a question...',
  chatSend: 'Send',
  chatApiKeyLabel: 'OpenAI API key',
  chatApiKeySave: 'Save',
  chatWelcome: 'Hello! I am your Uzbekistan geography assistant. Ask me anything!',
} as const;

export default en;
