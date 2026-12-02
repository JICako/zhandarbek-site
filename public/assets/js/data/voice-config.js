/* Дауыстық басқарудың баптауы (тек оқытушы рөлінде жүктеледі).
   Мәндер .env файлындағыдай. ЕСКЕРТУ: порталда сервер жоқ, сондықтан кілт браузерге жүктеледі —
   порталды ашық интернетке орналастырсаңыз, кілтті OpenRouter-де лимитпен шектеңіз немесе сервер (proxy) арқылы жіберіңіз. */
window.VOICE_CONFIG = {
  key: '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',
  url: 'https://openrouter.ai/api/v1',
  model: 'deepseek/deepseek-v3.2',
  maxTokens: 150,
  ratePerMin: 20,
  ratePerDay: 200,
  globalPerDay: 1000
};
