/* Автоматты түрде жасалды: _tools/import-groups.cjs (2026-11-10). Қолмен өзгертпеңіз. */
window.PORTAL_GROUPS_INFO = [
 {
  "id": "Дт-205",
  "specialty": "Дене тәрбиесі",
  "subjects": [
   "ОН 2.1 АКТ",
   "ОН 2.2 Веб портал"
  ],
  "students": 12
 },
 {
  "id": "ИФ-205",
  "specialty": "Бастауыш және негізгі орта білім берудегі информатика пәні мұғалімі",
  "subjects": [
   "Scratch",
   "Дербес компьютер"
  ],
  "students": 12
 },
 {
  "id": "ИФ-220",
  "specialty": "Бастауыш және негізгі орта білім берудегі информатика пәні мұғалімі",
  "subjects": [
   "Scratch",
   "Дербес компьютер"
  ],
  "students": 11
 },
 {
  "id": "ИФ-320",
  "specialty": "Бастауыш және негізгі орта білім берудегі информатика пәні мұғалімі",
  "subjects": [
   "Python"
  ],
  "students": 12
 },
 {
  "id": "ИФ-415",
  "specialty": "Бастауыш және негізгі орта білім берудегі информатика пәні мұғалімі",
  "subjects": [
   "ОН 3.6 C++, HTML",
   "ОН 5.1 Желілік технологиялар",
   "ОН 5.4 Web"
  ],
  "students": 12
 },
 {
  "id": "К-105",
  "specialty": "Көркем еңбек пәні мұғалімі",
  "subjects": [
   "Информатика"
  ],
  "students": 13
 },
 {
  "id": "ҚТ-205",
  "specialty": "Қазақ тілі мұғалімі",
  "subjects": [
   "ОН 2.1 АКТ",
   "ОН 2.2 Веб портал"
  ],
  "students": 12
 },
 {
  "id": "Мд-207",
  "specialty": "Мектепке дейінгі тәрбие",
  "subjects": [
   "ОН 2.1 АКТ",
   "ОН 2.2 Веб портал"
  ],
  "students": 13
 },
 {
  "id": "ОДХ-205",
  "specialty": "Хореография",
  "subjects": [
   "ОН 2.1 АКТ",
   "ОН 2.2 Веб портал"
  ],
  "students": 9
 },
 {
  "id": "Сб-105",
  "specialty": "Саз бөлімі",
  "subjects": [
   "Информатика"
  ],
  "students": 12
 },
 {
  "id": "ШТ-205",
  "specialty": "Шетел тілі мұғалімі",
  "subjects": [
   "ОН 2.1 АКТ",
   "ОН 2.2 Веб портал"
  ],
  "students": 13
 },
 {
  "id": "ШТ-206",
  "specialty": "Шетел тілі мұғалімі",
  "subjects": [
   "ОН 2.1 АКТ",
   "ОН 2.2 Веб портал"
  ],
  "students": 12
 }
];
window.PORTAL_GROUPS = window.PORTAL_GROUPS_INFO.map(g => g.id);
window.PORTAL_SPECIALTIES = [...new Set(window.PORTAL_GROUPS_INFO.map(g => g.specialty))];
