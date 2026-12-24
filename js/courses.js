// ============================================================
// Реестр курсов cfd-course
// ------------------------------------------------------------
// Один источник правды для UI и правил. Если добавляете курс —
// правьте только этот файл + обзорную карточку в index.html.
// Ключ id используется в:
//   - users.courseGroups.{id}       (рабочая группа по курсу)
//   - enrollments/{uid}_{id}        (заявка на курс)
//   - individual_grades/{uid}_{id}  (оценка по курсу)
//   - groups/{id}_group_NN          (данные рабочей группы)
// noWorkGroups: true — на курсе нет рабочих групп; вкладка «Оценки» выводит
// студентов одним списком, без графы «Раб. гр.».
// ============================================================

window.CFD_COURSES = [
  { id: 'nm',   short: 'ЧМ',       name: 'Численные методы',                                 semester: '5 семестр · Осень 2026', path: 'nm/', noWorkGroups: true },
  { id: 'sem1', short: 'РМ',       name: 'Разностные методы решения задач математической физики', semester: '7 семестр · Осень 2026', path: 'sem1/' },
  { id: 'sem2', short: 'ТРС‖',     name: 'Теория разностных схем и их параллельная реализация', semester: '8 семестр · Весна 2027', path: 'sem2/' },
  { id: 'mke',  short: 'МКЭ',      name: 'Метод конечных элементов',                                semester: '8 семестр · Весна 2027', path: 'mke/'  },
  { id: 'sph',  short: 'SPH',      name: 'Метод сглаженных частиц (SPH)',             semester: 'Мини-курс',      path: 'sph/'  },
];

window.CFD_COURSE_BY_ID = {};
window.CFD_COURSES.forEach(function(c){ window.CFD_COURSE_BY_ID[c.id] = c; });

// Схема оценки по курсу: графы individual_grades/{uid}_{id} (итог — сумма из 100)
// и допуск: сумма граф admit.keys не меньше admit.min (60 % от их максимума).
// Курс без своей схемы — по умолчанию «Зачёт 50 + Экзамен 50».
window.CFD_GRADE_SCHEMES = {
  nm: { parts: [
    { key: 'k1',    label: 'Полусеместровое 1', max: 25 },
    { key: 'k2',    label: 'Полусеместровое 2', max: 25 },
    { key: 'final', label: 'Экзамен',           max: 50 },
  ], admit: { keys: ['k1', 'k2'], min: 30 } },
};
// По умолчанию (10.11.2026): как у ЧМ — два полусеместровых и итоговая
// аттестация. Старые поля zachet/exam остались только в legacy-записях {uid}.
window.CFD_GRADE_SCHEME_DEFAULT = { parts: [
  { key: 'k1',    label: 'Полусеместровое 1', max: 25 },
  { key: 'k2',    label: 'Полусеместровое 2', max: 25 },
  { key: 'final', label: 'Зачёт / экзамен',   max: 50 },
], admit: null };
window.cfdGradeScheme = function (cid) {
  return (cid && window.CFD_GRADE_SCHEMES[cid]) || window.CFD_GRADE_SCHEME_DEFAULT;
};

// Закрытые лабораторные (текст заданий зашифрован, открывает преподаватель
// на занятии; см. js/labs.js, tools/lab_encrypt.py). pass — порог зачёта: следующая
// лаба открывается студенту только после зачёта по предыдущей.
window.CFD_LABS = {
  nm: [
    { id: 'p01', title: 'Лаба 1 · Масса плёнки на стекле', href: 'nm/w01-lab.html', total: 1, pass: 1 },
    { id: 'p02', title: 'Лаба 2 · Температура чувствительного элемента', href: 'nm/w02-lab.html', total: 1, pass: 1 },
    { id: 'p03', title: 'Лаба 3 · Калибровка датчика давления', href: 'nm/w03-lab.html', total: 1, pass: 1 },
    { id: 'p04', title: 'Лаба 4 · Профиль прогиба балки', href: 'nm/w04-lab.html', total: 1, pass: 1 },
    { id: 'p05', title: 'Лаба 5 · Жёсткость лабораторной пружины', href: 'nm/w05-lab.html', total: 1, pass: 1 },
    { id: 'p06', title: 'Лаба 6 · Ускорение тележки', href: 'nm/w06-lab.html', total: 1, pass: 1 },
    { id: 'p07', title: 'Лаба 7 · Работа при сжатии пружины', href: 'nm/w07-lab.html', total: 1, pass: 1 },
    { id: 'p08', title: 'Лаба 8 · Пропускание светового фильтра', href: 'nm/w08-lab.html', total: 1, pass: 1 },
    { id: 'p09', title: 'Лаба 9 · Нагрев двух блоков', href: 'nm/w09-lab.html', total: 1, pass: 1 },
    { id: 'p10', title: 'Лаба 10 · Температура внутри теплоизоляции', href: 'nm/w10-lab.html', total: 1, pass: 1 },
    { id: 'p11', title: 'Лаба 11 · Равновесие нагретой пластины', href: 'nm/w11-lab.html', total: 1, pass: 1 },
    { id: 'p12', title: 'Лаба 12 · Быстрый и медленный датчики', href: 'nm/w12-lab.html', total: 1, pass: 1 },
    // standalone: вне цепочки зачётов (не требует зачёта предыдущей и не открывается вместе с ней).
    { id: 'k1', title: 'Полусеместровое задание · § 2–6', href: 'nm/k1-lab.html', total: 3, pass: 2, standalone: true },
  ],
};

// Тесты с выбором ответа (вопросы и ключ — в Firestore, грузит преподаватель;
// см. js/quiz.js, tools/quiz_upload.py). Страница — {course}/test.html?id=…
window.CFD_QUIZZES = {
  nm: [
    { id: 't01', title: 'Тест 1 · Машинная арифметика, ряды, интерполяция (§ 2–5)', href: 'nm/test.html?id=t01' },
    { id: 't02', title: 'Тест 2 · Метод наименьших квадратов (§ 6)', href: 'nm/test.html?id=t02' },
    { id: 't03', title: 'Тест 3 · Системы линейных уравнений (§ 10)', href: 'nm/test.html?id=t03' },
  ],
};
