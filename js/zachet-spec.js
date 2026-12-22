// ============================================================
// Спецификация чек-листа зачёта по курсу (один источник правды)
// ------------------------------------------------------------
// Используется:
//   - страницей зачёта (sem1/zachet.html) — строит таблицы пунктов;
//   - js/repo-check.js — автопроверка репозитория группы по ссылке GitHub;
//   - admin.html — подписи пунктов, итоги, проверка всех групп.
// Галочки группы: groups/{cid}_group_NN/checklist/{item.id};
// результат автопроверки: groups/{cid}_group_NN/checklist/_autocheck.
//
// Автопроверка пункта (поле auto):
//   markers: ['NAME']           — в коде есть комментарий «CHECK: NAME»
//   files:   ['glob']           — в репозитории есть файл (* — в пределах папки, ** — любые папки)
//   checks:  [{...}]            — проверки содержимого (типы см. в repo-check.js):
//     cols   — в CSV есть столбцы;
//     rows   — в CSV есть строки для всех сочетаний need;
//     value  — значение поля строки where в пределах [min, max];
//     order  — порядок log2(e(N/2)/e(N)) по двум самым подробным сеткам ≥ min;
//     keys   — во входном файле заданы ключи;
//     grep   — в файлах встречается регулярное выражение;
//     count  — число файлов по шаблону ≥ min ('members' — по числу участников);
//     kv     — в текстовом файле «ключ = число» в пределах [min, max];
//     colpos — у всех строк CSV поле > 0.
// Пункт без auto отмечается только вручную (группой и преподавателем).
// ============================================================
(function () {
  var T = 'results/table.csv';
  var EULER = ['godunov', 'gk', 'gkr', 'semenov', 'eno3', 'weno5', 'maccormack'];
  var FLUXES = ['exact', 'roe', 'osher', 'hll', 'hllc'];
  var TORO = ['toro1', 'toro2', 'toro3', 'toro4', 'toro5'];
  function V(scheme, test, N, max, extra) {
    var c = { type: 'value', file: T, where: { scheme: scheme, test: test, N: N }, field: 'L1', max: max };
    if (extra) for (var k in extra) c[k] = extra[k];
    return c;
  }
  function O(scheme, test, min) { return { type: 'order', file: T, where: { scheme: scheme, test: test }, field: 'L1', min: min }; }

  var sem1 = {
    cid: 'sem1',
    title: 'Разностные методы решения задач математической физики',
    page: 'sem1/zachet.html',
    table: T,
    codeExt: ['.cpp', '.cc', '.cxx', '.c', '.h', '.hpp', '.hh', '.py', '.f90', '.cmake', '.txt', '.sh', '.ini', '.slurm', '.pbs', '.yml', '.yaml'],
    codeDirs: ['src', 'include', 'tests', 'scripts', 'inputs', 'app', 'lib', 'cluster', '.github', ''],
    // Словари имён для results/table.csv и входных файлов
    vocab: {
      scheme: {
        upwind: '«уголок» (противопоточная)', lax_friedrichs: 'Лакса — Фридрихса', lax_wendroff: 'Лакса — Вендроффа', beam_warming: 'Бима — Уорминга',
        tvd_minmod: 'TVD, minmod', tvd_vanleer: 'TVD, ван Лир', tvd_superbee: 'TVD, superbee', tvd_mc: 'TVD, MC',
        cross_q0: '«крест» без вязкости', cross_q1: '«крест», линейная вязкость', cross_q2: '«крест», квадратичная вязкость', cross_q12: '«крест», линейно-квадратичная вязкость',
        godunov: 'Годунова (1-й порядок)', gk: 'Годунова — Колгана', gkr: 'Годунова — Колгана — Родионова',
        semenov: 'предельная реконструкция Семёнова (в схеме ГК)',
        eno3: 'ENO-3 + РК-3', weno5: 'WENO-5 + РК-3', maccormack: 'Мак-Кормака, κ = 1', maccormack_k0: 'Мак-Кормака без вязкости, κ = 0',
        lin_godunov: 'перенос: s = 0', lin_minmod: 'перенос: minmod', lin_vanleer: 'перенос: ван Лир',
        semenov_s0: 'предел, начальные s = 0', semenov_mm: 'предел, начальные minmod', semenov_vl: 'предел, начальные ван Лир', semenov_sim: 'предел, одновременный наклон'
      },
      flux: { exact: 'точный решатель (§15)', roe: 'Роу с энтропийной поправкой (§17)', roe_nofix: 'Роу без поправки', osher: 'Ошер (§18)', hll: 'HLL (§19)', hllc: 'HLLC (§20)', none: 'не используется' },
      test: {
        lin_sine: 'перенос синусоиды', adv_step: 'перенос: ступенька', adv_sin2: 'перенос: профиль sin²', recon_sin: 'реконструкция sin 2πx',
        hopf: 'уравнение Хопфа', smooth: 'гладкая волна плотности', sod: 'задача Сода',
        toro1: 'тест Торо 1', toro2: 'тест Торо 2', toro3: 'тест Торо 3', toro4: 'тест Торо 4', toro5: 'тест Торо 5'
      }
    },
    blocks: [
      // ================= ОБЯЗАТЕЛЬНАЯ ЧАСТЬ =================
      { id: 'R', num: '1', req: true, title: 'Репозиторий, сборка и запуск', items: [
        { id: 'z_readme', label: 'README', result: 'Состав группы и вклад каждого участника; сборка, расчёты и графики — каждое действие одной командой',
          auto: { files: ['README.md'] } },
        { id: 'z_cmake', label: 'Сборка одной командой', result: 'C++17, режимы отладки и оптимизации; сборка без предупреждений с -Wall -Wextra. Система сборки — на выбор группы',
          auto: { files: ['**/CMakeLists.txt', '**/Makefile', '**/meson.build'], anyFile: true } },
        { id: 'z_ini', label: 'Входной файл', result: 'Формат — свой. Во входном файле задаются задача, схема, решатель, сетка, число Куранта, момент окончания, γ, граничные условия; схема и решатель выбираются по имени, без перекомпиляции',
          auto: { markers: ['INPUT_PARSE'] } },
        { id: 'z_runall', label: 'Все расчёты одной командой', result: 'Одна команда (указана в README) выполняет все расчёты обязательной части, заполняет results/table.csv и строит графики' },
        { id: 'z_cluster', label: 'Сборка и запуск на кластере', result: 'Комплекс собирается на узле кластера (загрузка модулей компилятора, сборка в режиме оптимизации) и выполняет расчёты обязательной части через очередь задач; модули и команды описаны в README',
          auto: { checks: [{ type: 'grep', files: '**', re: '#SBATCH|#PBS' }] } },
        { id: 'z_post', label: 'Обработка результатов одним файлом', result: 'Один файл обрабатывает выходные данные всех расчётов: заполняет results/table.csv и строит все рисунки. На кластере один скрипт ставит в очередь расчёт и эту обработку с зависимостью (sbatch --dependency=afterok или аналог)',
          auto: { checks: [{ type: 'grep', files: '**', re: 'dependency\\s*=\\s*afterok|depend\\s*=\\s*afterok' }] } },
        { id: 'z_table', label: 'Сводная таблица', result: 'results/table.csv в формате, описанном на странице; одна строка — один расчёт',
          auto: { checks: [{ type: 'cols', file: T, cols: ['scheme', 'flux', 'test', 'N', 'CFL', 't_end', 'L1', 'Linf', 'cpu_s', 'steps', 'TV_growth'] }] } },
        { id: 'z_ctest', label: 'Автоматические тесты', result: 'ctest: точный решатель на пяти тестах Торо, сохранение массы, импульса и энергии; все тесты проходят',
          auto: { markers: ['TEST_CONSERVATION'] } }
      ]},
      { id: 'L', num: '2', req: true, title: 'Линейное уравнение переноса (§1–§11)', items: [
        { id: 'z_lin_classic', label: 'Классические схемы', result: '«Уголок», Лакса — Фридрихса, Лакса — Вендроффа, Бима — Уорминга',
          auto: { markers: ['LIN_UPWIND', 'LIN_LF', 'LIN_LW', 'LIN_BW'],
            checks: [{ type: 'rows', file: T, where: { test: 'lin_sine' }, need: { scheme: ['upwind', 'lax_friedrichs', 'lax_wendroff', 'beam_warming'] } }] } },
        { id: 'z_lin_tvd', label: 'TVD-схемы с ограничителями', result: 'Ограничители minmod, ван Лира, superbee, MC (§10); ограничитель выбирается во входном файле',
          auto: { markers: ['TVD_LIMITER'],
            checks: [{ type: 'rows', file: T, where: { test: 'adv_step', N: 100 }, need: { scheme: ['tvd_minmod', 'tvd_vanleer', 'tvd_superbee', 'tvd_mc'] } }] } },
        { id: 'z_lin_order', label: 'Порядок на гладком решении', result: 'Перенос синусоиды, N = 20…320: «уголок» и Лакс — Фридрихс ≈ 1, Лакс — Вендрофф и Бим — Уорминг ≈ 2',
          auto: { checks: [O('upwind', 'lin_sine', 0.85), O('lax_friedrichs', 'lin_sine', 0.85), O('lax_wendroff', 'lin_sine', 1.85), O('beam_warming', 'lin_sine', 1.85)] } },
        { id: 'z_lin_tv', label: 'Полная вариация', result: 'TVD-схемы не увеличивают полную вариацию; у схемы Лакса — Вендроффа на ступеньке она растёт (теорема Годунова, §9)',
          auto: { checks: [
            V('tvd_minmod', 'adv_step', 100, null, { field: 'TV_growth', max: 1e-10 }),
            V('tvd_superbee', 'adv_step', 100, null, { field: 'TV_growth', max: 1e-10 }),
            V('lax_wendroff', 'adv_step', 100, null, { field: 'TV_growth', min: 1e-3, max: null })] } },
        { id: 'z_lin_plots', label: 'Графики', result: 'Профили после пяти периодов для всех схем; погрешность от N в логарифмических осях с наклонами' }
      ]},
      { id: 'X', num: '3', req: true, title: 'Лагранжева газовая динамика: схема «крест» (§12–§14)', items: [
        { id: 'z_cross', label: 'Схема «крест»', result: 'Разнесённая сетка: скорость в узлах, плотность, давление и энергия в ячейках; условие Куранта §14',
          auto: { markers: ['CROSS_STEP'] } },
        { id: 'z_visc', label: 'Искусственная вязкость', result: 'Линейная, квадратичная и линейно-квадратичная формы фон Неймана — Рихтмайера (§13.5); включается только при сжатии',
          auto: { markers: ['ART_VISC'] } },
        { id: 'z_cross_energy', label: 'Уравнение энергии', result: 'Две формы уравнения энергии (§13.7) и полностью консервативная схема с весами (§13.8); баланс полной энергии',
          auto: { markers: ['CROSS_ENERGY'] } },
        { id: 'z_cross_tests', label: 'Расчёты', result: 'Задача Сода и тест Торо 3 для всех форм вязкости и без вязкости; сравнение с точным решением в переменных Эйлера',
          auto: { checks: [
            { type: 'rows', file: T, where: { test: 'sod', N: 200 }, need: { scheme: ['cross_q0', 'cross_q1', 'cross_q2', 'cross_q12'] } },
            { type: 'rows', file: T, where: { test: 'toro3', N: 200 }, need: { scheme: ['cross_q2', 'cross_q12'] } }] } }
      ]},
      { id: 'S', num: '4', req: true, title: 'Решатели задачи Римана (§15–§20)', items: [
        { id: 'z_rs_exact', label: 'Точный решатель', result: 'Метод Ньютона, начальное приближение по правилу §15.8, отбор решения, проверка вакуума',
          auto: { markers: ['RIEMANN_EXACT'] } },
        { id: 'z_rs_roe', label: 'Решатель Роу', result: 'Средние с весами √ρ, разложение по волнам, энтропийная поправка (§17)',
          auto: { markers: ['RIEMANN_ROE', 'ENTROPY_FIX'] } },
        { id: 'z_rs_osher', label: 'Решатель Ошера', result: 'Путь из трёх волн, порядок P или O (§18)', auto: { markers: ['RIEMANN_OSHER'] } },
        { id: 'z_rs_hll', label: 'Решатель HLL', result: 'Оценки скоростей волн S_L, S_R (§19)', auto: { markers: ['RIEMANN_HLL'] } },
        { id: 'z_rs_hllc', label: 'Решатель HLLC', result: 'Скорость контактного разрыва S*, состояния U*L, U*R (§20)', auto: { markers: ['RIEMANN_HLLC'] } },
        { id: 'z_rs_iface', label: 'Единый интерфейс', result: 'Все решатели реализуют один интерфейс и выбираются по имени из входного файла',
          auto: { markers: ['RIEMANN_FACTORY'] } },
        { id: 'z_rs_compare', label: 'Сравнение решателей', result: 'Схема Годунова с каждым решателем: задача Сода и тесты Торо 1–5 при N = 100; погрешность и время',
          auto: { checks: [{ type: 'rows', file: T, where: { scheme: 'godunov', N: 100 }, need: { flux: FLUXES, test: ['sod'].concat(TORO) } }] } }
      ]},
      { id: 'E', num: '5', req: true, title: 'Схемы для уравнений Эйлера (§15, §15а, §15б, §21–§23)', items: [
        { id: 'z_godunov', label: 'Схема Годунова', result: 'Первый порядок, поток через решатель Римана (§15)', auto: { markers: ['GODUNOV_STEP'] } },
        { id: 'z_gk', label: 'Схема Годунова — Колгана', result: 'Кусочно-линейная реконструкция с ограничителем (§15а)', auto: { markers: ['KOLGAN_RECON'] } },
        { id: 'z_gkr', label: 'Схема ГКР', result: 'Предиктор без задачи Римана, второй порядок по времени (§15а)', auto: { markers: ['GKR_PREDICTOR'] } },
        { id: 'z_semenov', label: 'Предельная реконструкция', result: 'Алгоритм §15б.5 и одновременный наклон §15б.10', auto: { markers: ['SEMENOV_LIMIT'] } },
        { id: 'z_eno', label: 'ENO-3', result: 'Выбор шаблона по разделённым разностям (§21.10)', auto: { markers: ['ENO3_RECON'] } },
        { id: 'z_weno', label: 'WENO-5', result: 'Показатели гладкости и нелинейные веса (§22.3–22.4)', auto: { markers: ['WENO5_WEIGHTS'] } },
        { id: 'z_rk3', label: 'Метод Рунге — Кутты 3-го порядка', result: 'Трёхстадийный метод (21.10) с реконструкцией на каждой стадии', auto: { markers: ['RK3_SSP'] } },
        { id: 'z_char', label: 'Характеристические переменные', result: 'Реконструкция в переменных w = R⁻¹U для ENO и WENO (§21.12)', auto: { markers: ['CHAR_VARS'] } },
        { id: 'z_mc', label: 'Схема Мак-Кормака', result: 'Предиктор и корректор (23.11), искусственная вязкость по датчику давления (23.17)–(23.18)',
          auto: { markers: ['MACCORMACK_STEP', 'MACCORMACK_VISC'] } },
        { id: 'z_cfl', label: 'Шаг по времени', result: 'Δt = C·Δx / max(|u| + c), последний шаг подрезается до t_end', auto: { markers: ['CFL_DT'] } },
        { id: 'z_bc', label: 'Граничные условия', result: 'Свободный выход, отражение (стенка), периодичность; число фиктивных ячеек по ширине шаблона', auto: { markers: ['BOUNDARY'] } }
      ]},
      { id: 'C', num: '6', req: true, title: 'Модельные задачи и сравнение схем: время и погрешность', items: [
        { id: 'z_cmp_smooth', label: 'Порядок на гладком решении', result: 'Волна плотности, N = 20…160 (320), все схемы п. 5: Годунов ≈ 1, ГКР ≈ 2, ENO-3 ≈ 3, WENO-5 ≈ 5, Мак-Кормак ≈ 2',
          auto: { checks: [O('godunov', 'smooth', 0.85), O('gkr', 'smooth', 1.8), O('eno3', 'smooth', 2.7), O('weno5', 'smooth', 4.5), O('maccormack', 'smooth', 1.8),
            { type: 'rows', file: T, where: { test: 'smooth', N: 160 }, need: { scheme: EULER } }] } },
        { id: 'z_cmp_sod', label: 'Задача Сода', result: 'Все схемы п. 5 при N = 200 на одном рисунке с точным решением; ширина размытия ударной волны и контактного разрыва',
          auto: { checks: [{ type: 'rows', file: T, where: { test: 'sod', N: 200 }, need: { scheme: EULER } }] } },
        { id: 'z_cmp_toro', label: 'Тесты Торо 1–5', result: 'Все схемы п. 5 при N = 100 и 200; плотность, скорость, давление, точное решение',
          auto: { checks: [{ type: 'rows', file: T, where: { N: 100 }, need: { scheme: EULER, test: TORO } }] } },
        { id: 'z_cmp_conv', label: 'Сходимость на разрывных решениях', result: 'Задача Сода, N = 50…800, все схемы: погрешность от N и средний порядок',
          auto: { checks: [{ type: 'rows', file: T, where: { test: 'sod' }, need: { scheme: EULER, N: [50, 100, 200, 400, 800] } }] } },
        { id: 'z_cmp_time', label: 'Время счёта', result: 'Время цикла по времени без ввода-вывода (cpu_s) в каждой строке таблицы; характеристики машины в results/compare/machine.txt',
          auto: { checks: [{ type: 'colpos', file: T, field: 'cpu_s' }], files: ['results/compare/machine.txt'] } },
        { id: 'z_cmp_work', label: 'Диаграмма «погрешность — время»', result: 'Для гладкой волны и задачи Сода: L1 от времени счёта, все схемы, логарифмические оси',
          auto: { files: ['results/compare/work_precision*.png'] } },
        { id: 'z_cmp_concl', label: 'Выводы', result: 'results/compare/conclusions.md: какая схема даёт заданную погрешность за наименьшее время на гладком и на разрывном решении и почему',
          auto: { files: ['results/compare/conclusions.md'] } }
      ]},
      { id: 'H', num: '7', req: true, title: 'Домашние задания к зачёту', hw: true, items: [
        { id: 'z_hw_eno', label: 'ДЗ 1. Схема ENO-3', result: 'Модельные задачи §21–§22 для ENO-3, отчёт hw/eno3.pdf',
          hwAnchor: 'eno', auto: { files: ['hw/eno3.pdf'], checks: [
            O('eno3', 'smooth', 2.7), V('eno3', 'smooth', 160, 1e-5),
            V('eno3', 'toro1', 100, 0.0086), V('eno3', 'toro2', 100, 0.018), V('eno3', 'toro3', 100, 0.16), V('eno3', 'toro4', 100, 0.5), V('eno3', 'toro5', 100, 0.06)] } },
        { id: 'z_hw_weno', label: 'ДЗ 2. Схема WENO-5', result: 'Модельные задачи §22 для WENO-5 и сравнение с ENO-3, отчёт hw/weno5.pdf',
          hwAnchor: 'weno', auto: { files: ['hw/weno5.pdf'], checks: [
            O('weno5', 'smooth', 4.5), V('weno5', 'smooth', 160, 5e-8),
            V('weno5', 'toro1', 100, 0.0074), V('weno5', 'toro2', 100, 0.015), V('weno5', 'toro3', 100, 0.14), V('weno5', 'toro4', 100, 0.42), V('weno5', 'toro5', 100, 0.048)] } },
        { id: 'z_hw_semenov', label: 'ДЗ 3. Предельная реконструкция Семёнова', result: 'Модельные задачи §15б.11 и §15б.13, применение к газовой динамике, отчёт hw/semenov.pdf',
          hwAnchor: 'semenov', auto: { files: ['hw/semenov.pdf'], checks: [
            { type: 'value', file: T, where: { scheme: 'semenov_sim', test: 'recon_sin', N: 256 }, field: 'Linf', max: 7.5e-5 },
            V('semenov_mm', 'adv_step', 100, 0.064), V('semenov_mm', 'adv_sin2', 100, 0.009),
            V('semenov_sim', 'adv_step', 100, 0.047), V('semenov_sim', 'adv_sin2', 100, 0.0057),
            V('semenov_sim', 'adv_step', 100, null, { field: 'TV_growth', max: 1e-10 })] } },
        { id: 'z_hw_mc', label: 'ДЗ 4. Схема Мак-Кормака', result: 'Модельные задачи §23.14–§23.17, отчёт hw/maccormack.pdf',
          hwAnchor: 'maccormack', auto: { files: ['hw/maccormack.pdf'], checks: [
            O('maccormack', 'lin_sine', 1.9), V('maccormack', 'lin_sine', 160, 5.6e-4), O('maccormack', 'hopf', 1.85),
            V('maccormack', 'sod', 200, 0.0065), V('maccormack_k0', 'sod', 200, null, { min: 0.02, max: null }),
            V('maccormack', 'toro1', 200, 0.0081), V('maccormack', 'toro3', 200, 0.21), V('maccormack', 'toro4', 200, 0.6)] } }
      ]},
      { id: 'K', num: '8', req: true, title: 'Конспект лекций и защита', items: [
        { id: 'z_konspekt', label: 'Конспект лекций', result: 'Конспект §1–§6, §7–§24 у каждого участника: docs/konspekt/Фамилия.pdf (рукописный скан или набранный)',
          auto: { checks: [{ type: 'count', files: 'docs/konspekt/*.pdf', min: 'members' }] } },
        { id: 'z_authors', label: 'Вклад участников', result: 'У каждого участника есть коммиты в репозитории; в README указано, кто какие модули написал', auto: { authors: true } },
        { id: 'z_defense', label: 'Защита', result: 'Каждый участник объясняет любой пункт обязательной части и изменяет код по просьбе преподавателя' }
      ]},

      // ================= НЕОБЯЗАТЕЛЬНАЯ ЧАСТЬ =================
      { id: 'I', num: '9', req: false, title: 'Входной файл и управление расчётом', items: [
        { id: 'o_ini_full', label: 'Полный входной файл', result: 'Реконструкция, ограничитель, метод по времени, моменты вывода, формат вывода, произвольные кусочно-постоянные начальные данные',
          auto: { markers: ['INPUT_OPTIONS'] } },
        { id: 'o_ini_validate', label: 'Проверка входных данных', result: 'Сообщение об ошибке с именем ключа и номером строки; неизвестный ключ, отрицательное N, CFL > 1 — отказ до начала расчёта',
          auto: { markers: ['INPUT_VALIDATE'] } },
        { id: 'o_meta', label: 'Сведения о запуске', result: 'В каждую выходную папку копируется входной файл, записываются хэш коммита, дата, компилятор и флаги',
          auto: { markers: ['RUN_META'] } },
        { id: 'o_series', label: 'Серии расчётов', result: 'Одним входным файлом задаётся перебор по N, CFL, схемам и решателям', auto: { markers: ['RUN_SERIES'] } }
      ]},
      { id: 'B', num: '10', req: false, title: 'Контрольные точки и резервные копии', items: [
        { id: 'o_ckpt', label: 'Контрольные точки', result: 'Запись состояния каждые k шагов или t секунд (ключ checkpoint_every) в двоичном формате',
          auto: { markers: ['CHECKPOINT_WRITE'] } },
        { id: 'o_restart', label: 'Продолжение расчёта', result: 'Расчёт с контрольной точки совпадает с непрерывным побитно: results/restart/check.txt, max_diff = 0',
          auto: { markers: ['CHECKPOINT_READ'], checks: [{ type: 'kv', file: 'results/restart/check.txt', key: 'max_diff', max: 0 }] } },
        { id: 'o_rotate', label: 'Хранение копий', result: 'Хранятся последние K контрольных точек; запись через временный файл и переименование, чтобы обрыв не портил копию',
          auto: { markers: ['CHECKPOINT_ROTATE'] } }
      ]},
      { id: 'Q', num: '11', req: false, title: 'Запуск на кластере', items: [
        { id: 'o_array', label: 'Массив задач', result: 'Серия расчётов по N и схемам — массив задач (--array), каждая задача пишет свою строку таблицы',
          auto: { checks: [{ type: 'grep', files: '**', re: '--array|#PBS\\s+-J' }] } },
        { id: 'o_logs', label: 'Журналы', result: 'Журнал каждого запуска: время по этапам, число шагов, предупреждения; ошибки не теряются при постановке в очередь' }
      ]},
      { id: 'P', num: '12', req: false, title: 'Обработка результатов и графики', items: [
        { id: 'o_plots', label: 'Графики одной командой', result: 'Отдельная программа строит все рисунки по выходным файлам; расчётный код графики не рисует' },
        { id: 'o_vtk', label: 'Вывод VTK или HDF5', result: 'Поля открываются в ParaView; снимок экрана в results/paraview.png', auto: { markers: ['OUTPUT_VTK'] } },
        { id: 'o_anim', label: 'Анимация', result: 'Анимация распространения волн для задачи Сода и теста Торо 4', auto: { files: ['results/**/*.gif'] } },
        { id: 'o_report', label: 'Автоматический отчёт', result: 'Сводная таблица и рисунки собираются в один PDF или HTML-отчёт командой' }
      ]},
      { id: 'A', num: '13', req: false, title: 'Анализ программы', items: [
        { id: 'o_profile', label: 'Профилирование', result: 'perf или gprof: доля времени реконструкции, решателя Римана и шага по времени для каждой схемы; results/profile/',
          auto: { files: ['results/profile/*'] } },
        { id: 'o_bench', label: 'Стоимость шага', result: 'Время на одну ячейку за один шаг (нс) для всех схем и решателей; объяснение различий' },
        { id: 'o_sanit', label: 'Проверка памяти', result: 'Сборка с -fsanitize=address,undefined или valgrind: ошибок нет',
          auto: { checks: [{ type: 'grep', files: '**/CMakeLists.txt', re: 'fsanitize' }] } },
        { id: 'o_ci', label: 'Непрерывная интеграция', result: 'GitHub Actions: сборка и ctest при каждом коммите', auto: { files: ['.github/workflows/*'] } },
        { id: 'o_doc', label: 'Документация интерфейсов', result: 'Doxygen или аналог для интерфейсов решателя, реконструкции и схемы', auto: { files: ['**/Doxyfile'] } }
      ]},
      { id: 'M', num: '14', req: false, title: 'Параллельный расчёт', items: [
        { id: 'o_omp', label: 'OpenMP', result: 'Параллельный цикл по граням и ячейкам; сборка без OpenMP остаётся рабочей', auto: { markers: ['OMP_LOOP'] } },
        { id: 'o_mpi', label: 'MPI', result: 'Разбиение отрезка на подобласти, обмен фиктивными ячейками MPI_Isend / MPI_Irecv, общий шаг MPI_Allreduce',
          auto: { markers: ['HALO_EXCHANGE', 'GLOBAL_DT'] } },
        { id: 'o_parseq', label: 'Параллельный = последовательный', result: 'results/parallel/verification.txt: max_diff ≤ 1e-12',
          auto: { checks: [{ type: 'kv', file: 'results/parallel/verification.txt', key: 'max_diff', max: 1e-12 }] } },
        { id: 'o_speedup', label: 'Ускорение и эффективность', result: 'Сильная и слабая масштабируемость, линия идеального ускорения', auto: { files: ['results/parallel/*.png'] } }
      ]},
      { id: 'W', num: '15', req: false, title: 'Дополнительные схемы и задачи', items: [
        { id: 'o_fct', label: 'FCT (§24)', result: 'Схема с коррекцией потоков; сравнение с TVD на переносе ступеньки', auto: { markers: ['FCT'] } },
        { id: 'o_shuosher', label: 'Задача Шу — Ошера', result: 'Взаимодействие ударной волны с энтропийными волнами: ENO-3, WENO-5, ГКР при N = 200 и эталон N = 3200' },
        { id: 'o_blast', label: 'Взрывные волны Вудворда — Колеллы', result: 'Отражающие стенки, t = 0,038, сравнение схем по плотности' },
        { id: 'o_poslim', label: 'Сохранение положительности', result: 'Ограничитель Чжана — Шу для ENO и WENO на тесте Торо 2 без уменьшения шага', auto: { markers: ['POSITIVITY'] } },
        { id: 'o_roe_fail', label: 'Отказ решателя Роу', result: 'Тест Торо 1 без энтропийной поправки: скачок разрежения; тест Торо 2: отрицательное давление',
          auto: { checks: [{ type: 'rows', file: T, where: { scheme: 'godunov', flux: 'roe_nofix' }, need: { test: ['toro1'] } }] } },
        { id: 'o_2d', label: 'Двумерные расчёты', result: 'Расщепление Странга, двумерное условие Куранта, совпадение «вытянутой» одномерной задачи с одномерным расчётом',
          auto: { markers: ['CFL_2D', 'STRANG'] } },
        { id: 'o_cavity', label: 'Каверна (§23.18)', result: 'Схема Мак-Кормака, Re = 100, 400, 1000; профили на осях и таблицы Ghia, Ghia, Shin' }
      ]}
    ]
  };

  // плоский список пунктов
  function flat(spec) {
    var out = [];
    spec.blocks.forEach(function (b) {
      b.items.forEach(function (it, k) {
        it.block = b.id; it.blockNum = b.num; it.req = b.req; it.n = b.num + '.' + (k + 1);
        out.push(it);
      });
    });
    return out;
  }
  sem1.items = flat(sem1);
  sem1.progress = function (checked) {
    const required = sem1.items.filter(it => it.req);
    const optional = sem1.items.filter(it => !it.req);
    const main = required.filter(checked).length;
    const extra = optional.filter(checked);
    const percent = 60 * main / required.length + 40 * extra.length / optional.length;
    return {
      percent, extra,
      label: percent.toLocaleString('ru-RU', {maximumFractionDigits: 1}) + '%',
      total: (main + extra.length) + '/' + sem1.items.length,
      breakdown: 'обязательных ' + main + '/' + required.length + ' (вес 60%)' +
        ' · дополнительных ' + extra.length + '/' + optional.length + ' (вес 40%)'
    };
  };
  sem1.teacherSummary = function (marks) {
    const score = sem1.progress(it => marks?.[it.id]?.checked === true);
    return 'Преподаватель принял ' + score.total + ' · ' + score.label + ' · ' + score.breakdown +
      score.extra.map(it => ' · ✓ ' + it.n + ' ' + it.label).join('');
  };
  sem1.byId = {};
  sem1.items.forEach(function (it) { sem1.byId[it.id] = it; });
  sem1.markers = [];
  sem1.items.forEach(function (it) {
    ((it.auto && it.auto.markers) || []).forEach(function (m) { if (sem1.markers.indexOf(m) < 0) sem1.markers.push(m); });
  });

  window.CFD_ZACHET_SPEC = window.CFD_ZACHET_SPEC || {};
  window.CFD_ZACHET_SPEC.sem1 = sem1;
})();
