# ARCHITECTURE.md — веб-стол для The Pikeman’s Lament

Документ описывает MVP hot-seat веб-приложения по книге **The Pikeman’s Lament** (Daniel Mersey & Michael Leck, Osprey Games, 2017).

Соседние файлы:
- `The Pikeman's Lament - разбор правил.md` — разбор правил (контекст).
- `The Pikeman’s Lament Pike and Shot Wargaming Rules (...).pdf` — исходная книга.

---

## 0. Статус и допущения

- **Назначение:** личное использование, один ноутбук, два игрока по очереди.
- **Текст книги:** пользователь подтвердил, что копировать формулировки Osprey в приложение можно (личное использование). Поэтому UI может содержать как краткие подсказки, так и формулировки правил. Если приложение когда-либо станет публичным — пересмотреть вопрос лицензии.
- **Сеть и бэкенд в MVP:** нет. Всё в браузере, сохранение в `localStorage`.
- **Масштаб MVP:** миссия **A: Gå På!**, компании 24 очка, базовые правила передвижения, стрельбы, атаки, морали и Wavering.

---

## 1. Ключевые решения

| Решение | Выбор |
|---|---|
| Режим | Hot-seat на одном устройстве, с экраном «передайте устройство» |
| Первая миссия | A: Gå På! |
| Масштаб | 4×3', дюймы, 24 очка на сторону |
| Доска | SVG, координаты в дюймах |
| Состояние | Один `GameState` в Zustand, сериализуемый в лог |
| Кубики | Seeded RNG + обязательный лог каждого броска |
| Правила | Чистый модуль `engine/`, тестируется отдельно от UI |
| Язык интерфейса | RU и EN (переключатель) |
| История | Replay по логу; откат бросков **запрещён** |
| Текст правил | Можно включать в подсказки (личное использование) |

---

## 2. Стек

```
vite + react + typescript
zustand              — состояние игры
vitest               — юнит и сценарные тесты
mulberry32 (свой)    — детерминированный RNG
SVG (React-компоненты) — стол, токены, линейка
localStorage         — сохранение/загрузка партии
```

Никакого сервера, БД, авторизации и WebSocket в MVP.

---

## 3. Структура проекта

```
src/
  main.tsx
  App.tsx
  ui/
    SetupScreen.tsx        # мастер настройки (M1)
    ArmyBuilder.tsx        # шаблоны и ручной набор 24 очков
    OfficerEditor.tsx      # имя, background, трейты, бросок
    TerrainEditor.tsx      # фигуры и категории местности
    DeploymentPanel.tsx    # порядок и авто-расстановка
    SpecialOrdersPanel.tsx # до 3 приказов, ручная оценка
    PrivacyGate.tsx        # «передайте устройство»
    TableScreen.tsx        # стол, токены, фазы, кубики, лог (M2+)
    EndScreen.tsx          # Honour, итог, экспорт лога (M4)
    UnitInspector.tsx      # M2
    DicePanel.tsx          # M3
    PhaseStepper.tsx       # M2
    MeasureTool.tsx        # M2
  components/
    Token.tsx
    ZoneOverlay.tsx
    RulerOverlay.tsx
  engine/
    index.ts               # публичный API
    company.ts             # стоимость, валидация, инстанцирование
    officer.ts             # таблицы 2d6/3d6, генерация офицера
    activation.ts          # приказы/тесты активации
    shoot.ts               # стрельба, хиты, потери
    attack.ts              # рукопашная, потери, победитель
    morale.ts              # мораль, Wavering, Rally
    dice.ts                # 2d6/d6 helpers
    combat.ts              # stamina/потери/удаление моделей
    geometry.ts            # расстояния, сцепление, зоны 1"/3", перемещение
    hazard.ts              # Lucky Blow, ранения офицера (M4)
    terrain.ts             # категории, LOS, cover (M4)
    missionA.ts            # условия конца и подсчёт
    rng.ts
    log.ts
    probabilities.ts
    state.ts
    types.ts
  data/
    units.json             # 10 профилей юнитов
    upgrades.json
    officerBackgrounds.json
    officerTraits.json
    doubleTable.json
    sampleCompanies.json
    specialOrders.json     # примеры приказов 1–3 Honour
    missions/missionA.json
  store/
    gameStore.ts
  i18n/
    index.ts
    ru.ts
    en.ts
  test/
    engine/*.test.ts
    scenarios/gameA.test.ts
  styles.css
```

---

## 4. Экраны

### 4.1. Setup / Army builder

- Выбор готовой компании из 14 примерных списков или ручной набор.
- Валидация: **ровно 24 очка**, от **3 до 10 юнитов**, не более **1 Regimental Gun**.
- Офицер: имя, background (2d6), трейты, стартовый Honour = 10 (или из background).
- Выбор атакующего/защитника; атакующий ставит зону первым и ходит первым.
- Редактор местности: фигуры с категориями `rough`, `obstacle`, `obscuring`, `cover`, `impassable`.
- Развёртывание по порядку: Foot (кроме Commanded Shot) → Horse (кроме Dragoons) → Dragoons + Commanded Shot.
- **Privacy gate:** перед вводом Special Orders и перед каждой фазой второго игрока — экран «Передайте устройство игроку B». Special Orders в MVP вводятся вручную и влияют только на финальный Honour.

### 4.2. Table view

- Стол 4×3', зоны North/South/East/West/Central/Edge/Corner, включаемая сетка 1".
- Токены моделей — круглые bases; перетаскивание каждой модели отдельно.
- **Линейка:** клик по двум точкам → расстояние; подсветка зон 3" (враг) и 1" (союзник).
- `PhaseStepper`: `Challenge → Rally → Wild Charge → Ordered → End`.
- `UnitInspector`: профиль, модели, Wavering, Close Order, First Salvo, бонусы офицера, трейты.
- `DicePanel`: режимы `2d6 sum` и `N d6`, модификаторы, порог, результат, попадания → потери.
- `LogPanel`: все броски, причины, изменения состояния; кнопка «экспортировать JSON».

### 4.3. End screen

- Honour: миссия + Special Orders; счёт по очкам уничтоженных/отступающих вражеских юнитов.
- Кнопки: «новая игра», «сохранить лог», «экспорт Officer roster».

---

## 5. Модель данных

```ts
type Player = 0 | 1;

type Phase =
  | 'challenge'
  | 'rally'
  | 'wildCharge'
  | 'ordered'
  | 'reaction'
  | 'resolve'
  | 'end';

type UnitType =
  | 'Gallopers' | 'Trotters' | 'Dragoons'
  | 'ForlornHope' | 'Pike' | 'Shot' | 'CommandedShot'
  | 'Clubmen' | 'Clansmen' | 'RegimentalGun';

type Model = {
  id: string;
  x: number;            // дюймы от левого края стола
  y: number;            // дюймы от верхнего края стола
  baseRadius: number;   // 25/30/40/50/60 мм → дюймы
  obstacleHalted?: boolean; // упреждён, перейдёт в следующий Move
  kind?: 'crew' | 'gun';    // для Regimental Gun: центр сцепления = gun
};

type Unit = {
  id: string;
  player: Player;
  type: UnitType;
  label?: string;          // историческое название из sampleCompanies
  upgrades: UpgradeId[];
  models: Model[];
  wavering: boolean;
  closeOrder: boolean;
  firstSalvoUsed: boolean;
  specialCharacter?: boolean;
  activatedThisPhase: boolean;
  rallyTestedThisPhase: boolean;
  wildChargeTestedThisPhase: boolean;
  cumulativeCasualties: number; // для теста морали
  pendingEvadeCasualties?: number;
};

type Officer = {
  id: string;
  name: string;
  player: Player;
  unitId: string;
  honour: number;
  background: BackgroundId;
  traits: TraitId[];
  alive: boolean;
  wavering: boolean;
};

type TerrainPiece = {
  id: string;
  shape: Rect | Circle | Poly;
  categories: TerrainCategory[]; // rough/cover/obscuring/obstacle/impassable
};

type LogEntry = {
  turn: number;
  phase: Phase;
  kind: 'activation' | 'shoot' | 'attack' | 'morale' | 'rally'
      | 'move' | 'dice' | 'event' | 'honour';
  unitId?: string;
  dice: number[];
  modifier?: number;
  total?: number;
  target?: number;
  result: string;
};

type GameState = {
  mission: 'A';
  scenarioFlags: {
    post1678: boolean;      // Shot получает Close Order бесплатно
  };
  turn: number;
  activePlayer: Player;
  phase: Phase;
  units: Unit[];
  officers: Record<Player, Officer>;
  terrain: TerrainPiece[];
  rngSeed: number;
  log: LogEntry[];
  honour: Record<Player, number>;
  specialOrders: Record<Player, {text: string; value: number; done: boolean | null}[]>;
  flags: {
    challengeUsed: Record<Player, boolean>;
    doubleOneRemovalUsed: Record<Player, boolean>;
    doubleSixReinforcementUsed: Record<Player, boolean>;
    finalTurn: boolean;
  };
  ended: boolean;
};

// Черновик настройки (M1), живёт в том же store, но в GameState не входит.
type CompanyEntry = { type: UnitType; upgrades: string[]; label?: string };
type OfficerDraft = { name: string; background: string; traits: string[] };
type CompanyDraft = { entries: CompanyEntry[]; officer: OfficerDraft };
type SetupDraft = {
  seed: number;
  attacker: Player;
  post1678: boolean;
  companies: Record<Player, CompanyDraft>;
  terrain: TerrainPiece[];
  specialOrders: Record<Player, {text: string; value: number; done: boolean | null}[]>;
  deployment: Record<Player, {x: number; y: number}[][]>; // [юнит][модель]
};
```

---

## 6. Конечный автомат хода

```
START TURN
  ├─ missionA.checkEnd(state)      // ≤5 юнитов → бросок d6 → finalTurn
  ├─ ACTIVATION(attacker)
  │    ├─ challenge?               // 1 раз за игру
  │    ├─ rally ВСЕХ Wavering      // порядок выбирает игрок
  │    ├─ wildCharge для всех      // каждый сразу resolve
  │    └─ ordered loop:
  │         select unit + action
  │         activationTest(2d6 + officer + traits + double table)
  │         success → resolve action → continue
  │         fail → END PHASE
  ├─ ACTIVATION(defender)          // тот же поток
  └─ END TURN → next turn

ATTACK subflow:
  choose target
  → reaction window: Evade OR Counter-charge (7+), не обе сразу
  → move into contact
  → dice 12/6, Attack vs Defence
  → casualties + Lucky Blow
  → Morale (если были потери)
  → retreat (кто потерял больше; ничья → атакующий)
  → compulsory follow-up (Gallopers/Clansmen/Wild Charge)
```

**Важно:** провал Ordered activation заканчивает фазу; провал Rally или Wild Charge — нет.

---

## 7. Движок: публичный API

```ts
activationTest(state, unitId, action, rng): TestResult
resolveMove(state, unitId, modelPaths): void
resolveShoot(state, shooterId, targetId): CombatResult
resolveAttack(state, attackerId, targetId): CombatResult
moraleTest(state, unitId, reason): MoraleResult
rallyTest(state, unitId): RallyResult
luckyBlow(state, unitId): boolean
removeCasualties(state, unitId, count, source): void
terrainAt(state, point): TerrainCategory[]
lineOfSight(state, from: Model, to: Model): boolean
checkMissionEndA(state): boolean
scoreHonour(state): Record<Player, number>
```

Все функции чистые: `state -> {state, events}`, мутации только через store. Каждый бросок пишется в `log`.

---

## 8. Каталог данных

| Файл | Содержимое |
|---|---|
| `units.json` | 10 профилей: A/M/S, Morale, Stamina, Attack/Defence/Shoot value, Range, Move, special rules |
| `upgrades.json` | Elite/Veteran/Aggressive/Raw/Field Gun и их модификаторы |
| `officerBackgrounds.json` | 12 строк таблицы 2d6 |
| `officerTraits.json` | 18 строк таблицы 3d6 |
| `doubleTable.json` | 6×2 событий для дабл-1/дабл-6 |
| `sampleCompanies.json` | 14 списков с. 59–62 |
| `specialOrders.json` | примеры приказов стоимостью 1–3 Honour |
| `missions/missionA.json` | зоны, условия конца, схема подсчёта Honour |

Порог «выше половины» хранится как константа: `12-модельный юнит → 7`, `6-модельный → 4`, расчёт пушки → `4`.
В `units.json` хранится и `baseRadius` в дюймах для отрисовки баз (25/30/40/50 мм).

---

## 9. UX hot-seat

- Экран «Pass the device» между игроками (скрывает руку/приказы текущего).
- Горячие клавиши линейки: `1` — 1", `3` — 3", `M` — измерение, `Esc` — сброс.
- Подсказки при наведении на профиль: формулировка правила из книги.
- Кубики не откатываются: «dice are locked». Ошибка исправляется только через «новый бросок» в логе с пометкой GM.
- Сохранение после каждого действия; при перезагрузке — продолжить партию.

---

## 10. Тестирование

**Юнит-тесты движка:**

- 5 попаданий по Stamina 3 → 1 потеря, остаток игнорируется.
- 12 костей при 4+ → ожидаемо 8 попаданий; 6 костей при 4+ → 4.
- Приказ 7+ без офицера = 21/36 успеха; с офицером = 26/36.
  Справочно: 5+ = 30/36, 6+ = 26/36, 8+ = 15/36; с бонусом офицера
  требуемая сумма снижается на 1 (4+ = 33/36, 5+ = 30/36, 6+ = 26/36, 7+ = 21/36).
- Дабл-1 всегда заканчивает фазу, дабл-6 — нет.
- Wavering бьёт только на 6, не может Rally второй раз за фазу.
- Lucky Blow только на дабл-1; Old Wound — на 2 или 3.
- Отказ от дуэли: все юниты проверяют мораль, −1 Honour, Sly без проверки.

**Сценарные тесты:**

- Полная игра Gå På! по заранее заданному seed'у → финальный Honour совпадает с эталоном.
- Компания из 3 юнитов: проверка конца миссии на ходу 1.
- Проверка активации: 8 юнитов не дают 8 действий — фаза обрывается на первом провале.

---

## 11. Вехи

| Веха | Результат | Критерий готовности |
|---|---|---|
| M0 | Каркас, типы, `data/`, RNG, лог | `npm test` зелёный |
| M1 | Army builder + офицер + setup миссии A | Можно собрать 24 очка и начать игру |
| M2 | SVG-стол, токены, линейка, перемещение | Модели ходят, сцепление 3" соблюдается |
| M3 | Стрельба, атака, реакции, мораль, Wavering | Полный бой по книге |
| M4 | Конец миссии A + Honour + end screen | Игра доходит до финального счёта |
| M5 | Privacy gate, подсказки, RU/EN, сохранение | Два игрока играют без книги |

---

## 12. Вне MVP (дорожная карта)

- **v1.1:** кампания офицера (Honour, ранг, трейты, ранения/плен), Special Orders с авто-проверкой.
- **v1.2:** миссии D (River Crossing), G (Beating Up Quarters), H (Storm the Redoubt), затем остальные.
- **v1.3:** полный редактор местности и LOS-полигоны.
- **v2.0:** онлайн-мультиплеер через WebSocket, скрытая информация на сервере, зрители.

---

## 13. RULES_DECISIONS

Фиксированные решения по местам, где книга оставляет простор для толкования или где приложение обязано выбрать конкретное поведение.

### 13.1. Половина состава

- 12 моделей → «выше половины» = **7+**, «на половине и ниже» = **6 или меньше**.
- 6 моделей → **4+** / **3 или меньше**.
- Regimental Gun: расчёт **4+** → 12 костей, **3 или меньше** → 6.
- Хранится в `data/thresholds.json`, не хардкодится в движке.

### 13.2. First Salvo

- Даёт **+1 к финальному порогу** первого боевого броска юнита (`4+` станет `3+`).
- Тратится в момент первого броска, даже если бросок провален.
- Применяется к Attack value, Defence value **или** Shoot value — в зависимости от того, что происходит первым.

### 13.3. Lucky Blow офицера

- Проверяется **до** удаления моделей, при каждой потере от Shooting или Attack.
- Дабл-1 на 2d6 → офицер выбран casualties.
- Если офицер — последняя модель в юните, проверка не делается.
- От потерь от Morale / Rally / Wild Charge проверки **нет**.
- Old Wound: поражение на **2 или 3**; Blessed: иммунитет.

### 13.4. Вызов и отказ от вызова

- Вызов: в начале фазы активации, офицеры живы/не в бегстве, юниты офицеров в пределах 12", юнит вызывающего не Wavering, не более одного вызова за игру. Юнит вызвавшего офицера не делает ни Wild Charge, ни Ordered activation в этой фазе.
- Обычный отказ: каждый юнит refused-стороны делает Morale test, игрок теряет 1 Honour сразу.
- Sly: отказ без Morale test (но −1 Honour остаётся, если книга не говорит обратного — в книге сказано только «without incurring the usual Morale test»).
- Дуэль: по 3 кубика одновременно, попадание на 5–6, «лучший из трёх ударов»; Duellist в дуэли попадает только на 6, Fencing Master — на 4–6. Апгрейды юнитов и Stamina не влияют. Победитель +1 Honour, проигравший офицер убирается и его компания сразу проходит Morale test; ничья — оба возвращаются без эффектов.

### 13.5. Потери при Evade

- Evade — реакция на успешный вражеский Attack: тест 7+, при провале юнит стоит и не стреляет/не двигается; Wavering не может Evade.
- Успешный Evade: сразу Skirmish по атакующему (−1 к попаданиям, отменяется апгрейдом Veteran), отход на пол-хода для Evade (не ближе к атакующему), затем атакующий при движении полным рывком пытается восстановить контакт.
- Skirmish-урон от Evading-юнита складывается в `pendingEvadeCasualties`.
- Morale и Lucky Blow проверяются **в конце Attack**, после основного боя (включая случай fizzle, если контакт не восстановлен).
- Эти потери учитываются при сравнении «кто потерял больше» и при отступлении.

### 13.6. Порядок применения модификаторов Stamina

1. Базовое Stamina юнита.
2. **Пересечённая местность в бою:** перезапись на **2** для обеих сторон (Ferocious сохраняет свои A/D, но не Stamina).
3. **Укрытие:** +1. Итого в пересечённой местности с укрытием → **3**.
4. Укрепления (Mission E/H): **+2 только против Shooting**, не против Attack.
5. Для Shooting пересечённая местность Stamina **не** меняет — только укрытие +1.

### 13.7. Мораль

- `-1 за каждую потерю за игру` считает **все** удалённые модели юнита, включая дезертиров неудачного Rally.
- Несколько триггеров одновременно → **один** тест на юнит.
- Потери от самого Morale test не вызывают новый Morale test.
- Провал > 0 → отступ пол-хода + Wavering; провал ≤ 0 → бегство со стола (routed).
- Wavering + новый Wavering → −1 модель + отступ.

### 13.8. Rally

- Проверяются **все** Wavering-юниты в начале фазы; пропуск запрещён.
- Провал → −1 модель + отступ; фаза **не** заканчивается.
- Успех снимает маркер, но юнит больше не активируется в этой фазе.
- Единственный способ снять Wavering: успешный Rally или дабл-6 → результат 1 в таблице событий.

### 13.9. Дабл-1 / дабл-6

- Событие применяется **после** завершения действия, которое вызвало бросок.
- Дабл-1 → фаза заканчивается всегда, даже при Natural Leader / Commanding.
- Дабл-1 → 1: удаление ≥4 очков юнитов **один раз за игру**; повтор → юнит автоматически Wavering.
- Дабл-6 → 6: подкрепление 4 очка **один раз за игру**; повтор или отсутствие юнита → выбрать другой эффект.
- Дабл-1 → 4: «Attack!» может дать дополнительный приказ тому же юниту, но фаза всё равно завершается после него.
- Дабл-6 → 1: один Wavering-юнит Rally без теста.

### 13.10. Активация и трейты

- Бонус офицера **+1** действует, если его юнит в 12" и офицер не Wavering / в игре.
- `Gå På!`, `Offensive`, `Musketry Master`: авто-успех одного Move / Attack / Shoot соответственно раз в ход, в 12" от офицера. Offensive **не** применяется к Wild Charge.
- `Natural Leader` и `Commanding`: переброс одного неудачного Move/Attack/Shoot за ход в 12". Реализованы как отдельные флаги; при наличии обоих можно перебросить два разных броска.
- `Patient`: игнорировать один обязательный Wild Charge за ход.
- `Brave`: +2 к морали вместо +1.
- `Feared`: враг проверяет мораль от потерь, нанесённых юнитом офицера, с −1.
- `Brutal`: авто-проход неудачного Rally ценой одной модели.
- `Inspirational`: переброс всех неудачных Rally один раз.
- `Cautious`: юнит офицера не может получить приказ Attack (Wild Charge остаётся).
- `Weak`: на один кубик меньше в бою и стрельбе (11 или 5).
- `Careless`: Wild Charge; если юнит уже имеет его — проверка не делается, рывок обязателен.

### 13.11. Close Order

- Pike: только приказом Move, ≥6 моделей, не в пересечённой местности, не Wavering.
- Эффект: Attack и Move → `6+`, +1 к броскам Attack и Defence; при сохранении контакта враг отступает, если он тоже не в Close Order.
- Распад: <6 моделей, вход в пересечённую местность или Wavering → снять маркер сразу.
- Shot: получает Close Order бесплатно при `scenarioFlags.post1678 = true`.

### 13.12. Стрельба

- 12 костей выше половины, 6 на половине и ниже.
- −1 на каждый кубик на дистанции **≥12"** (не «больше 12»).
- LOS: союзные юниты не блокируют, вражеские — блокируют; сквозь лес/дым видно до 3", цель считается в укрытии.
- Пушка: сектор **90°** от дула; поворот — приказ Move.
- Приоритет цели: враг, способный дотронуться до вас в следующий activation, выбирается обязательно.
- Нельзя делить стрельбу между целями; ответного огня нет.

### 13.13. Движение

- Пользовательские зоны: **1"** между союзниками, **3"** между врагами; контакт только через Attack.
- Пересечённая местность делит **оставшееся** движение модели пополам; Fleet Footed игнорирует.
- Obstacle: подойти → `obstacleHalted` → перейти в следующий Move без задержки.
- Impassable: пересечение запрещено; при попытке — потери по d6 против Morale.
- Сцепление: все модели в пределах 3" от выбранной центральной модели; для пушки центр — сама пушка.

### 13.14. Атака и отступ

- Дерутся **все** модели обоих юнитов, а не только в контакте.
- Wavering-защитник поражается только на «6».
- Ничья по потерям (включая 0) → отступает атакующий.
- После отступа дистанция до врага должна быть ≥3"; если не выходит — потери по blocked-retreat правилу.
- Compulsory follow-up: Gallopers, Clansmen и обладатели Wild Charge, если атаковали или сделали Counter-charge; не более одного follow-up за ход.
- Штурм: можно занять позицию защитника у препятствия/здания, но не продвигаться дальше.

### 13.15. Миссия A: Gå På!

- Зоны фиксированы сценарием: **атакующий — North edge, защитник — South edge**.
  Общее правило «атакующий выбирает зону первым» здесь не применяется.
- Проверка конца — **в начале хода**, до активации.
- Считаются все юниты на столе у обеих сторон; если ≤5 → бросок d6; если `d6 > число юнитов` → текущий ход финальный.
- Компания из 3 юнитов поэтому проверяет условие уже на ходу 1 (известная особенность книги).
- Победа: сумма очков вражеских юнитов, **routed или уничтоженных**; повреждённые, но присутствующие не считаются.
- Больше очков → 5 Honour; ничья → по 3 Honour каждому.

### 13.16. Special Orders и Honour

- До 3 Special Orders; стоимость 1–3 Honour.
- Каждый **невыполненный** даёт −1 Honour, даже при проигрыше миссии.
- Wavering или отступающие юниты не приносят Honour за задания (исключение: Wavering-юнит, который атакуют).
- В MVP Special Orders вводятся вручную; авто-проверка условий — v1.1.

---

### 14. Открытые вопросы

1. Нужна ли в MVP визуализация «объёма» укрытия (процент моделей под укрытием) или достаточно чекбокса «majority in cover»?
2. Хранить ли `post1678` как сценарный флаг или как апгрейд юнита Shot?
3. Делать ли экспорт лога в формате, пригодном для повторного импорта как replay?
4. Нужен ли «GM-режим» ручной правки состояния для домашних ruling'ов между бросками?
5. Какие из 9 остальных миссий добавить следующими после A? Предварительно: D → G → H.

---

## 15. Process rules

- `ARCHITECTURE.md` — единственный источник истины по стеку, структуре, модели данных,
  конечному автомату, API движка и вехам. Отклонения фиксируются в документе
  до изменения кода.
- Раздел 13 `RULES_DECISIONS` обязателен для движка. Любая новая неоднозначность
  книги сначала записывается в §13, и только затем реализуется.
- Тесты — часть каждого изменения в `engine/`: одновременно добавляется/обновляется
  тест в `src/test/engine/*.test.ts` или `src/test/scenarios/gameA.test.ts`.
- Готовность вехи M0–M5 = зелёный `npm test`.
- Открытые вопросы §14 закрываются обсуждением и записью в документ.
- Скоуп MVP не расширяется без отдельного запроса: только миссия A и hot-seat.
  Модуль на базе Lion Rampant — отдельная задача.

### Чеклист изменения

1. Сверить поведение с §5–7 и §13.
2. Изменить модуль движка.
3. Обновить юнит-тест для нового поведения и граничного случая.
4. Прогнать `npm test`.
5. Если изменились модель данных или поток — обновить `ARCHITECTURE.md`
   в той же итерации.
6. Зафиксировать результат в логе партии (для replay).

---

## 16. Корень проекта

Код лежит в подпапке `app/` рядом с этим документом.
Все пути `src/...` в §3–§10 относительны от неё.

---

## 17. Статус вех

- **M0 — завершена.** `npm test`: 4 файла / 21 тест зелёные. `npm run build` проходит.
  В каркасе проекта: каталог данных, типы, `Rng`, лог и снапшот для replay.
  Исправлена арифметика 2d6 в §10 и тестах (7+ = 21/36, не 15/36).
- **M1 — завершена.** `npm test`: 8 файлов / 39 тестов зелёные. `npm run build` проходит.
  14 компаний из книги, ручной набор с валидацией 24 очков, офицер 2d6/3d6,
  местность, авто-развёртывание по §4.1, Special Orders, privacy gate, RU/EN.
  Зафиксировано: в миссии A зоны фиксированы North/South (§13.15).
- **M2 — завершена.** `npm test`: 9 файлов / 45 тестов зелёные. `npm run build` проходит.
  SVG-стол 48×36", зоны миссии A, сетка 1", токены с drag-and-drop,
  линейка с кругами 1"/3", инспектор юнита, PhaseStepper.
  Движок: `geometry.ts` проверяет сцепление 3" (центр пушки — gun-модель),
  запрет <1" к союзникам и <3" к врагам, границы стола; невалидный ход откатывается.
- **M3 — базовый боевой цикл завершён.** `npm test`: 15 файлов / 67 тестов зелёные. `npm run build` проходит.
  Движок: `dice.ts`, `combat.ts`, `morale.ts`, `activation.ts`, `shoot.ts`, `attack.ts`, `reactions.ts`.
  Стрельба (d6 на модель, shootValue, дальность/укрытие, First Salvo, stamina/cover),
  атака (attack/defence d6, rough terrain = 5+/Stamina 2, ничья -> защитник),
  мораль (2d6 - потери - штраф за пол-роты + бонус офицера; fail = Wavering/retreat, 0- = rout, повторный fail wavering = -1 модель),
  rally (успех снимает Wavering, провал -1 модель), активации Move/Shoot/Attack (2d6).
  Реакции (базово): Wild Charge проверка 3"/12" + тест 7+, Counter-charge (для юнитов с правилом), Evade (для юнитов с правилом), флаг обязательного Follow-up для Gallopers/Clansmen/Wild Charge.
  UI: панель боя (target, тест активации, Shoot/Attack/Rally/End turn, Wild Charge/Counter-charge/Evade), авто-мораль при потерях, Shift+click для цели.
- **M4 — базовая кампания/итог завершена.** `npm test`: 17 файлов / 73 теста зелёные. `npm run build` проходит.
  Движок: `hazard.ts` (Lucky Blow, рана офицера d6), `missionA.ts` (проверка конца по порогу/броску, подсчёт очков по уничтоженным очкам роты, honour по missionA.json).
  Store/UI: `Check end`, `End battle` -> экран результата, накопление honour в кампании, `Next battle` (2+ боя, офицер сохраняет статус ранен/жив/мертв), история кампании.
  Ограничения на момент M4: автоперемещение при отступлении/follow-up/evade/charge вручную (drag), LOS/дистанция до Shoot/Attack не enforced геометрически, таблица ран офицера упрощена (d6).
- **M4+ добивки.** `npm test`: 19 файлов / 78 тестов. Добавлены проверка дальности стрельбы (`shootRangeCheck`) и контакт для атаки (`attackContactCheck`, edge gap <= 1"), кнопка `Lucky Blow (-1)` по выбранной цели.
  Дополнительно: простая LOS-проверка для стрельбы (блокируют `obscuring`/`impassable` rect/circle), авто-перемещения `Retreat 3"`, `Follow-up 3"`, `Evade move` (от/к выбранной цели).
- **M4+ добивки (продолжение).** `npm test`: 20 файлов / 87 тестов, `npm run build` проходит.
  §13.9 реализована таблично: double 1/6 бросает d6 и применяет строку `doubleTable.json`; double 1 всегда завершает фазу. Эффекты: `removeUnits` (1 раз за игру), `retreatFull/Half`, `Attack!` (доп. приказ), `autoWaver`, `loseHonour`, `autoRally`, `honour`, `reuseFirstSalvo`, `extraActivation`, `gainSpecialCharacter`, `reinforcements` (1 раз за игру).
  `validateUnitPlacement` получил `contactUnitId`: контакт 0" разрешён только с выбранной целью через Attack/follow-up; обычные лимиты 1" союзники / 3" враги сохранены. Авто-перемещения пробуют смещения с разворотом до ±60° и принимают только валидную позицию.
- **M4+ добивки (charges).** `npm test`: 21 файл / 89 тестов, `npm run build` проходит.
  `nearestEnemyUnit` + `doWildCharge`: цель выбирается принудительно (ближайший враг), UI-селектор цели обновляется; при обязательном рывке (враг в 3") тест не нужен, иначе 7+; успех/авто — автоматическое движение до контакта с валидацией, провал — флаг `wildChargeFailedThisPhase` (фаза не заканчивается, но доступен только Move). Counter-charge тоже двигает в контакт при успехе. Позже Attack после рывка стал автоматическим (см. ниже).
- **M4+ добивки (geometry).** `npm test`: 21 файл / 91 тест, `npm run build` проходит.
  `geometry.ts`: добавлены `pointInPolygon`, `segmentIntersectsPolygon`, `pointInTerrainShape`, `pathBlockedByImpassable`. `impassable` теперь блокирует размещение моделей и путь авто-перемещений; LOS учитывает polygon-террейн (не только rect/circle).
- **M4+ добивки (charge attack).** `npm test`: 21 файл / 92 теста, `npm run build` проходит.
  Общий поток `resolveAttackFlow` (контакт → Attack → мораль → флаг `attackResolvedThisPhase`) используется и ручной кнопкой, и авто-рывками. Wild Charge/Counter-charge при успешном контакте сразу разрешают Attack; повторный `doAttack` в фазе блокируется. Тесты: авто-Attack после Wild Charge, запрет дубля, авто-Attack после Counter-charge (seed 2).
- **M4+ добивки (офицер/Lucky Blow).** `npm test`: 21 файл / 95 тестов, `npm run build` проходит.
  `hazard.ts`: `officerLuckyBlowCheck` (§13.3) вызывается до удаления моделей при потерях от Shooting/Attack и через кнопку Lucky Blow. Дабл-1 на 2d6 убивает офицера; Old Wound — на 2/3; Blessed иммунитет; если офицер последняя модель, проверки нет. Убитый офицер считается одной из потерь (обычных моделей убирается на 1 меньше). `ShootResult`/`AttackResult` несут `officerChecks`, store пишет их в лог.
- **M4+ добивки (pathfinding).** `npm test`: 21 файл / 96 тестов, `npm run build` проходит.
  `geometry.ts`: `findDetourTranslation` — A* по сетке 0.5" с бюджетом хода; fallback в `findValidTranslation`, когда прямой сдвиг с разворотами до ±60° заблокирован. Каждый шаг проверяется на `impassable` и валидность размещения, full-height стена остаётся непреодолимой.
- **M4+ добивки (кампания офицера).** `npm test`: 22 файла / 100 тестов, `npm run build` проходит.
  `data/officerInjuries.json` + `officer.ts`: послебоевое ранение 2d6 (смерть/травма с потерей трейта/плен с выкупом 3–5 Honour/+1 или +3 Honour). `endBattle` применяет Injury и его Honour-делиту к офицеру и кампании; бонусы офицера не работают при `captured`. Таблица ран по Honour (`Ensign/Lieutenant/Captain/Major`, замена при ≤0 или ≥61) и `advanceOfficer` добавляют трейты при повышении и заменяют офицера после смерти/плена. Формулировки таблицы ранений даны укрупнённо по §2 разбора, без дословной транскрипции книги.
- **M4+ добивки (окно реакций атаки).** `npm test`: 23 файла / 106 тестов, `npm run build` проходит.
  Ручная атака разделена на `doAttack` → окно реакций → `resolvePendingAttack`. Пока объявление висит в `pendingAttack`, защитник может Evade (половина хода от атакующего) или Counter-charge (тест Wild Charge и вход в контакт); обе реакции применяются к цели объявленной атаки и не разрешают бой сразу. `resolvePendingAttack` проверяет контакт после Evade (потеря контакта = fizzle, атакующий помечается активированным), разрешает атаку и, при Counter-charge, даёт защитнику ответный удар, если он выжил. `cancelAttack` снимает объявление; `endTurn`/`nextBattle`/`reset` очищают окно. Wild Charge/Counter-charge вне окна по-прежнему разрешают Attack автоматически.
- **M4+ добивки (бонусный Attack по дабл-1).** `npm test`: 23 файла / 106 тестов, `npm run build` проходит.
  `applyActivationDouble` помечает `extraOrder: 'attack'` для дабл-1 → 4. Store держит отдельный `bonusAttackUnitId`: обычные приказы заблокированы, пока не разрешён бонусный Attack того же юнита; `pendingAttack.bonus` проводит его через то же окно реакций и после разрешения снимает флаг (фаза завершается). Shoot/Rally/Wild Charge при ожидающем бонусе отклоняются.
  Ограничение остаётся: миссия Rescue для пленного офицера не реализована (MVP — только миссия A).
- **M4 закрыта (§13.4 + §13.5).** `npm test`: 26 файлов / 118 тестов зелёные, `npm run build` проходит.
  `challenge.ts` + UI панель Challenge: вызов в начале фазы (юниты в 12", юнит вызывающего не Wavering, 1 раз за игру),
  отказ (−1 Honour, Morale всех юнитов; Sly без Morale), дуэль 3d6 с попаданием 5+ (Fencing Master 4+, Duellist только 6),
  +1 Honour победителю, мгновенный Morale test компании проигравшего; фаза начинается с `challenge`, флаг `challengeIssuedThisPhase` блокирует приказы/рывок юнита офицера до конца фазы.
  §13.5: `rollEvadeSkirmish` (тест Evade 7+, Skirmish со −1 без Veteran), `pendingEvadeCasualties` накапливаются и применяются в конце атаки
  (включая fizzle), участвуют в сравнении потерь, отступлении, Lucky Blow и Morale.
- **M5 — завершена.** `npm test`: 30 файлов / 138 тестов зелёные, `npm run build` проходит.
  Privacy gate закрывает весь экран и не рендерит стол перед каждой фазой Player B (и при старте/загрузке с активным B),
  с выбором языка игроком B; ручная кнопка «Передать устройство».
  Подсказки: `HintsPanel` с контекстными советами по фазе, выделению, окну реакций, вызову, бонусному Attack
  и блокирующим флагам + раскрываемая шпаргалка из 15 разделов и локализованной таблицы даблов.
  Полная RU/EN паритетность UI (словари с проверкой ключей/подстановок в тестах), данных (`i18n/text.ts`:
  трейты, backgrounds, ранения, сообщения движка и лога) и подсказок (`i18n/hints.ts`).
  Версионированное автосохранение `localStorage` (`SAVE_VERSION = 1`, ключ `pikemans-lament.save`,
  отдельный ключ языка) с восстановлением состояния детерминированного `Rng`, проверкой версии/структуры
  и экраном «Продолжить сохранённую партию».
