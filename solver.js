export const DEFAULT_RATIO = { H: 1, D: 2, V: 4 };
export const MAX_SIDE = 50;
const MOVE_NAMES = ["H", "D", "V"];

export function validateRatio(ratio) {
  if (
    !ratio ||
    MOVE_NAMES.some(
      (kind) => !Number.isSafeInteger(ratio[kind]) || ratio[kind] < 0,
    )
  ) {
    return {
      valid: false,
      message: "Введите три неотрицательных целых числа.",
    };
  }
  const sum = ratio.H + ratio.D + ratio.V;
  if (!Number.isSafeInteger(sum) || sum === 0) {
    return {
      valid: false,
      message:
        "Сумма коэффициентов должна быть положительным безопасным целым числом.",
    };
  }
  return { valid: true, sum };
}

export function validateDimensions(
  columns,
  rows,
  ratio = DEFAULT_RATIO,
  finish = { x: columns - 1, y: rows - 1 },
) {
  const checkedRatio = validateRatio(ratio);
  if (!checkedRatio.valid) return checkedRatio;
  if (
    !Number.isSafeInteger(columns) ||
    !Number.isSafeInteger(rows) ||
    columns < 1 ||
    rows < 1
  ) {
    return {
      valid: false,
      message: "Размеры должны быть положительными целыми числами.",
    };
  }
  const moves = columns * rows - 1;
  if (
    !Number.isSafeInteger(moves) ||
    moves < 1 ||
    moves % checkedRatio.sum !== 0
  ) {
    return {
      valid: false,
      message: `Число ходов a × b − 1 должно быть положительным и делиться на ${checkedRatio.sum}.`,
    };
  }
  const multiplier = moves / checkedRatio.sum;
  const quota = Object.fromEntries(
    MOVE_NAMES.map((kind) => [kind, ratio[kind] * multiplier]),
  );
  const fail = (message) => ({
    valid: false,
    message,
    quota,
    moves,
    multiplier,
  });
  if (
    !finish || !Number.isInteger(finish.x) || !Number.isInteger(finish.y) ||
    finish.x < 0 || finish.x >= columns || finish.y < 0 || finish.y >= rows ||
    (finish.x !== 0 && finish.x !== columns - 1 && finish.y !== 0 && finish.y !== rows - 1)
  ) return fail("Выберите финиш на границе доски.");
  if (finish.x === 0 && finish.y === 0)
    return fail("Это клетка старта. Финиш здесь потребовал бы повторного посещения клетки.");
  const parity = (value) => value % 2 ? "нечётное" : "чётное";
  if ((quota.H + quota.D) % 2 !== finish.x % 2) {
    return fail(`H + D = ${quota.H + quota.D} — ${parity(quota.H + quota.D)} число, а расстояние до этой клетки по горизонтали равно ${finish.x} — ${parity(finish.x)}. Чётность должна совпадать.`);
  }
  if ((quota.V + quota.D) % 2 !== finish.y % 2) {
    return fail(`V + D = ${quota.V + quota.D} — ${parity(quota.V + quota.D)} число, а расстояние до этой клетки по вертикали равно ${finish.y} — ${parity(finish.y)}. Чётность должна совпадать.`);
  }
  const sameColor = (finish.x + finish.y) % 2 === 0;
  if ((quota.H + quota.V) % 2 !== (sameColor ? 0 : 1)) {
    return fail("Чётность H + V должна соответствовать цветам углов.");
  }
  if (quota.H + quota.D < finish.x)
    return fail(`По горизонтали нужно пройти ${finish.x} клеток, но H + D = ${quota.H + quota.D}: ходов недостаточно.`);
  if (quota.V + quota.D < finish.y)
    return fail(`По вертикали нужно пройти ${finish.y} клеток, но V + D = ${quota.V + quota.D}: ходов недостаточно.`);
  // Alternating row/column degree sums include both endpoint colors.
  const minH = Math.abs(columns * (rows % 2) - Number(finish.y % 2 === 0));
  const minV = Math.abs(rows * (columns % 2) - Number(finish.x % 2 === 0));
  if (quota.H < minH) return fail(`Для этого финиша необходимо H ≥ ${minH}. Задано H = ${quota.H}.`);
  if (quota.V < minV) return fail(`Для этого финиша необходимо V ≥ ${minV}. Задано V = ${quota.V}.`);
  if (finish.x === columns - 1 && finish.y === rows - 1) {
    if (quota.H === 0 && quota.D < (columns - 1) * rows / 2)
      return fail(`При H = 0 для финиша в верхнем правом углу необходимо D ≥ (a − 1) × b / 2 = ${(columns - 1) * rows / 2}.`);
    // With b divisible by 4 the two-row bands force one extra full pass:
    // the natural snake ends in the top-left corner, so finishing top-right
    // needs (a − 1) more diagonals. Verified by exhaustive search on small
    // boards (4 and 8 rows); for b ≡ 2 (mod 4) the base bound is already tight.
    if (quota.H === 0 && rows % 4 === 0) {
      const required = (columns - 1) * (rows / 2 + 1);
      if (quota.D < required)
        return fail(`При H = 0 и b = ${rows} (b кратно 4) для финиша в верхнем правом углу необходимо D ≥ (a − 1) × (b/2 + 1) = ${required}. Задано D = ${quota.D}.`);
    }
    // An even-height board splits into b/2 two-row bands. Without horizontal
    // moves a band between columns s and t has exactly |s − t| + 1 vertical
    // moves, and adjacent bands differ by one column. Summing the signed
    // horizontal displacements over the whole path gives V ≥ a.
    // The bound is tight: with k = b/2 passes the first contributes 1
    // vertical, each of the k − 2 middle passes contributes 2, and the last
    // contributes 1 + a − 2(k − 1); the total is a. For k = 1 only the pass
    // to the opposite edge remains, so V = a and D = a − 1.
    if (quota.H === 0 && rows % 2 === 0 && quota.V < columns)
      return fail(`При H = 0 и чётном b доска состоит из b/2 полос по две строки. В полосе между столбцами s и t нужно |s − t| + 1 вертикальных ходов, а соседние полосы соединяются диагональю со сдвигом на один столбец. Поэтому для финиша в верхнем правом углу необходимо V ≥ a = ${columns}. Задано V = ${quota.V}.`);
    if (quota.V === 0 && quota.D < (rows - 1) * columns / 2)
      return fail(`При V = 0 для финиша в верхнем правом углу необходимо D ≥ (b − 1) × a / 2 = ${(rows - 1) * columns / 2}.`);
    // Transposing the board swaps H with V and a with b, so the zero-horizontal
    // bounds above also apply to V = 0. Making them explicit closes quotas that
    // used to pass every arithmetic check although no route exists.
    if (quota.V === 0 && columns % 4 === 0) {
      const required = (rows - 1) * (columns / 2 + 1);
      if (quota.D < required)
        return fail(`При V = 0 и a = ${columns} (a кратно 4) для финиша в верхнем правом углу необходимо D ≥ (b − 1) × (a/2 + 1) = ${required}. Задано D = ${quota.D}.`);
    }
    if (quota.V === 0 && columns % 2 === 0 && quota.H < rows)
      return fail(`При V = 0 и чётном a доска состоит из a/2 полос по два столбца. В полосе между строками s и t нужно |s − t| + 1 горизонтальных ходов, а соседние полосы соединяются диагональю со сдвигом на одну строку. Поэтому для финиша в верхнем правом углу необходимо H ≥ b = ${rows}. Задано H = ${quota.H}.`);
    // On a 3×3 board the first orthogonal move determines the rest of the
    // path: it must pass the top-left corner and the bottom row, so only the
    // two 1:3 layouts can finish in the top-right corner. Exhaustive search
    // confirms that (H, V) = (4, 4) never reaches it.
    if (
      columns === 3 &&
      rows === 3 &&
      quota.D === 0 &&
      !(
        (quota.H === 6 && quota.V === 2) ||
        (quota.H === 2 && quota.V === 6)
      )
    )
      return fail(`Для квадрата 3 × 3 без диагональных ходов возможны только раскладки H = 6, V = 2 или H = 2, V = 6 (соотношение 1 : 3). Задано H = ${quota.H}, V = ${quota.V}.`);
    // The same exhaustive search for 3 × 4: without diagonals only the column
    // snake (H = 2, V = 9) and the two mirrored zigzags (H = 6, V = 5) reach
    // the top-right corner; every other D = 0 quota finishes elsewhere.
    if (
      columns === 3 &&
      rows === 4 &&
      quota.D === 0 &&
      !(
        (quota.H === 2 && quota.V === 9) ||
        (quota.H === 6 && quota.V === 5)
      )
    )
      return fail(`Для доски 3 × 4 без диагональных ходов финиш в верхнем правом углу возможен только при H = 2, V = 9 или H = 6, V = 5. Задано H = ${quota.H}, V = ${quota.V}.`);
  }
  // If the path changes columns exactly a − 1 times, the column walk visits a
  // distinct column at every change, so each column is covered by a single
  // vertical run over all its rows. Such a run starts at an edge cell of the
  // column, and a diagonal entry would start one row away from the previous
  // column's edge cell — impossible once b ≥ 3. Hence equality forces D = 0.
  // Two-row boards are a genuine exception: every cell of a two-cell column
  // is an edge cell (3 × 2 with quotas 0 : 2 : 3 has a route).
  if (rows >= 3 && quota.H + quota.D === columns - 1 && quota.D > 0)
    return fail(`Если H + D = a − 1 = ${columns - 1}, все переходы между столбцами должны быть горизонтальными: каждый столбец проходится одним вертикальным проходом от края до края, и диагональный вход попадает в клетку, с которой весь столбец обойти нельзя. Задано D = ${quota.D} при H + D = ${quota.H + quota.D}.`);
  if (columns >= 3 && quota.V + quota.D === rows - 1 && quota.D > 0)
    return fail(`Если V + D = b − 1 = ${rows - 1}, все переходы между строками должны быть вертикальными: каждая строка проходится одним горизонтальным проходом от края до края, и диагональный вход попадает в клетку, с которой всю строку обойти нельзя. Задано D = ${quota.D} при V + D = ${quota.V + quota.D}.`);
  const topRight = finish.x === columns - 1 && finish.y === rows - 1;
  // On a two-column board every horizontal cut between rows is crossed an
  // odd number of times. Only two vertical and two diagonal edges cross a
  // cut, so its crossing count is 1 or 3. If p cuts are crossed by exactly
  // one diagonal, then p ≤ min(D, 2(b − 1) − D) and V differs from b − 1 by
  // at most p. This closes every two-column quota the other checks miss.
  if (topRight && columns === 2) {
    const cuts = rows - 1;
    const room = Math.min(quota.D, 2 * cuts - quota.D);
    if (Math.abs(quota.V - cuts) > room)
      return fail(`На доске из двух столбцов каждая перегородка между строками пересекается нечётное число раз, а не больше трёх. Если p перегородок пересечены ровно одной диагональю, то p ≤ min(D, 2(b − 1) − D) = ${room} и |V − (b − 1)| ≤ p. Задано V = ${quota.V} при b = ${rows}.`);
  }
  if (topRight && rows === 2) {
    const cuts = columns - 1;
    const room = Math.min(quota.D, 2 * cuts - quota.D);
    if (Math.abs(quota.H - cuts) > room)
      return fail(`На доске из двух строк каждая перегородка между столбцами пересекается нечётное число раз, а не больше трёх. Если p перегородок пересечены ровно одной диагональю, то p ≤ min(D, 2(a − 1) − D) = ${room} и |H − (a − 1)| ≤ p. Задано H = ${quota.H} при a = ${columns}.`);
  }
  // Split the route into maximal horizontal runs inside rows. There are
  // V + D + 1 runs and thus 2(V + D + 1) run ends. In each row at least two
  // of them sit in the edge columns, so at most 2(V + D + 1 − b) sit
  // elsewhere. For a ≥ 3 every diagonal has at least one end in a non-edge
  // column, and distinct diagonals use distinct run ends. Hence
  // D ≤ 2(V + D + 1 − b), that is D + 2V ≥ 2(b − 1).
  if (
    topRight &&
    columns >= 3 &&
    quota.D + 2 * quota.V < 2 * (rows - 1)
  )
    return fail(`Горизонтальные пробеги по строкам дают оценку D + 2V ≥ 2(b − 1) = ${2 * (rows - 1)}. Задано D + 2V = ${quota.D + 2 * quota.V}.`);
  // With exactly one downward step the row walk is monotone except for one
  // excursion: some two adjacent rows are split into two horizontal runs
  // each, every other row into one full-width run. There are at most four
  // non-edge run ends, so D ≤ 4. Equality would use each of them on a
  // different diagonal; following the chain of the four split runs then
  // forces a diagonal from a non-edge end into a full-width row. That is
  // only possible when a split touches the edge, which leaves just one
  // non-edge end, a contradiction. Hence D ≤ 3. The transposed statement
  // gives the same bound for exactly one left step.
  if (
    topRight &&
    columns >= 3 &&
    quota.V + quota.D === rows + 1 &&
    quota.D > 3
  )
    return fail(`Ровно один спуск по строкам допускает не более трёх диагональных ходов. Задано D = ${quota.D} при V + D = b + 1 = ${rows + 1}.`);
  if (
    topRight &&
    rows >= 3 &&
    quota.H + quota.D === columns + 1 &&
    quota.D > 3
  )
    return fail(`Ровно один возврат влево допускает не более трёх диагональных ходов. Задано D = ${quota.D} при H + D = a + 1 = ${columns + 1}.`);
  // Boundary parity: with an even number of columns, every street between
  // rows is crossed an odd number of times. Column c crosses street k
  // vertically iff its vertical-run boundary is NOT on that street, so
  // v_k = a - beta_k with sum(beta) = H + D + 1 - a. Oddness of c_k forces
  // beta_k + d_k odd on every street, hence b - 1 <= H + 2D + 1 - a.
  if (
    topRight &&
    columns % 2 === 0 &&
    quota.H + 2 * quota.D < columns + rows - 2
  )
    return fail(`При чётном a каждая из b − 1 улиц между строками пересекается нечётное число раз. Столбец пересекает улицу k вертикальным ходом ровно тогда, когда граница между его вертикальными пробегами лежит не на этой улице: v_k = a − β_k, где β_k — число столбцов с границей на улице k, а Σβ_k = H + D + 1 − a. Нечётность пересечений при чётном a требует на каждой улице либо границы столбца, либо диагонали, откуда b − 1 ≤ H + 2D + 1 − a и H + 2D ≥ a + b − 2 = ${columns + rows - 2}. Задано H + 2D = ${quota.H + 2 * quota.D}.`);
  if (
    topRight &&
    rows % 2 === 0 &&
    quota.V + 2 * quota.D < columns + rows - 2
  )
    return fail(`При чётном b каждая из a − 1 улиц между столбцами пересекается нечётное число раз. Строка пересекает улицу j горизонтальным ходом ровно тогда, когда граница между её горизонтальными пробегами лежит не на этой улице: h_j = b − β_j, где β_j — число строк с границей на улице j, а Σβ_j = V + D + 1 − b. Нечётность пересечений при чётном b требует на каждой улице либо границы строки, либо диагонали, откуда a − 1 ≤ V + 2D + 1 − b и V + 2D ≥ a + b − 2 = ${columns + rows - 2}. Задано V + 2D = ${quota.V + 2 * quota.D}.`);
  // Equality case of the run bound (D + 2V = 2(b - 1), a = 4): every
  // diagonal joins an edge column to its neighbour, V-moves stay in the edge
  // columns, and rows are full or split as [0,1]|[2,3]. Half-chain coverage
  // is then possible only for the row snake D = 0, V = b - 1.
  if (
    topRight &&
    columns === 4 &&
    quota.D + 2 * quota.V === 2 * (rows - 1) &&
    !(quota.D === 0 && quota.V === rows - 1)
  )
    return fail(`Равенство D + 2V = 2(b − 1) = ${2 * (rows - 1)} превращает оценку горизонтальных пробегов в точную: каждая диагональ одним концом стоит в крайнем столбце, V-ходы лежат в крайних столбцах, а каждая строка либо полная, либо разрезана ровно как [0,1]|[2,3]. Путь переключается между левой половиной (столбцы 0,1) и правой (2,3) только в полных строках, и интервалы строк левых и правых цепочек покрывают доску лишь при D = 0 и V = b − 1 — змейка по строкам. Задано D = ${quota.D}, V = ${quota.V}.`);
  if (
    topRight &&
    rows === 4 &&
    quota.D + 2 * quota.H === 2 * (columns - 1) &&
    !(quota.D === 0 && quota.H === columns - 1)
  )
    return fail(`Равенство D + 2H = 2(a − 1) = ${2 * (columns - 1)} превращает оценку вертикальных пробегов в точную: каждая диагональ одним концом стоит в крайней строке, H-ходы лежат в крайних строках, а каждый столбец либо полный, либо разрезан ровно как [0,1]|[2,3]. Путь переключается между нижней половиной (строки 0,1) и верхней (2,3) только в полных столбцах, и интервалы столбцов нижних и верхних цепочек покрывают доску лишь при D = 0 и H = a − 1 — змейка по столбцам. Задано D = ${quota.D}, H = ${quota.H}.`);
  // Two downs on a 4-column board force D <= 6: the defect identity gives at
  // most one "defect" (an inner-inner diagonal or a singleton edge run), and
  // both placements are rejected by switch parity and interval coverage.
  if (
    topRight &&
    columns === 4 &&
    quota.V + quota.D === rows + 3 &&
    quota.D >= 7
  )
    return fail(`При a = 4 и ровно двух спусках (V + D = b + 3 = ${rows + 3}) диагоналей не больше шести. Подсчёт некрайних концов пробегов даёт 4t − D = (диагонали 1↔2) + 2·(V-ходы в столбцах 1,2) + (одноклеточные краевые пробеги), то есть не больше единицы при D ≥ 7; чётность переключений между половинами {0,1} и {2,3} запрещает вариант без дефекта, а покрытие строк интервалами — вариант с дефектом. Задано D = ${quota.D}.`);
  if (
    topRight &&
    rows === 4 &&
    quota.H + quota.D === columns + 3 &&
    quota.D >= 7
  )
    return fail(`При b = 4 и ровно двух возвратах влево (H + D = a + 3 = ${columns + 3}) диагоналей не больше шести — транспонированный вариант предыдущего правила. Задано D = ${quota.D}.`);
  // Three downs on a 4-column board force D <= 9: with two defects (the
  // defect identity) every switch layout fails — parity with one full row,
  // or interval coverage that strands the right parts of middle rows.
  if (
    topRight &&
    columns === 4 &&
    quota.V + quota.D === rows + 5 &&
    quota.D >= 10
  )
    return fail(`При a = 4 и ровно трёх спусках (V + D = b + 5 = ${rows + 5}) диагоналей не больше девяти. Тождество дефектов (пункт 20) даёт не более двух дефектов — диагоналей 1↔2, внутренних V-ходов или одноклеточных краевых пробегов; при таком бюджете переключений между половинами {0,1} и {2,3} не хватает (максимум три при двух диагоналях 1↔2 и одном полном пробеге), а варианты с одним переключением или с однотипными переключениями не покрывают правые части средних строк. Задано D = ${quota.D}.`);
  if (
    topRight &&
    rows === 4 &&
    quota.H + quota.D === columns + 5 &&
    quota.D >= 10
  )
    return fail(`При b = 4 и ровно трёх возвратах влево (H + D = a + 5 = ${columns + 5}) диагоналей не больше девяти — транспонированный вариант предыдущего правила. Задано D = ${quota.D}.`);
  // Item 14: without diagonals the H : V layout law is exact and proven —
  // the return budget, the parity of returns and the streets bound close
  // every remaining diagonal-free gap.
  if (topRight && quota.D === 0) {
    const l = (quota.H - (columns - 1)) / 2;
    const d = (quota.V - (rows - 1)) / 2;
    if (columns % 2 === 1 && l % 2 === 1)
      return fail(`Без диагоналей при нечётном a возвраты влево l = (H − (a − 1)) / 2 = ${l} должны быть чётными (инвариант площади, пункт 14). Задано H = ${quota.H}.`);
    if (rows % 2 === 1 && d % 2 === 1)
      return fail(`Без диагоналей при нечётном b спуски d = (V − (b − 1)) / 2 = ${d} должны быть чётными (инвариант площади, пункт 14). Задано V = ${quota.V}.`);
    if (columns % 2 === 0 && l % 2 === 1 && rows % 4 !== 3)
      return fail(`Без диагоналей при чётном a возвраты влево нечётны только при b ≡ 3 (mod 4); здесь b = ${rows}, поэтому l = (H − (a − 1)) / 2 = ${l} должно быть чётным (пункт 14). Задано H = ${quota.H}.`);
    if (rows % 2 === 0 && d % 2 === 1 && columns % 4 !== 3)
      return fail(`Без диагоналей при чётном b спуски d = (V − (b − 1)) / 2 = ${d} нечётны только при a ≡ 3 (mod 4); здесь a = ${columns}, поэтому d должно быть чётным (пункт 14). Задано V = ${quota.V}.`);
    if (columns % 2 === 0 && d > (rows - 1) * (columns - 2) / 2)
      return fail(`Без диагоналей при чётном a каждая из b − 1 улиц между строками пересекается нечётно и не более a − 1 раз: 2d + (b − 1) ≤ (b − 1)(a − 1), откуда d ≤ (b − 1)(a − 2) / 2 = ${(rows - 1) * (columns - 2) / 2} (правило улиц, пункт 14). Задано d = ${d}.`);
    if (rows % 2 === 0 && l > (columns - 1) * (rows - 2) / 2)
      return fail(`Без диагоналей при чётном b каждая из a − 1 улиц между столбцами пересекается нечётно и не более b − 1 раз: 2l + (a − 1) ≤ (a − 1)(b − 1), откуда l ≤ (a − 1)(b − 2) / 2 = ${(columns - 1) * (rows - 2) / 2} (правило улиц, пункт 14). Задано l = ${l}.`);
  }
  if (
    quota.H > (columns - 1) * rows ||
    quota.V > columns * (rows - 1) ||
    quota.D > 2 * (columns - 1) * (rows - 1)
  ) {
    return fail(
      "На доске недостаточно различных соседних пар для заданного количества ходов.",
    );
  }
  if (quota.H + quota.V < (sameColor ? 2 : 1)) {
    return fail(
      "Для посещения клеток обоих цветов нужны горизонтальные или вертикальные ходы.",
    );
  }
  return { valid: true, moves, multiplier, quota, sameColor };
}

export function getFinishCells(columns, rows, ratio, finishes = []) {
  if (!Number.isSafeInteger(columns) || !Number.isSafeInteger(rows) ||
    columns < 1 || rows < 1 || columns > MAX_SIDE || rows > MAX_SIDE) return [];
  const available = new Set(finishes.map(({ finish }) => `${finish.x},${finish.y}`));
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
    if (x !== 0 && x !== columns - 1 && y !== 0 && y !== rows - 1) continue;
    const solved = available.has(`${x},${y}`);
    const checked = validateDimensions(columns, rows, ratio, { x, y });
    cells.push({ x, y, available: solved, reason: solved ? "Есть проверенный маршрут." :
      checked.valid ? "маршрут пока не найден; это не доказательство невозможности" : checked.message });
  }
  return cells;
}

export function verifyRoute(
  columns,
  rows,
  path,
  quota = validateDimensions(columns, rows).quota,
  finish = { x: columns - 1, y: rows - 1 },
) {
  const counts = { H: 0, V: 0, D: 0 };
  const fail = (message) => ({ valid: false, counts, message });
  if (!Array.isArray(path) || path.length !== columns * rows)
    return fail("Посещены не все клетки.");
  if (
    path[0]?.x !== 0 ||
    path[0]?.y !== 0 ||
    path.at(-1)?.x !== finish.x ||
    path.at(-1)?.y !== finish.y
  )
    return fail("Неверные начало или конец маршрута.");
  const seen = new Set();
  for (let i = 0; i < path.length; i++) {
    const { x, y } = path[i];
    if (
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      x < 0 ||
      x >= columns ||
      y < 0 ||
      y >= rows
    )
      return fail("Маршрут выходит за границы поля.");
    const cell = y * columns + x;
    if (seen.has(cell))
      return fail("В маршруте есть повторное посещение клетки.");
    seen.add(cell);
    if (i === 0) continue;
    const dx = Math.abs(x - path[i - 1].x),
      dy = Math.abs(y - path[i - 1].y);
    if (dx > 1 || dy > 1 || dx + dy === 0)
      return fail("Ход должен вести в соседнюю клетку.");
    counts[dx && dy ? "D" : dx ? "H" : "V"]++;
  }
  if (!quota || MOVE_NAMES.some((kind) => counts[kind] !== quota[kind]))
    return fail("Количество ходов не совпадает с заданным соотношением.");
  return { valid: true, counts };
}

export const PATTERNS = {
  HVHV: [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, 1],
  ],
  HDHD: [
    [1, 0],
    [-1, 1],
    [1, 0],
    [-1, 1],
  ],
  VDVD: [
    [0, 1],
    [1, -1],
    [0, 1],
    [-1, 1],
  ],
  VDVH: [
    [0, 1],
    [1, -1],
    [0, 1],
    [1, 0],
  ],
  HDHH: [
    [1, 0],
    [-1, 1],
    [1, 0],
    [1, 0],
  ],
  VHVH: [[0, 1], [1, 0], [0, -1], [1, 0]],
  VHVV: [[0, 1], [1, 0], [0, -1], [0, -1]],
  VHVD: [[0, 1], [1, 0], [0, -1], [1, -1]],
  DHDH: [[1, 1], [-1, 0], [1, -1], [1, 0]],
  DHDV: [[1, 1], [-1, 0], [1, -1], [0, -1]],
};

// Feasible strip allocations, scanned exactly like constructStrips does:
// `through` counts descending with the parity fix, `hdCaps` descending. The
// first entry is the allocation the template route uses.
function stripAllocations(columns, rows, quota) {
  const stripCount = Math.floor(columns / 2), tail = columns % 2;
  if (!stripCount || rows < 2) return [];
  const evenRows = rows % 2 === 0;
  const blocksPerStrip = Math.floor((rows - 1) / 2);
  const bridges = stripCount - 1 + tail;
  const allocations = [];
  for (let through = stripCount; through >= 0; through--) {
    if (through % 2 !== 1 - tail) continue;
    const returns = stripCount - through;
    for (let hdCaps = evenRows ? through : 0; hdCaps >= 0; hdCaps--) {
      const baseH = returns + bridges + (evenRows ? 2 * hdCaps : through);
      const horizontalBlocks = (quota.H - baseH) / 2;
      const vd = through * blocksPerStrip - horizontalBlocks;
      const diagonalPairs = (quota.D - (evenRows ? through : 0)) / 2 - vd;
      const minHd = Math.max(0, diagonalPairs - returns * (rows - 1));
      const maxHd = Math.min(horizontalBlocks, diagonalPairs);
      if (
        !Number.isInteger(horizontalBlocks) ||
        !Number.isInteger(diagonalPairs) ||
        horizontalBlocks < 0 ||
        vd < 0 ||
        minHd > maxHd
      )
        continue;
      const hd = quota.V >= quota.D ? minHd : maxHd;
      allocations.push({
        through,
        hdCaps,
        HVHV: horizontalBlocks - hd,
        HDHD: hd,
        VDVD: vd,
        laceDiagonals: diagonalPairs - hd,
      });
    }
  }
  return allocations;
}

function constructStrips(columns, rows, quota, deadline) {
  if (performance.now() >= deadline) return null;
  const stripCount = Math.floor(columns / 2),
    tail = columns % 2;
  if (!stripCount || rows < 2) return null;
  const evenRows = rows % 2 === 0;
  const blocksPerStrip = Math.floor((rows - 1) / 2);
  const bridges = stripCount - 1 + tail;
  const allocation = stripAllocations(columns, rows, quota)[0];
  if (!allocation) return null;
  const path = [],
    segments = [],
    remaining = { ...quota };
  let flipped = false;
  for (let strip = 0; strip < stripCount; strip++) {
    const fromIndex = path.length;
    const cells = [{ x: 0, y: 0 }];
    const add = (dx, dy) => {
      const previous = cells.at(-1);
      cells.push({ x: previous.x + dx, y: previous.y + dy });
      remaining[dx && dy ? "D" : dx ? "H" : "V"]--;
    };
    const isThrough = strip < allocation.through,
      patterns = [];
    let exitPattern;
    if (isThrough) {
      for (let block = 0; block < blocksPerStrip; block++) {
        const pattern =
          allocation.HVHV + allocation.HDHD > 0
            ? allocation.HVHV > 0 &&
              (remaining.V >= remaining.D || allocation.HDHD === 0)
              ? "HVHV"
              : "HDHD"
            : "VDVD";
        patterns.push(pattern);
        allocation[pattern]--;
        for (const [dx, dy] of PATTERNS[pattern]) add(dx, dy);
      }
      if (evenRows) {
        exitPattern = allocation.hdCaps > 0 ? "HDHH" : "VDVH";
        if (allocation.hdCaps > 0) allocation.hdCaps--;
        for (const [dx, dy] of PATTERNS[exitPattern].slice(0, 3)) add(dx, dy);
      } else {
        add(1, 0);
        exitPattern = "HH";
      }
    } else {
      const diagonals = Math.min(rows - 1, allocation.laceDiagonals);
      allocation.laceDiagonals -= diagonals;
      const verticals = rows - 1 - diagonals;
      for (let i = 0; i < diagonals; i++) add(cells.at(-1).x === 0 ? 1 : -1, 1);
      for (let i = 0; i < verticals; i++) add(0, 1);
      add(cells.at(-1).x === 0 ? 1 : -1, 0);
      for (let i = 0; i < verticals; i++) add(0, -1);
      for (let i = 0; i < diagonals; i++)
        add(cells.at(-1).x === 0 ? 1 : -1, -1);
      patterns.push(
        "D".repeat(diagonals) +
          "V".repeat(verticals) +
          "H" +
          "V".repeat(verticals) +
          "D".repeat(diagonals),
      );
    }
    path.push(
      ...cells.map(({ x, y }) => ({
        x: strip * 2 + x,
        y: flipped ? rows - 1 - y : y,
      })),
    );
    segments.push({
      kind: "strip",
      fromIndex,
      toIndex: path.length - 1,
      direction: isThrough ? (flipped ? "down" : "up") : "return",
      patterns,
      exitPattern,
    });
    if (isThrough) flipped = !flipped;
    if (strip < bridges) remaining.H--;
  }
  if (tail) {
    const fromIndex = path.length;
    for (let y = 0; y < rows; y++) path.push({ x: columns - 1, y });
    segments.push({
      kind: "final-column",
      fromIndex,
      toIndex: path.length - 1,
      direction: "up",
    });
  }
  return { path, segments };
}

// Lazy lexicographic combinations of k indices out of n; null when exhausted.
function makeCombinationIter(n, k) {
  if (k > n) return null;
  const index = Array.from({ length: k }, (_, i) => i);
  let started = false;
  return () => {
    if (!started) {
      started = true;
      return index.slice();
    }
    for (let i = k - 1; i >= 0; i--) {
      if (index[i] < n - k + i) {
        index[i]++;
        for (let j = i + 1; j < k; j++) index[j] = index[j - 1] + 1;
        return index.slice();
      }
    }
    return null;
  };
}

// Builds a strip route from an explicit plan: which slabs are lace, the block
// pattern sequence for through slabs, the exit pattern per through slab and
// the diagonal-pair count per lace slab. Returns null when the plan is not
// geometrically continuous; the caller re-checks every result with
// verifyRoute anyway, so an invalid plan can never reach the interface.
function buildStripsPlan(columns, rows, allocation, plan) {
  const stripCount = Math.floor(columns / 2), tail = columns % 2;
  const evenRows = rows % 2 === 0;
  const blocksPerStrip = Math.floor((rows - 1) / 2);
  const path = [];
  let flipped = false;
  let blockIndex = 0, capIndex = 0, laceIndex = 0;
  for (let strip = 0; strip < stripCount; strip++) {
    const baseX = strip * 2;
    const local = [{ x: 0, y: 0 }];
    const add = (dx, dy) => {
      const previous = local.at(-1);
      local.push({ x: previous.x + dx, y: previous.y + dy });
    };
    if (!plan.lace[strip]) {
      for (let block = 0; block < blocksPerStrip; block++) {
        const pattern = plan.blocks[blockIndex++];
        for (const [dx, dy] of PATTERNS[pattern]) add(dx, dy);
      }
      if (evenRows) {
        for (const [dx, dy] of PATTERNS[plan.caps[capIndex++]].slice(0, 3))
          add(dx, dy);
      } else {
        add(1, 0);
      }
    } else {
      const pairs = plan.lacePairs[laceIndex++];
      const verticals = rows - 1 - pairs;
      for (let i = 0; i < pairs; i++) add(local.at(-1).x === 0 ? 1 : -1, 1);
      for (let i = 0; i < verticals; i++) add(0, 1);
      add(local.at(-1).x === 0 ? 1 : -1, 0);
      for (let i = 0; i < verticals; i++) add(0, -1);
      for (let i = 0; i < pairs; i++) add(local.at(-1).x === 0 ? 1 : -1, -1);
    }
    const global = local.map(({ x, y }) => ({
      x: baseX + x,
      y: flipped ? rows - 1 - y : y,
    }));
    // Slabs are entered through a horizontal bridge from the previous cell.
    const previous = path.at(-1);
    if (
      previous &&
      (global[0].x - previous.x !== 1 || global[0].y !== previous.y)
    )
      return null;
    path.push(...global);
    if (!plan.lace[strip]) flipped = !flipped;
  }
  const last = path.at(-1);
  if (tail) {
    // The final column starts at the bottom row, so the last slab has to
    // exit on it; the column itself ends in the top-right corner.
    if (last.x !== columns - 2 || last.y !== 0) return null;
    for (let y = 0; y < rows; y++) path.push({ x: columns - 1, y });
  } else if (last.x !== columns - 1 || last.y !== rows - 1) {
    return null;
  }
  return path;
}

// Deterministic generator of alternative strip routes: the same allocation
// math as the template, but with different lace-slab positions, lace diagonal
// splits, block pattern orders and exit caps. Candidates are capped per
// family so the pool mixes all families, and generation stops at the deadline
// or when the storage limit is reached.
function collectStripVariants(columns, rows, quota, deadline, tryAdd) {
  const stripCount = Math.floor(columns / 2);
  if (!stripCount || rows < 2) return;
  const evenRows = rows % 2 === 0;
  const blocksPerStrip = Math.floor((rows - 1) / 2);
  const families = [];
  for (const allocation of stripAllocations(columns, rows, quota)) {
    const throughBlocks = allocation.through * blocksPerStrip;
    if (allocation.HVHV + allocation.HDHD + allocation.VDVD !== throughBlocks)
      continue;
    // Lace slabs at the very end reproduce the template layout; the remaining
    // combinations come in lexicographic order.
    const returns = stripCount - allocation.through;
    const laceCombos = [];
    const templateCombo = Array.from(
      { length: returns },
      (_, i) => stripCount - returns + i,
    );
    laceCombos.push(templateCombo);
    const laceIter = makeCombinationIter(stripCount, returns);
    if (laceIter) {
      let combo;
      while ((combo = laceIter()) !== null && laceCombos.length < 4) {
        if (combo.some((value, i) => value !== templateCombo[i]))
          laceCombos.push(combo);
      }
    }
    // Split the lace diagonal pairs over the lace slabs; the greedy split of
    // the template comes first.
    const pairComps = [];
    {
      const greedy = [];
      let left = allocation.laceDiagonals;
      for (let i = 0; i < returns; i++) {
        const take = Math.min(rows - 1, left);
        greedy.push(take);
        left -= take;
      }
      pairComps.push(greedy);
      const rec = (slots, left, prefix) => {
        if (pairComps.length >= 2 || performance.now() >= deadline) return;
        if (slots === 0) {
          if (left === 0 && prefix.some((value, i) => value !== greedy[i]))
            pairComps.push(prefix);
          return;
        }
        for (let take = Math.min(rows - 1, left); take >= 0; take--) {
          if (performance.now() >= deadline) return;
          rec(slots - 1, left - take, [...prefix, take]);
          if (pairComps.length >= 2) return;
        }
      };
      rec(returns, allocation.laceDiagonals, []);
    }
    // Exit patterns for even heights: the template puts all HDHH caps first.
    const capMasks = [];
    if (evenRows) {
      const first = Array.from({ length: allocation.through }, (_, i) =>
        i < allocation.hdCaps ? "HDHH" : "VDVH",
      );
      capMasks.push(first);
      if (allocation.hdCaps > 0 && allocation.hdCaps < allocation.through) {
        const shifted = Array.from({ length: allocation.through }, (_, i) =>
          i === allocation.through - 1 && i < allocation.hdCaps
            ? "VDVH"
            : i < allocation.hdCaps
              ? "HDHH"
              : i === allocation.hdCaps
                ? "HDHH"
                : "VDVH",
        );
        capMasks.push(shifted);
      }
    } else {
      capMasks.push([]);
    }
    for (const lace of laceCombos)
      for (const lacePairs of pairComps)
        for (const caps of capMasks)
          families.push({
            allocation,
            lace: Array.from({ length: stripCount }, (_, i) => lace.includes(i)),
            lacePairs,
            caps,
          });
  }
  // Round-robin over the families; each round takes the next block
  // arrangement so the pool mixes families and block orders.
  const iters = families.map(({ allocation }) =>
    makeCombinationIter(
      allocation.through * blocksPerStrip,
      allocation.HVHV,
    ),
  );
  for (let round = 0; ; round++) {
    if (performance.now() >= deadline) return;
    let progressed = false;
    for (let f = 0; f < families.length; f++) {
      if (performance.now() >= deadline) return;
      const next = iters[f] ? iters[f]() : null;
      if (!next) continue;
      progressed = true;
      const { allocation, lace, lacePairs, caps } = families[f];
      const blocks = Array.from(
        { length: allocation.through * blocksPerStrip },
        () => "VDVD",
      );
      for (const index of next) blocks[index] = "HVHV";
      let placed = 0;
      for (let index = 0; index < blocks.length && placed < allocation.HDHD; index++)
        if (blocks[index] === "VDVD") {
          blocks[index] = "HDHD";
          placed++;
        }
      const plan = { lace, lacePairs, caps, blocks };
      const path = buildStripsPlan(columns, rows, allocation, plan);
      if (!path) continue;
      if (tryAdd(path)) return;
    }
    if (!progressed) return;
  }
}

// The two-row band is the key to zero-horizontal boards. With only vertical
// and diagonal moves its Hamiltonian path is unique for every allowed pair of
// end columns: s is the bottom start, t the top finish, and the band spends
// |s − t| + 1 vertical moves. These helpers build that path in linear time.
function buildBandLeft(s) {
  const cells = [];
  let x = s,
    y = 0;
  cells.push({ x, y });
  while (x > 0) {
    x--;
    y = 1 - y;
    cells.push({ x, y });
  }
  y = 1 - y;
  cells.push({ x: 0, y });
  while (x < s) {
    x++;
    y = 1 - y;
    cells.push({ x, y });
  }
  return cells;
}

function appendBandRight(columns, cells, t) {
  if (t === columns - 1) {
    cells.push({ x: t, y: 1 });
    return cells;
  }
  const width = columns - 1 - t;
  for (let step = 1; step <= width; step++)
    cells.push({ x: t + step, y: step % 2 });
  let x = columns - 1,
    y = width % 2 ? 0 : 1;
  cells.push({ x, y });
  for (let step = 0; step < width; step++) {
    x--;
    y = 1 - y;
    cells.push({ x, y });
  }
  return cells;
}

function buildBandRight(columns, s, t) {
  const cells = buildBandLeft(s);
  for (let x = s + 1; x <= t; x++) {
    cells.push({ x, y: 0 });
    if (x < t) cells.push({ x, y: 1 });
  }
  return appendBandRight(columns, cells, t);
}

function buildBandPath(columns, s, t) {
  if (s === t)
    return s === 0
      ? appendBandRight(columns, [{ x: 0, y: 0 }], 0)
      : buildBandLeft(columns - 1);
  if (s < t) return buildBandRight(columns, s, t);
  // Mirroring keeps the bottom-left start and the top finish at the required
  // columns, and swaps only the direction of the diagonals.
  return buildBandRight(columns, columns - 1 - s, columns - 1 - t).map(
    ({ x, y }) => ({ x: columns - 1 - x, y }),
  );
}

// Choose one end column for each band so that the exact vertical quota is met.
// A band adds |start − end| + 1 vertical moves and the next band starts one
// column left or right of the previous end. The depth-first search memoizes
// failed (band, start, remaining) states and is capped by the caller's deadline.
function findBandSequence(columns, bands, verticalMoves, deadline) {
  const distance = verticalMoves - bands;
  if (distance < 0 || (distance & 1) !== ((columns + bands) & 1)) return null;
  const last = columns - 1;
  const failed = new Set();
  function search(index, start, remaining) {
    if (performance.now() >= deadline) return null;
    const left = bands - index;
    if (remaining < 0 || remaining > left * last) return null;
    // The remaining bands can shift the column by at most one per transition.
    if (remaining < Math.abs(start - last) - (left - 1)) return null;
    if (index === bands - 1)
      return Math.abs(start - last) === remaining
        ? [{ start, end: last }]
        : null;
    const key = `${index},${start},${remaining}`;
    if (failed.has(key)) return null;
    for (let end = 0; end < columns; end++) {
      if (end === start && start !== 0 && start !== last) continue;
      const cost = Math.abs(start - end);
      if (cost > remaining) continue;
      const nextStarts =
        end === 0 ? [1] : end === last ? [last - 1] : [end + 1, end - 1];
      for (const next of nextStarts) {
        if (next < 0 || next >= columns) continue;
        const rest = search(index + 1, next, remaining - cost);
        if (rest) return [{ start, end }, ...rest];
      }
    }
    failed.add(key);
    return null;
  }
  return search(0, 0, distance);
}

function constructBands(columns, rows, quota, deadline) {
  if (quota.H !== 0 || rows % 2 !== 0 || rows < 2) return null;
  const bands = rows / 2;
  const sequence = findBandSequence(columns, bands, quota.V, deadline);
  if (!sequence) return null;
  const path = [],
    segments = [];
  for (const [index, { start, end }] of sequence.entries()) {
    const fromIndex = path.length;
    const cells = buildBandPath(columns, start, end);
    path.push(...cells.map(({ x, y }) => ({ x, y: index * 2 + y })));
    segments.push({
      kind: "band",
      fromIndex,
      toIndex: path.length - 1,
      start,
      end,
      verticalMoves: Math.abs(start - end) + 1,
    });
  }
  return { path, segments };
}

export function solveBoard(
  columns,
  rows,
  { ratio = DEFAULT_RATIO, timeLimitMs = 2500, finish } = {},
) {
  const validation = validateDimensions(columns, rows, ratio, finish);
  if (!validation.valid) return { status: "invalid", ...validation };
  const { quota } = validation;
  if (columns > MAX_SIDE || rows > MAX_SIDE)
    return {
      status: "not-found",
      quota,
      message: `Локальная версия ограничена сторонами до ${MAX_SIDE}.`,
    };
  if (finish && (finish.x !== columns - 1 || finish.y !== rows - 1)) {
    const split = findSplitRoute(columns, rows, finish, {
      quota,
      deadline: performance.now() + Math.min(timeLimitMs * 0.6, 900),
    });
    if (split) return split;
    const choices = findFinishChoices(columns, rows, { ratio, timeLimitMs });
    return choices.finishes.find((route) => route.finish.x === finish.x && route.finish.y === finish.y) ?? {
      status: "not-found", quota,
      message: "Для этого финиша маршрут пока не найден.",
    };
  }
  if (columns === 1 || rows === 1) {
    const path = Array.from({ length: columns * rows }, (_, i) => ({
      x: columns === 1 ? 0 : i,
      y: rows === 1 ? 0 : i,
    }));
    const checked = verifyRoute(columns, rows, path, quota);
    if (!checked.valid) throw new Error(checked.message);
    return {
      status: "solved",
      path,
      quota,
      counts: checked.counts,
      segments: [{ kind: "straight", fromIndex: 0, toIndex: path.length - 1 }],
      transposed: false,
    };
  }
  const deadline = performance.now() + timeLimitMs;
  // shortcut: these explicit block families are incomplete; a failed construction
  // is not impossibility, and wider families are needed for unresolved sizes.
  for (const transposed of rows > columns ? [true, false] : [false, true]) {
    const construction = transposed
      ? constructStrips(
          rows,
          columns,
          { H: quota.V, V: quota.H, D: quota.D },
          deadline,
        )
      : constructStrips(columns, rows, quota, deadline);
    if (!construction) continue;
    if (transposed) {
      construction.path = construction.path.map(({ x, y }) => ({ x: y, y: x }));
      construction.segments = construction.segments.map((segment) => ({
        ...segment,
        kind: segment.kind === "final-column" ? "final-row" : segment.kind,
        direction:
          segment.direction === "up"
            ? "right"
            : segment.direction === "down"
              ? "left"
              : segment.direction,
      }));
    }
    const checked = verifyRoute(columns, rows, construction.path, quota);
    if (!checked.valid) throw new Error(checked.message);
    return {
      status: "solved",
      ...construction,
      quota,
      counts: checked.counts,
      method: "strips",
      transposed,
    };
  }
  if (quota.H === 0 && rows % 2 === 0) {
    const construction = constructBands(
      columns,
      rows,
      quota,
      Math.min(deadline, performance.now() + 500),
    );
    if (construction) {
      const checked = verifyRoute(columns, rows, construction.path, quota);
      if (!checked.valid) throw new Error(checked.message);
      return {
        status: "solved",
        ...construction,
        quota,
        counts: checked.counts,
        method: "bands",
        transposed: false,
      };
    }
  }
  return {
    status: "not-found",
    quota,
    message:
      "Разрешённые паттерны пока не дали маршрут.",
  };
}

// The interface always finishes in the top-right corner. The strip
// construction covers most boards; when it fails, try the approved block
// tilings that finish in that corner, within the remaining time budget. A
// missing route is never a proof that no route exists.
export function solveCorner(
  columns,
  rows,
  { ratio = DEFAULT_RATIO, timeLimitMs = 2500 } = {},
) {
  const deadline = performance.now() + timeLimitMs;
  const result = solveBoard(columns, rows, {
    ratio,
    timeLimitMs: Math.max(0, deadline - performance.now()),
  });
  if (result.status !== "not-found") return result;
  const choices = findFinishChoices(columns, rows, {
    ratio,
    timeLimitMs: Math.max(0, deadline - performance.now()),
  });
  const chosen = choices.finishes.find(
    (route) =>
      route.finish.x === columns - 1 && route.finish.y === rows - 1,
  );
  if (chosen) return chosen;
  // Last resort: an exact search with pruning. It finds routes that none of
  // the approved block families can build, while the time budget lasts.
  const searched = searchExactRoute(
    columns,
    rows,
    result.quota,
    deadline,
  );
  if (searched) {
    const checked = verifyRoute(columns, rows, searched, result.quota);
    if (!checked.valid) throw new Error(checked.message);
    return {
      status: "solved",
      path: searched,
      quota: result.quota,
      counts: checked.counts,
      segments: [],
      method: "search",
      transposed: false,
    };
  }
  return result;
}

const moveKind = (a, b) => a.x === b.x ? "V" : a.y === b.y ? "H" : "D";

// Exact depth-first search for one route with the exact quota. Constructions
// cover most boards; this search catches the rest while the time budget
// lasts. Prunes: the finish may only be entered last, horizontal and
// vertical distances to the finish must be covered by the matching move
// types with matching parity, and the unvisited cells must stay connected.
// A timeout is not an impossibility proof, so the caller keeps its honest
// "not found" wording when the search does not finish in time. The deadline
// is an absolute performance.now() timestamp, like the other search helpers.
function searchExactRoute(columns, rows, quota, deadline) {
  if (
    !Number.isSafeInteger(columns) ||
    !Number.isSafeInteger(rows) ||
    columns < 1 ||
    rows < 1 ||
    columns > MAX_SIDE ||
    rows > MAX_SIDE ||
    !quota ||
    performance.now() >= deadline
  )
    return null;
  const size = columns * rows;
  const finish = size - 1;
  const seen = new Uint8Array(size);
  const path = [0];
  const used = { H: 0, D: 0, V: 0 };
  seen[0] = 1;
  let complete = true;
  // The remaining unvisited cells must form one region reachable from the
  // next cell, otherwise the route can never come back to pick them up.
  const connected = (from, remaining) => {
    const stack = [from];
    const mark = new Uint8Array(size);
    mark[from] = 1;
    let count = 1;
    while (stack.length) {
      const cell = stack.pop();
      const x = cell % columns;
      const y = (cell - x) / columns;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= columns || ny < 0 || ny >= rows) continue;
          const next = ny * columns + nx;
          if (seen[next] || mark[next]) continue;
          mark[next] = 1;
          count++;
          stack.push(next);
        }
    }
    return count === remaining;
  };
  const walk = (cell) => {
    if (performance.now() > deadline) {
      complete = false;
      return false;
    }
    if (path.length === size) return cell === finish;
    const x = cell % columns;
    const y = (cell - x) / columns;
    const remaining = size - path.length;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= columns || ny < 0 || ny >= rows) continue;
        const next = ny * columns + nx;
        if (seen[next]) continue;
        if (next === finish && remaining !== 1) continue;
        const kind = dx && dy ? "D" : dx ? "H" : "V";
        const rest = {
          H: quota.H - used.H - (kind === "H" ? 1 : 0),
          D: quota.D - used.D - (kind === "D" ? 1 : 0),
          V: quota.V - used.V - (kind === "V" ? 1 : 0),
        };
        if (rest[kind] < 0) continue;
        const toX = Math.abs(columns - 1 - nx);
        const toY = Math.abs(rows - 1 - ny);
        if (toX > rest.H + rest.D || (toX - rest.H - rest.D) % 2) continue;
        if (toY > rest.V + rest.D || (toY - rest.V - rest.D) % 2) continue;
        if (remaining > 1 && !connected(next, remaining)) continue;
        seen[next] = 1;
        path.push(next);
        used[kind]++;
        const found = walk(next);
        if (found) return true;
        used[kind]--;
        path.pop();
        seen[next] = 0;
        if (!complete) return false;
      }
    return false;
  };
  if (!walk(0)) return null;
  return path.map((index) => ({
    x: index % columns,
    y: Math.floor(index / columns),
  }));
}

function countMoves(path) {
  const counts = { H: 0, D: 0, V: 0 };
  for (let i = 1; i < path.length; i++)
    counts[moveKind(path[i - 1], path[i])]++;
  return counts;
}

// Each completed tile is a 2×2 pattern, or a straight piece on an odd border.
function buildTiles(columns, rows, offsetX, offsetY) {
  const tiles = [], tileAt = new Uint16Array(columns * rows);
  const intervals = (length, offset) => {
    const result = [];
    for (let start = 0; start < length;) {
      const width = start === 0 && offset ? 1 : Math.min(2, length - start);
      result.push([start, width]); start += width;
    }
    return result;
  };
  for (const [y, height] of intervals(rows, offsetY))
    for (const [x, width] of intervals(columns, offsetX)) {
      const cells = [];
      for (let dy = 0; dy < height; dy++) for (let dx = 0; dx < width; dx++) {
        const cell = { x: x + dx, y: y + dy };
        tileAt[cell.y * columns + cell.x] = tiles.length;
        cells.push(cell);
      }
      tiles.push({ cells, routes: new Map(), neighbors: new Set() });
    }
  const inside = ({ x, y }) => x >= 0 && x < columns && y >= 0 && y < rows;
  const id = ({ x, y }) => y * columns + x;
  for (const [index, tile] of tiles.entries()) {
    const own = new Set(tile.cells.map(id));
    for (const entry of tile.cells) {
      const routes = [], seen = new Set();
      const add = (body, pattern, exit) => {
        if (new Set(body.map(id)).size !== tile.cells.length || body.some((p) => !inside(p) || !own.has(id(p)))) return;
        const key = body.map(id).join(",") + ":" + (exit ? id(exit) : "end");
        if (seen.has(key) || (exit && (!inside(exit) || own.has(id(exit))))) return;
        seen.add(key);
        const cost = { H: 0, D: 0, V: 0 };
        for (let i = 1; i < body.length; i++) cost[moveKind(body[i - 1], body[i])]++;
        const next = exit ? tileAt[id(exit)] : -1;
        if (exit) tile.neighbors.add(next);
        routes.push({ body, pattern, cost, exit, next });
      };
      if (tile.cells.length === 4) {
        for (const [name, deltas] of Object.entries(PATTERNS)) {
          const variants = name === "VHVD" ? [deltas, [...deltas.slice(0, 3), [1, 1]]] : [deltas];
          for (const variant of variants) for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
            const body = [entry];
            for (const [dx, dy] of variant.slice(0, 3)) {
              const previous = body.at(-1);
              body.push({ x: previous.x + sx * dx, y: previous.y + sy * dy });
            }
            const last = body.at(-1), [dx, dy] = variant[3];
            add(body, name, null);
            add(body, name, { x: last.x + sx * dx, y: last.y + sy * dy });
          }
        }
      } else {
        const body = [entry, ...tile.cells.filter((p) => id(p) !== id(entry))];
        add(body, null, null);
        const last = body.at(-1);
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++)
          if (dx || dy) add(body, null, { x: last.x + dx, y: last.y + dy });
      }
      tile.routes.set(id(entry), routes);
    }
    tile.neighbors.delete(index);
  }
  return { tiles, tileAt, id };
}

// Depth-first traversal of the tile graph. `quota` is exact. With `end` the
// route must finish exactly there, otherwise any border cell is accepted.
function searchTiles(columns, rows, {
  start = { x: 0, y: 0 },
  end = null,
  quota = null,
  deadline = Infinity,
  offsetX = false,
  offsetY = false,
  onRoute,
  preferStrip = false,
}) {
  if (performance.now() >= deadline) return { nodes: 0 };
  const { tiles, tileAt, id } = buildTiles(columns, rows, offsetX, offsetY);
  const visited = new Uint8Array(tiles.length), path = [], segments = [], trail = [];
  const remaining = quota ? { ...quota } : null;
  let nodes = 0, done = false;
  function visit(entry, depth) {
    if (done || performance.now() >= deadline) return;
    nodes++;
    const tileIndex = tileAt[id(entry)], tile = tiles[tileIndex];
    visited[tileIndex] = 1;
    const options = tile.routes.get(id(entry)).filter((route) => {
      if (depth === tiles.length) return !route.exit;
      return route.exit && !visited[route.next];
    });
    const degree = (next) => [...tiles[next].neighbors].filter((i) => !visited[i]).length;
    const previous = trail.at(-1);
    const score = (route) =>
      (preferStrip && route.pattern && route.pattern === previous ? -8 : 0) +
      (route.next < 0 ? 0 : degree(route.next));
    options.sort((a, b) => score(a) - score(b));
    for (const route of options) {
      const cost = { ...route.cost };
      if (route.exit) cost[moveKind(route.body.at(-1), route.exit)]++;
      if (remaining && MOVE_NAMES.some((kind) => cost[kind] > remaining[kind])) continue;
      if (remaining) for (const kind of MOVE_NAMES) remaining[kind] -= cost[kind];
      const fromIndex = path.length;
      path.push(...route.body);
      segments.push({ kind: route.pattern ? "block" : "straight", pattern: route.pattern, fromIndex, toIndex: path.length - 1 });
      if (!route.exit) {
        const last = path.at(-1);
        const reached = end
          ? last.x === end.x && last.y === end.y
          : last.x === 0 || last.x === columns - 1 || last.y === 0 || last.y === rows - 1;
        const exact = !remaining || MOVE_NAMES.every((kind) => remaining[kind] === 0);
        if (depth === tiles.length && reached && exact && onRoute &&
          onRoute(path.slice(), segments.slice()) === true) done = true;
      } else {
        // A detached unvisited tile can never be reached later.
        const connected = nodes % 32 !== 0 || tiles.every((t, i) => visited[i] || i === route.next || [...t.neighbors].some((j) => !visited[j]));
        if (connected) {
          trail.push(route.pattern);
          visit(route.exit, depth + 1);
          trail.pop();
        }
      }
      segments.pop(); path.length = fromIndex;
      if (remaining) for (const kind of MOVE_NAMES) remaining[kind] += cost[kind];
      if (done || performance.now() >= deadline) break;
    }
    visited[tileIndex] = 0;
  }
  visit(start, 1);
  return { nodes };
}

function searchBlockFinishes(columns, rows, quota, deadline, onRoute, offsetX, offsetY) {
  return searchTiles(columns, rows, { quota, deadline, onRoute, offsetX, offsetY });
}

const tileVectorCache = new Map();

// Count vectors the tile grammar can produce for a rectangle entered at the
// bottom-left corner and left at the top-left one.
function splitVectors(width, height, deadline) {
  const key = `${width}x${height}`;
  const cached = tileVectorCache.get(key);
  if (cached) return cached;
  if (performance.now() >= deadline) return [];
  const vectors = new Map();
  let timedOut = false, routes = 0;
  const offsets = (length) => (length % 2 && length > 1 ? [false, true] : [false]);
  for (const offsetX of offsets(width)) {
    for (const offsetY of offsets(height)) {
      searchTiles(width, height, {
        end: { x: 0, y: height - 1 },
        deadline,
        offsetX,
        offsetY,
        onRoute: (path) => {
          const counts = countMoves(path);
          vectors.set(`${counts.H},${counts.D},${counts.V}`, { counts, offsetX, offsetY });
          routes++;
          return routes >= 160 || vectors.size >= 48 || performance.now() >= deadline;
        },
      });
      if (performance.now() >= deadline) { timedOut = true; break; }
    }
    if (timedOut) break;
  }
  const result = [...vectors.values()];
  if (!timedOut) tileVectorCache.set(key, result);
  return result;
}

function patternRuns(segments) {
  let runs = 0, previous = null;
  for (const segment of segments) {
    const key = segment.pattern ?? segment.kind;
    if (key !== previous) runs++;
    previous = key;
  }
  return runs;
}

function rectangleOffsets(length) {
  return length % 2 && length > 1 ? [false, true] : [false];
}

function findTailRoute(width, height, quota, deadline, start, end) {
  let found = null;
  for (const offsetX of rectangleOffsets(width)) {
    for (const offsetY of rectangleOffsets(height)) {
      searchTiles(width, height, {
        start,
        end,
        quota,
        deadline,
        offsetX,
        offsetY,
        preferStrip: true,
        onRoute: (path, segments) => { found = { path, segments }; return true; },
      });
      if (found || performance.now() >= deadline) return found;
    }
  }
  return found;
}

// Left/right edges are transposed so the finish sits on the top or bottom edge.
// No mirroring is used: a mirrored board would move the start corner too.
function normalizeFinish(columns, rows, finish, quota) {
  const transpose = finish.y !== 0 && finish.y !== rows - 1;
  const width = transpose ? rows : columns;
  const height = transpose ? columns : rows;
  const x = transpose ? finish.y : finish.x;
  const y = transpose ? finish.x : finish.y;
  if (y !== 0 && y !== height - 1) return null;
  return {
    width,
    height,
    x,
    top: y === height - 1,
    quota: transpose
      ? { H: quota.V, D: quota.D, V: quota.H }
      : { ...quota },
    transpose,
  };
}

// Two-rectangle split along the finish column. The left rectangle is left on
// the far side of the finish row, the path steps across, and the right
// rectangle is finished at the corner of the finish cell. Both parts use the
// approved block grammar, so the route stays striped instead of weaving across
// the cut.
export function findSplitRoute(columns, rows, finish, { quota, deadline = Infinity } = {}) {
  if (!quota || !finish || performance.now() >= deadline) return null;
  const normalized = normalizeFinish(columns, rows, finish, quota);
  if (!normalized) return null;
  const { width, height, x: split, quota: moves, transpose, top } = normalized;
  if (split < 2 || width - split < 2 || height < 2) return null;
  const vectors = splitVectors(width - split, height, deadline);
  if (!vectors.length) return null;
  const minimum = { H: Infinity, D: Infinity, V: Infinity };
  for (const { counts } of vectors)
    for (const kind of MOVE_NAMES) minimum[kind] = Math.min(minimum[kind], counts[kind]);
  // The tail needs at least `minimum`, the bridge takes one H, and nothing else
  // is spent outside the two rectangles.
  const available = {
    H: moves.H - 1 - minimum.H,
    D: moves.D - minimum.D,
    V: moves.V - minimum.V,
  };
  if (MOVE_NAMES.some((kind) => available[kind] < 0)) return null;
  // The first rectangle is left on the same row as the crossing; the second one
  // starts on that row and finishes in the far corner of the finish cell.
  const frontEnd = { x: split - 1, y: top ? 0 : height - 1 };
  const tailStart = { x: 0, y: top ? 0 : height - 1 };
  const tailEnd = { x: 0, y: top ? height - 1 : 0 };
  // Exact quotas prune far better than upper bounds: pair every reachable tail
  // vector with its complementary front quota and search each one.
  const quotas = [];
  for (const { counts } of vectors) {
    const need = {
      H: moves.H - 1 - counts.H,
      D: moves.D - counts.D,
      V: moves.V - counts.V,
    };
    if (MOVE_NAMES.some((kind) => need[kind] < 0)) continue;
    quotas.push({ need, tail: counts });
  }
  let best = null, attempts = 0;
  for (const { need, tail } of quotas) {
    if (attempts >= 1 || performance.now() >= deadline) break;
    let first = null;
    for (const offsetX of rectangleOffsets(split)) {
      for (const offsetY of rectangleOffsets(height)) {
        searchTiles(split, height, {
          end: frontEnd,
          quota: need,
          deadline,
          offsetX,
          offsetY,
          preferStrip: true,
          onRoute: (path, segments) => { first = { path, segments }; return true; },
        });
        if (first || performance.now() >= deadline) break;
      }
      if (first || performance.now() >= deadline) break;
    }
    if (!first || performance.now() >= deadline) continue;
    const second = findTailRoute(width - split, height, tail, deadline, tailStart, tailEnd);
    if (!second) continue;
    attempts++;
    const path2 = [
      ...first.path,
      ...second.path.map(({ x, y }) => ({ x: x + split, y })),
    ];
    const segments = [
      ...first.segments,
      { kind: "bridge", fromIndex: first.path.length - 1, toIndex: first.path.length },
      ...second.segments.map((segment) => ({
        ...segment,
        fromIndex: segment.fromIndex + first.path.length,
        toIndex: segment.toIndex + first.path.length,
      })),
    ];
    const score = patternRuns(segments);
    if (!best || score < best.score) best = { path: path2, segments, score };
  }
  if (!best) return null;
  const path = best.path.map((cell) =>
    transpose ? { x: cell.y, y: cell.x } : { ...cell });
  const counts = countMoves(path);
  if (MOVE_NAMES.some((kind) => counts[kind] !== quota[kind])) return null;
  return {
    status: "solved",
    path,
    segments: best.segments,
    quota,
    counts,
    finish,
    method: "split",
    transposed: transpose,
  };
}

export function findFinishChoices(columns, rows, { ratio = DEFAULT_RATIO, timeLimitMs = 1500 } = {}) {
  if (!validateRatio(ratio).valid || !Number.isInteger(columns) || !Number.isInteger(rows) ||
    columns < 1 || rows < 1 || columns > MAX_SIDE || rows > MAX_SIDE)
    return { type: "finishes", finishes: [], unresolved: 0 };
  const candidates = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
    if (x !== 0 && x !== columns - 1 && y !== 0 && y !== rows - 1) continue;
    if (validateDimensions(columns, rows, ratio, { x, y }).valid) candidates.push({ x, y });
  }
  const finishes = new Map();
  if (!candidates.length || columns > MAX_SIDE || rows > MAX_SIDE)
    return { type: "finishes", finishes: [], unresolved: candidates.length };
  const { quota } = validateDimensions(columns, rows, ratio, candidates[0]);
  const accept = (path, segments, transposed = false) => {
    const finish = path.at(-1), key = finish.x + "," + finish.y;
    if (finishes.has(key) || !validateDimensions(columns, rows, ratio, finish).valid) return finishes.size === candidates.length;
    const checked = verifyRoute(columns, rows, path, quota, finish);
    if (!checked.valid) throw new Error(checked.message);
    finishes.set(key, { status: "solved", path, segments, quota, counts: checked.counts, finish, transposed, method: "blocks" });
    return finishes.size === candidates.length;
  };
  const base = solveBoard(columns, rows, { ratio });
  if (base.status === "solved") {
    const finish = base.path.at(-1);
    finishes.set(finish.x + "," + finish.y, { ...base, finish });
  }
  // shortcut: search approved block tilings within a time budget; missing finishes
  // remain unresolved, never classified as mathematically impossible.
  const layouts = [];
  for (const transposed of [false, true]) {
    const width = transposed ? rows : columns, height = transposed ? columns : rows;
    for (const ox of width % 2 && width > 1 ? [false, true] : [false])
      for (const oy of height % 2 && height > 1 ? [false, true] : [false])
        layouts.push({ transposed, width, height, ox, oy });
  }
  const started = performance.now(), budget = Number.isFinite(timeLimitMs) ? Math.max(0, timeLimitMs) : 1500;
  const blockStart = performance.now();
  for (const [i, layout] of layouts.entries()) {
    if (finishes.size === candidates.length) break;
    const { transposed, width, height, ox, oy } = layout;
    const sliceEnd = blockStart + (started + budget - blockStart) * (i + 1) / layouts.length;
    searchBlockFinishes(width, height,
      transposed ? { H: quota.V, D: quota.D, V: quota.H } : quota,
      Math.max(blockStart, sliceEnd),
      (path, segments) => accept(transposed ? path.map(({ x, y }) => ({ x: y, y: x })) : path, segments, transposed), ox, oy);
  }
  return { type: "finishes", finishes: [...finishes.values()], unresolved: candidates.length - finishes.size };
}

export function findBoardChoices(ratio, maxSide = MAX_SIDE) {
  const checkedRatio = validateRatio(ratio);
  if (!checkedRatio.valid) return { ...checkedRatio, boards: [] };
  const boards = [],
    candidates = [];
  for (let columns = 1; columns <= Math.min(maxSide, MAX_SIDE); columns++) {
    for (let rows = 1; rows <= Math.min(maxSide, MAX_SIDE); rows++) {
      if (!validateDimensions(columns, rows, ratio).valid) continue;
      const board = { columns, rows };
      candidates.push(board);
      if (solveBoard(columns, rows, { ratio }).status === "solved")
        boards.push(board);
    }
  }
  const compare = (a, b) =>
    a.columns * a.rows - b.columns * b.rows ||
    Math.min(a.columns, a.rows) - Math.min(b.columns, b.rows) ||
    a.columns - b.columns;
  boards.sort(compare);
  candidates.sort(compare);
  return {
    valid: true,
    boards,
    unresolved: candidates.length - boards.length,
    minimumByConditions: candidates[0] ?? null,
  };
}

// Small verified boards offered as clickable examples for the current ratio.
// Candidates are tried from the smallest area upwards, so a successful strip
// construction wins without scanning all 50 × 50 sizes. The fallback search is
// capped globally: suggestions are a convenience, not a completeness claim.
export function findCornerBoardSuggestions(
  ratio,
  { limit = 4, maxSide = MAX_SIDE, timeLimitMs = 1200 } = {},
) {
  const checkedRatio = validateRatio(ratio);
  if (!checkedRatio.valid)
    return { valid: false, message: checkedRatio.message, boards: [] };
  if (!Number.isSafeInteger(limit) || limit < 1) return { valid: true, boards: [] };
  const size = Math.min(maxSide, MAX_SIDE);
  const candidates = [];
  for (let columns = 1; columns <= size; columns++) {
    for (let rows = 1; rows <= size; rows++) {
      if (validateDimensions(columns, rows, ratio).valid)
        candidates.push({ columns, rows });
    }
  }
  const compare = (a, b) =>
    a.columns * a.rows - b.columns * b.rows ||
    Math.min(a.columns, a.rows) - Math.min(b.columns, b.rows) ||
    a.columns - b.columns;
  candidates.sort(compare);
  const deadline = performance.now() + timeLimitMs;
  const boards = [];
  let fallbackTries = 0;
  for (const board of candidates) {
    if (boards.length >= limit) break;
    const remaining = Math.max(0, deadline - performance.now());
    if (
      solveBoard(board.columns, board.rows, {
        ratio,
        timeLimitMs: Math.min(200, remaining),
      }).status === "solved"
    ) {
      boards.push(board);
      continue;
    }
    if (fallbackTries >= 8 || remaining === 0) continue;
    fallbackTries++;
    if (
      solveCorner(board.columns, board.rows, {
        ratio,
        timeLimitMs: Math.min(200, remaining),
      }).status === "solved"
    )
      boards.push(board);
  }
  return { valid: true, boards };
}

function greatestCommonDivisor(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

// The inverse helper for the interface: given a board, offer primitive
// H : D : V ratios that already have a verified route to the top-right corner.
// Only small ratio sums are enumerated, from the divisors of a × b − 1; this
// keeps the search cheap and the suggested ratios readable. A missing result
// means "not found within the budget", never "impossible".
export function findCornerRatioSuggestions(
  columns,
  rows,
  { limit = 4, componentCap = 16, maxSide = MAX_SIDE, timeLimitMs = 1200 } = {},
) {
  if (
    !Number.isSafeInteger(columns) ||
    !Number.isSafeInteger(rows) ||
    columns < 1 ||
    rows < 1 ||
    columns > Math.min(maxSide, MAX_SIDE) ||
    rows > Math.min(maxSide, MAX_SIDE)
  )
    return { valid: false, message: "Размеры должны быть целыми от 1 до 50.", ratios: [] };
  if (!Number.isSafeInteger(limit) || limit < 1)
    return { valid: true, ratios: [] };
  const moves = columns * rows - 1;
  if (moves < 1) return { valid: true, ratios: [] };
  // For a divisor S of the number of moves the ratio components sum to S.
  // Enumerate triples in which at least two components stay small; the third
  // may be large. This includes the usual 0 : k : n families on prime-move
  // boards without scanning all compositions of S.
  const cap = Math.max(0, Math.min(componentCap, moves));
  const seen = new Set();
  const candidates = [];
  for (let sum = 1; sum <= moves; sum++) {
    if (moves % sum !== 0) continue;
    const add = (H, D, V) => {
      if (H < 0 || D < 0 || V < 0) return;
      if (greatestCommonDivisor(greatestCommonDivisor(H, D), V) !== 1) return;
      const key = `${H},${D},${V}`;
      if (seen.has(key)) return;
      seen.add(key);
      const spread = Math.max(H, D, V) - Math.min(H, D, V);
      const zeros = Number(H === 0) + Number(D === 0) + Number(V === 0);
      candidates.push({ H, D, V, sum, spread, zeros });
    };
    for (let H = 0; H <= Math.min(cap, sum); H++)
      for (let D = 0; D <= Math.min(cap, sum - H); D++)
        add(H, D, sum - H - D);
    for (let H = 0; H <= Math.min(cap, sum); H++)
      for (let V = 0; V <= Math.min(cap, sum - H); V++)
        add(H, sum - H - V, V);
    for (let D = 0; D <= Math.min(cap, sum); D++)
      for (let V = 0; V <= Math.min(cap, sum - D); V++)
        add(sum - D - V, D, V);
  }
  candidates.sort(
    (a, b) =>
      a.sum - b.sum ||
      a.zeros - b.zeros ||
      a.spread - b.spread ||
      a.H - b.H ||
      a.D - b.D ||
      a.V - b.V,
  );
  const deadline = performance.now() + timeLimitMs;
  const ratios = [];
  let fallbackTries = 0;
  for (const { H, D, V } of candidates) {
    if (ratios.length >= limit || performance.now() >= deadline) break;
    const ratio = { H, D, V };
    if (!validateDimensions(columns, rows, ratio).valid) continue;
    const remaining = Math.max(0, deadline - performance.now());
    if (remaining === 0) break;
    if (
      solveBoard(columns, rows, {
        ratio,
        timeLimitMs: Math.min(150, remaining),
      }).status === "solved"
    ) {
      ratios.push(ratio);
      continue;
    }
    if (fallbackTries >= 10 || performance.now() >= deadline) continue;
    fallbackTries++;
    if (
      solveCorner(columns, rows, {
        ratio,
        timeLimitMs: Math.min(200, Math.max(0, deadline - performance.now())),
      }).status === "solved"
    )
      ratios.push(ratio);
  }
  return { valid: true, ratios };
}

// Full enumeration of routes with the exact quota from the bottom-left corner
// to the top-right corner. The interface uses it to flip through distinct
// traversals: up to limit routes are kept for the flip-through, while the
// search always continues to the very end so that total is the exact number
// of traversals. complete = false means the time budget ran out before the
// count finished; total is then a lower bound. Routes are reordered greedily
// so that each one differs from the previous in as few cells as possible.
export function enumerateCornerRoutes(
  columns,
  rows,
  { ratio = DEFAULT_RATIO, limit = 200, timeLimitMs = 1500, seeds = [] } = {},
) {
  const checkedRatio = validateRatio(ratio);
  if (!checkedRatio.valid)
    return {
      valid: false,
      message: checkedRatio.message,
      routes: [],
      total: 0,
      complete: false,
    };
  if (
    !Number.isSafeInteger(columns) ||
    !Number.isSafeInteger(rows) ||
    columns < 1 ||
    rows < 1 ||
    columns > MAX_SIDE ||
    rows > MAX_SIDE
  )
    return {
      valid: false,
      message: "Размеры должны быть целыми от 1 до 50.",
      routes: [],
      total: 0,
      complete: false,
    };
  if (!Number.isSafeInteger(limit) || limit < 1) limit = 1;
  const validation = validateDimensions(columns, rows, ratio);
  if (!validation.valid) return { valid: true, routes: [], total: 0, complete: true };
  const quota = validation.quota;
  const size = columns * rows;
  const finish = size - 1;
  const signatureOf = (path) =>
    path.map((cell) => (cell.y * columns + cell.x)).join(";");
  const seen = new Set();
  const routes = [];
  let total = 0;
  // Registers one distinct traversal. Returns true when the storage limit is
  // reached, so generators can stop early; the exact count keeps growing
  // regardless of the limit.
  const tryAdd = (path) => {
    const signature = signatureOf(path);
    if (!seen.has(signature)) {
      seen.add(signature);
      total++;
      if (routes.length < limit) routes.push(path);
    }
    return routes.length >= limit;
  };
  const deadline = performance.now() + timeLimitMs;
  // Seeds: the route the solver drew first stays the main variant. Its
  // 180° turn (rotation plus reversal) preserves every move count and is a
  // free extra variant whenever the route is not centrally symmetric.
  for (const seed of Array.isArray(seeds) ? seeds : []) {
    if (!Array.isArray(seed) || seed.length !== size) continue;
    if (!verifyRoute(columns, rows, seed, quota).valid) continue;
    if (tryAdd(seed)) break;
    const turned = seed
      .slice()
      .reverse()
      .map(({ x, y }) => ({ x: columns - 1 - x, y: rows - 1 - y }));
    // Rotation plus reversal preserves every move count, but the copy is
    // verified like everything else before it enters the list.
    if (verifyRoute(columns, rows, turned, quota).valid && tryAdd(turned))
      break;
  }
  // Extra variants from the strip template: same allocation, other lace-slab
  // positions, lace diagonal splits, block orders and exit caps. Every
  // candidate is verified before it enters the list.
  collectStripVariants(
    columns,
    rows,
    quota,
    Math.min(deadline, performance.now() + timeLimitMs * 0.6),
    tryAdd,
  );
  // Exhaustive search for the exact total. Prunes: the finish may only be
  // entered last, horizontal and vertical distances to the finish must be
  // covered by matching move types with matching parity, and the unvisited
  // cells must stay connected. complete=false means the budget ran out and
  // total is an honest lower bound.
  const path = [0];
  const seenCells = new Uint8Array(size);
  seenCells[0] = 1;
  const used = { H: 0, D: 0, V: 0 };
  let complete = true;
  const connected = (from, remaining) => {
    const mark = new Uint8Array(size);
    const stack = [from];
    mark[from] = 1;
    let count = 1;
    while (stack.length) {
      const cell = stack.pop();
      const x = cell % columns;
      const y = (cell - x) / columns;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= columns || ny < 0 || ny >= rows) continue;
          const next = ny * columns + nx;
          if (seenCells[next] || mark[next]) continue;
          mark[next] = 1;
          count++;
          stack.push(next);
        }
    }
    return count === remaining;
  };
  const walk = (cell) => {
    if (performance.now() > deadline) {
      complete = false;
      return;
    }
    if (cell === finish) {
      const signature = path.join(";");
      if (!seen.has(signature)) {
        seen.add(signature);
        total++;
        if (routes.length < limit)
          routes.push(
            path.map((index) => ({
              x: index % columns,
              y: Math.floor(index / columns),
            })),
          );
      }
      return;
    }
    const x = cell % columns;
    const y = (cell - x) / columns;
    const remaining = {
      H: quota.H - used.H,
      D: quota.D - used.D,
      V: quota.V - used.V,
    };
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || nx >= columns || ny < 0 || ny >= rows) continue;
        const next = ny * columns + nx;
        if (seenCells[next]) continue;
        // The finish may only be entered as the very last cell.
        if (next === finish && path.length + 1 !== size) continue;
        const kind = dx && dy ? "D" : dx ? "H" : "V";
        if (!remaining[kind]) continue;
        const left = {
          H: remaining.H - (kind === "H" ? 1 : 0),
          D: remaining.D - (kind === "D" ? 1 : 0),
          V: remaining.V - (kind === "V" ? 1 : 0),
        };
        // Horizontal and vertical distances to the finish are covered only by
        // the move types that change that coordinate, with matching parity.
        const toX = Math.abs(columns - 1 - nx);
        const toY = Math.abs(rows - 1 - ny);
        if (toX > left.H + left.D || (toX - left.H - left.D) % 2) continue;
        if (toY > left.V + left.D || (toY - left.V - left.D) % 2) continue;
        // The unvisited cells must form one region reachable from the next
        // cell, otherwise no continuation can pick them all up.
        const rest = size - path.length;
        if (rest > 1 && !connected(next, rest)) continue;
        seenCells[next] = 1;
        path.push(next);
        used[kind]++;
        walk(next);
        used[kind]--;
        path.pop();
        seenCells[next] = 0;
        if (!complete) return;
      }
  };
  walk(0);
  if (routes.length < 2) {
    // Nothing to flip through: a single traversal (or none) is still exact.
    return { valid: true, routes, total, complete };
  }
  const differ = (a, b) => {
    let count = 0;
    for (let i = 0; i < a.length; i++)
      if (a[i].x !== b[i].x || a[i].y !== b[i].y) count++;
    return count;
  };
  const pool = routes.splice(0, routes.length);
  const ordered = [];
  if (pool.length) {
    // The first stored route is the solver's template; keep it in front.
    ordered.push(pool.shift());
    while (pool.length) {
      let best = 0;
      let bestDistance = Infinity;
      for (let i = 0; i < pool.length; i++) {
        const distance = differ(ordered[ordered.length - 1], pool[i]);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = i;
        }
      }
      ordered.push(pool.splice(best, 1)[0]);
    }
  }
  return { valid: true, routes: ordered, total, complete };
}
