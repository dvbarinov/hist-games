import type { Lang } from './index';

/** Точные соответствия для строк движка и данных (RU → EN / EN → RU). */
const RU_TO_EN: Record<string, string> = {
  // company.ts
  'Нужно минимум 3 юнита': 'At least 3 units required',
  'Максимум 10 юнитов': 'Maximum 10 units',
  'Разрешена только одна Regimental Gun': 'Only one Regimental Gun allowed',
  // geometry.ts
  'Нарушено сцепление: все модели должны быть в 3" от центральной':
    'Cohesion broken: all models must be within 3" of the central model',
  'Модели перекрываются': 'Models overlap',
  'Слишком близко к союзнику (минимум 1")': 'Too close to a friendly model (minimum 1")',
  'Слишком близко к врагу (минимум 3", контакт только атакой)':
    'Too close to an enemy (minimum 3", contact only via Attack)',
  // doubleTable.json
  'Старшие офицеры забирают ≥4 очков юнитов; повтор → юнит автоматически Wavering':
    'Senior officers remove ≥4 points of enemy units; repeat → unit becomes Wavering',
  'Один Wavering-юнит Rally без теста': 'One Wavering unit rallies without a test',
  'Юнит делает полный ход от ближайшего врага': 'Unit makes a full move away from the nearest enemy',
  'Офицер получает +1 Honour за пафос': 'Officer gains +1 Honour for panache',
  'Юнит делает половинный ход от ближайшего врага': 'Unit makes a half move away from the nearest enemy',
  'Один Shot, уже использовавший First Salvo, использует его снова':
    'One Shot that already used First Salvo uses it again',
  'Атака ближайшего врага или полный ход к нему; затем фаза заканчивается':
    'Attack the nearest enemy or make a full move toward it; then the phase ends',
  'Повторный приказ тем же юнитом, если он не Wavering':
    'Another order to the same unit if it is not Wavering',
  'Юнит автоматически Wavering': 'Unit automatically becomes Wavering',
  'Юнит получает Agitator/Priest/Hero бесплатно': 'Unit gains an Agitator/Priest/Hero for free',
  'Офицер теряет 1 Honour': 'Officer loses 1 Honour',
  'Прибывает подкрепление на 4 очка': 'A 4-point reinforcement arrives',
  // officerTraits.json
  'Юнит офицера не может получить приказ Attack': 'Officer’s unit cannot receive an Attack order',
  'На один fighting die меньше в бою и стрельбе': 'One fewer fighting die in combat and shooting',
  'Wild Charge у юнита офицера': 'Officer’s unit gains Wild Charge',
  'Авто-проход Rally ценой одной модели': 'Auto-passes Rally at the cost of one model',
  '+2 к морали вместо +1': '+2 to Morale instead of +1',
  'Переброс одного неудачного hit die': 'Reroll one failed hit die',
  'Авто-успех Move раз в ход': 'Auto-success on Move once per turn',
  'Игнорировать один обязательный Wild Charge': 'Ignore one mandatory Wild Charge',
  '+5 Honour': '+5 Honour',
  '±1 при выборе атакующего/защитника': '±1 when choosing attacker/defender',
  'Хит в дуэли на 4–6': 'Hit in a duel on 4–6',
  'Авто-успех Attack раз в ход (не Wild Charge)': 'Auto-success on Attack once per turn (not Wild Charge)',
  'Авто-успех Shoot раз в ход': 'Auto-success on Shoot once per turn',
  'Переброс всех неудачных Rally один раз': 'Reroll all failed Rally dice once',
  'Враг проверяет мораль от ваших потерь с −1': 'Enemy tests Morale from your losses at −1',
  'Переброс одного Failed Move/Attack/Shoot за ход': 'Reroll one failed Move/Attack/Shoot per turn',
  // officerBackgrounds.json
  'Юнит офицера получает Wild Charge; если он уже есть — рывок обязателен':
    'Officer’s unit gains Wild Charge; if it already has it, the charge is mandatory',
  'No Activation bonus within 12 inches': 'No Activation bonus within 12 inches',
  'Можно отказаться от вызова без Morale test': 'May refuse a challenge without a Morale test',
  'Нет бонуса к морали в 12 inches': 'No Morale bonus within 12 inches',
  'Погибает от Lucky Blow на 2 или 3': 'Killed by a Lucky Blow on 2 or 3',
  'Только красивые усы и борода': 'Only a splendid moustache and beard',
  'В дуэли поражается только на 6': 'Hit in a duel only on 6',
  'Иммунитет к Lucky Blow': 'Immune to Lucky Blow',
  'Переброс до двух неудачных hit dice': 'Reroll up to two failed hit dice',
  'Один переброс Move/Attack/Shoot за ход в 12 inches':
    'One Move/Attack/Shoot reroll per turn within 12 inches',
  // officerInjuries.json
  'Позорная смерть': 'Coward’s Death',
  'Офицер расстрелян за трусость; назначается новый': 'Officer shot for cowardice; a new officer is appointed',
  'Тяжёлая рана': 'Grave Wound',
  'Тяжёлая рана; теряется случайный трейт': 'Grave Wound; a random trait is lost',
  'Плен': 'Captured',
  'Плен; выкуп 3 Honour': 'Captured; ransom costs 3 Honour',
  'Плен; выкуп 4 Honour': 'Captured; ransom costs 4 Honour',
  'Плен; выкуп 5 Honour': 'Captured; ransom costs 5 Honour',
  'Героическое возвращение': 'Heroic Return',
  'Героическое возвращение; +1 Honour': 'Heroic Return; +1 Honour',
  'Героическое возвращение; +3 Honour': 'Heroic Return; +3 Honour',
};

const EN_TO_RU: Record<string, string> = Object.fromEntries(
  Object.entries(RU_TO_EN).map(([ruText, enText]) => [enText, ruText]),
);

type Pattern = [RegExp, (m: RegExpMatchArray) => string];

const EN_TO_RU_PATTERNS: Pattern[] = [
  [/^Move blocked: (.*)$/, (m) => `Ход заблокирован: ${translateText(m[1], 'ru')}`],
  [/^Moved model (\S+) ([\d.]+)"$/, (m) => `Перемещена модель ${m[1]} на ${m[2]}"`],
  [/^Game started · Mission A: Gå På!$/, () => 'Игра началась · Миссия A: Gå På!'],
  [/^Wavering unit cannot be ordered \(Rally only\)$/, () => 'Юнит Wavering не может получить приказ (только Rally)'],
  [/^Officer issued a challenge: unit cannot receive orders this phase$/, () => 'Офицер объявил вызов: юнит не получает приказов в этой фазе'],
  [/^Officer issued a challenge: unit cannot Wild Charge this phase$/, () => 'Офицер объявил вызов: юнит не делает Wild Charge в этой фазе'],
  [/^Only Move allowed after failed Wild Charge \((\w+) blocked\)$/, () => 'После провала Wild Charge разрешён только Move'],
  [/^Double 1 → Attack! bonus order is pending for (\S+)$/, (m) => `Дабл-1 → Attack! ожидает бонусный приказ для ${m[1]}`],
  [/^Double 1 → Attack! bonus order belongs to (\S+)$/, (m) => `Дабл-1 → Attack! бонусный приказ принадлежит ${m[1]}`],
  [/^Double 1 → 4: bonus Attack order granted — select target and Declare Attack$/, () => 'Дабл-1 → 4: дан бонусный приказ Attack — выберите цель и объявите атаку'],
  [/^Double 1 → 4: bonus Attack order consumed, phase ends$/, () => 'Дабл-1 → 4: бонусный Attack использован, фаза заканчивается'],
  [/^DOUBLE ([16]) → (\d+): (.*)$/, (m) => `ДАБЛ-${m[1]} → ${m[2]}: ${translateText(m[3], 'ru')}`],
  [/^Double ([16]) → (\d+): (.*)$/, (m) => `Дабл-${m[1]} → ${m[2]}: ${translateText(m[3], 'ru')}`],
  [/^Shoot blocked: (.*)$/, (m) => `Shoot заблокирован: ${translateText(m[1], 'ru')}`],
  [/^Shoot: (\d+) hits, (\d+) casualties to (\S+)$/, (m) => `Shoot: ${m[1]} попаданий, ${m[2]} потерь у ${m[3]}`],
  [/^Morale: (pass|waver|rout|alreadyWavering) \(score (\d+) vs (\d+)\+\)$/, (m) => `Мораль: ${moraleOutcome(m[1], 'ru')} (${m[2]} против ${m[3]}+)`],
  [/^Morale\((defender|attacker|evade skirmish)\): (pass|waver|rout|alreadyWavering)$/, (m) =>
    `Мораль(${m[1] === 'defender' ? 'защитник' : m[1] === 'attacker' ? 'атакующий' : 'Evade Skirmish'}): ${moraleOutcome(m[2], 'ru')}`],
  [/^(Refusal|Officer defeated) morale (\w+): (pass|waver|rout|alreadyWavering) \((\d+) vs (\d+)\+\)$/, (m) =>
    `${m[1] === 'Refusal' ? 'Отказ' : 'Офицер повержен'}: мораль ${m[2]}: ${moraleOutcome(m[3], 'ru')} (${m[4]} против ${m[5]}+)`],
  [/^Error: (.*)$/, (m) => `Ошибка: ${translateText(m[1], 'ru')}`],
  [/^Attack already declared — resolve or cancel it first$/, () => 'Attack уже объявлен — сначала разрешите или отмените его'],
  [/^Attack already resolved this phase$/, () => 'Attack уже разрешён в этой фазе'],
  [/^(?:Attack|Charge Attack|Counter-charge Attack) blocked: (.*)$/, (m) => `Attack заблокирован: ${translateText(m[1], 'ru')}`],
  [/^(Bonus )?Attack declared against (\S+) — reaction window \(Evade \/ Counter-charge\)\. Resolve Attack to continue\.$/, (m) =>
    `${m[1] ? 'Бонусный ' : ''}Attack объявлен против ${m[2]} — окно реакций (Evade / Counter-charge). Разрешите Attack для продолжения.`],
  [/^Attack: A hits (\d+) \(cas (\d+)\), D hits (\d+) \(cas (\d+)\)(.*), (attacker wins|defender wins\/tie)\.(.*)$/, (m) =>
    `Attack: A попаданий ${m[1]} (потерь ${m[2]}), D попаданий ${m[3]} (потерь ${m[4]})${translateText(m[5], 'ru')}, ${m[6] === 'attacker wins' ? 'победа атакующего' : 'защитник удерживает'}.${translateText(m[7], 'ru')}`],
  [/^Evade: target out of contact \((.*)\) — attack fizzles$/, (m) => `Evade: цель вышла из контакта (${translateText(m[1], 'ru')}) — атака не состоялась`],
  [/^Evade skirmish \+(\d+) to attacker \(resolved at end of Attack\)$/, (m) => `Evade Skirmish +${m[1]} к атакующему (разрешается в конце Attack)`],
  [/^Counter-charge declared — defender also counts as attacker$/, () => 'Counter-charge объявлен — защитник тоже считается атакующим'],
  [/^Counter-charge Attack: defender strikes back$/, () => 'Counter-charge Attack: защитник отвечает ударом'],
  [/^Counter-charge: no contact after enemy Attack \((.*)\)$/, (m) => `Counter-charge: нет контакта после вражеской атаки (${translateText(m[1], 'ru')})`],
  [/^Attack cancelled$/, () => 'Attack отменён'],
  [/^Challenge unavailable: (.*)$/, (m) => `Вызов недоступен: ${translateText(m[1], 'ru')}`],
  [/^Officer ([AB]) issues a Challenge — accept or refuse$/, (m) => `Офицер ${m[1]} объявляет вызов — принять или отказаться`],
  [/^Challenge accepted: duel, 3 dice each \(no upgrades or Stamina\)$/, () => 'Вызов принят: дуэль, по 3d6 (апгрейды и Stamina не действуют)'],
  [/^Challenge refused by ([AB]): -1 Honour(.*)$/, (m) => `Вызов отклонён игроком ${m[1]}: −1 Honour${translateText(m[2], 'ru')}`],
  [/^Duel: A ([\d, ]+) → (\d+) hits; B ([\d, ]+) → (\d+) hits$/, (m) =>
    `Дуэль: A ${m[1]} → ${m[2]} попаданий; B ${m[3]} → ${m[4]} попаданий`],
  [/^Duel draw: both officers return to their units$/, () => 'Ничья в дуэли: оба офицера возвращаются в свои юниты'],
  [/^Officer ([AB]) defeated and removed; Officer ([AB]) \+1 Honour$/, (m) =>
    `Офицер ${m[1]} повержен и удалён; офицер ${m[2]} получает +1 Honour`],
  [/^Rally: (SUCCESS|FAIL) \((\d+) vs (\d+)\+\)$/, (m) => `Rally: ${m[1] === 'SUCCESS' ? 'УСПЕХ' : 'ПРОВАЛ'} (${m[2]} против ${m[3]}+)`],
  [/^Wild Charge: already tested this phase$/, () => 'Wild Charge уже проверялся в этой фазе'],
  [/^Wild Charge: not required \((.*)\)$/, (m) => `Wild Charge не требуется (${translateText(m[1], 'ru')})`],
  [/^Wild Charge: AUTO \((.*)\) — target forced: (\w+)$/, (m) => `Wild Charge: АВТО (${translateText(m[1], 'ru')}) — цель: ${m[2]}`],
  [/^Wild Charge test: (PASS — must charge|FAIL — holds) \((\S+)=(\d+) vs (\d+)\+\); target forced: (\w+)$/, (m) =>
    `Тест Wild Charge: ${m[1] === 'PASS — must charge' ? 'УСПЕХ — обязательный рывок' : 'ПРОВАЛ — стоит'} (${m[2]}=${m[3]} против ${m[4]}+); цель: ${m[5]}`],
  [/^Wild Charge: reached (\w+) in contact — resolving Attack$/, (m) => `Wild Charge: достиг ${m[1]} в контакте — разрешаем Attack`],
  [/^Wild Charge: no legal charge path$/, () => 'Wild Charge: нет допустимого пути для рывка'],
  [/^Wild Charge: advanced up to ([\d.]+)" \((.*)\)$/, (m) => `Wild Charge: продвинулся до ${m[1]}" (${translateText(m[2], 'ru')})`],
  [/^Counter-charge: Evade already declared for this attack$/, () => 'Counter-charge: для этой атаки уже объявлен Evade'],
  [/^Counter-charge: unit cannot counter-charge$/, () => 'Counter-charge: юнит не может контратаковать'],
  [/^Counter-charge: no target$/, () => 'Counter-charge: нет цели'],
  [/^Counter-charge: (PASS|FAIL) \((\S+)=(\d+) vs (\d+)\+\) vs (\w+)$/, (m) =>
    `Counter-charge: ${m[1] === 'PASS' ? 'УСПЕХ' : 'ПРОВАЛ'} (${m[2]}=${m[3]} против ${m[4]}+) против ${m[5]}`],
  [/^Counter-charge: in contact with (\w+) — queued for declared Attack$/, (m) => `Counter-charge: в контакте с ${m[1]} — ответ отложен до разрешения атаки`],
  [/^Counter-charge: in contact with (\w+) — resolving Attack$/, (m) => `Counter-charge: в контакте с ${m[1]} — разрешаем Attack`],
  [/^Counter-charge: advanced but no contact \((.*)\)$/, (m) => `Counter-charge: продвинулся, но контакта нет (${translateText(m[1], 'ru')})`],
  [/^Counter-charge failed — declared Attack resolves normally$/, () => 'Counter-charge провален — объявленный Attack разрешается обычным порядком'],
  [/^Evade: Counter-charge already declared for this attack$/, () => 'Evade: для этой атаки уже объявлен Counter-charge'],
  [/^Evade: unit cannot evade$/, () => 'Evade: юнит не может уклониться'],
  [/^Evade: FAIL \((\S+)=(\d+) vs 7\+\) — stands and awaits attack$/, (m) =>
    `Evade: ПРОВАЛ (${m[1]}=${m[2]} против 7+) — остаётся и ждёт атаки`],
  [/^Evade declared: moved up to (\d+)" away(.*)$/, (m) =>
    `Evade объявлен: отход до ${m[1]}"${m[2].includes('resolve Attack') ? ' — разрешите Attack для проверки контакта' : '; атакующий может перенаправить удар'}`],
  [/^Evade declared: no legal path, unit remains in place$/, () => 'Evade объявлен: нет допустимого пути, юнит остаётся на месте'],
  [/^Evade Skirmish: (\d+) hits, (\d+) casualties pending against (\S+) \(resolved at end of Attack\)$/, (m) =>
    `Evade Skirmish: ${m[1]} попаданий, ${m[2]} отложенных потерь у ${m[3]} (разрешаются в конце Attack)`],
  [/^Lucky Blow: 1 model removed from target$/, () => 'Lucky Blow: у цели удалена 1 модель'],
  [/^Auto retreat 3" away from target$/, () => 'Авто-отступление 3" от цели'],
  [/^Auto follow-up up to 3" toward target$/, () => 'Авто-преследование до 3" к цели'],
  [/^Auto evade ([\d.]+)" away from target$/, (m) => `Авто-Evade ${m[1]}" от цели`],
  [/^End turn\. Active -> Player ([AB])$/, (m) => `Ход завершён. Активен игрок ${m[1]}`],
  [/^End check: (.*)$/, (m) => `Проверка конца: ${translateText(m[1], 'ru')}`],
  [/^Battle ended: (.*) \(A (\d+) \/ B (\d+)\)$/, (m) => `Бой завершён: ${translateText(m[1], 'ru')} (A ${m[2]} / B ${m[3]})`],
  [/^Officer ([AB]) injury: (.*) — (.*) \(2d6=(\S+)=(\d+), Honour ([+-]?\d+)\)$/, (m) =>
    `Ранение офицера ${m[1]}: ${translateText(m[2], 'ru')} — ${translateText(m[3], 'ru')} (2d6=${m[4]}=${m[5]}, Honour ${m[6]})`],
  [/^Honour this battle: A ([+-]?\d+), B ([+-]?\d+)$/, (m) => `Honour за бой: A ${m[1]}, B ${m[2]}`],
  [/^Campaign battle (\d+) started$/, (m) => `Начат бой кампании ${m[1]}`],
  [/^Officer ([AB]) — (.*)$/, (m) => `Офицер ${m[1]} — ${translateText(m[2], 'ru')}`],
  [/^FOLLOW-UP required!$/, () => ' Требуется FOLLOW-UP!'],
  [/^ Evade skirmish \+(\d+) to attacker\.$/, (m) => ` Evade Skirmish +${m[1]} к атакующему.`],
  // Engine reasons
  [/^Target not in contact \(([\d.]+)" edge gap, need contact\)$/, (m) => `Цель не в контакте (зазор ${m[1]}", нужен контакт)`],
  [/^In contact$/, () => 'В контакте'],
  [/^Target out of range \(([\d.]+)" > (\d+)"\)$/, (m) => `Цель вне дистанции (${m[1]}" > ${m[2]}")`],
  [/^No line of sight \(blocked by terrain\)$/, () => 'Нет Line of Sight (перекрыто местностью)'],
  [/^In range$/, () => 'В дистанции'],
  [/^Both companies routed$/, () => 'Обе компании разгромлены'],
  [/^Player ([AB]) company routed$/, (m) => `Компания игрока ${m[1]} разгромлена`],
  [/^End roll (\d+) > (\d+) living units$/, (m) => `Бросок конца ${m[1]} > ${m[2]} живых юнитов`],
  [/^End roll (\d+) <= (\d+) living units, battle continues$/, (m) => `Бросок конца ${m[1]} ≤ ${m[2]} живых юнитов, бой продолжается`],
  [/^Battle continues$/, () => 'Бой продолжается'],
  [/^Draw by routed points$/, () => 'Ничья по очкам разгрома'],
  [/^Player ([AB]) wins by routed points$/, (m) => `Победа игрока ${m[1]} по очкам разгрома`],
  [/^Enemy within (\d+)"$/, (m) => `Враг в ${m[1]}"`],
  [/^No enemy within (\d+)"$/, (m) => `Нет врага в ${m[1]}"`],
  [/^unit routed$/, () => 'юнит разгромлен'],
  [/^Challenge already used this game$/, () => 'Вызов уже использован в этой игре'],
  [/^Officer unavailable$/, () => 'Офицер недоступен'],
  [/^Enemy officer unavailable$/, () => 'Офицер противника недоступен'],
  [/^Officer is Wavering$/, () => 'Офицер в состоянии Wavering'],
  [/^Officer unit is Wavering or destroyed$/, () => 'Юнит офицера Wavering или уничтожен'],
  [/^Officer units are not within 12"$/, () => 'Юниты офицеров не в 12"'],
  [/^ \(Sly: no Morale tests\)$/, () => ' (Sly: без тестов морали)'],
  [/^Blessed: immune to Lucky Blow$/, () => 'Blessed: иммунитет к Lucky Blow'],
  [/^Officer is the last model — no Lucky Blow check$/, () => 'Офицер — последняя модель: проверки Lucky Blow нет'],
  [/^Officer killed$/, () => 'Офицер убит'],
  [/^Officer wounded \(-1 to tests next battle\)$/, () => 'Офицер ранен (−1 к тестам в следующем бою)'],
  [/^Officer escapes unharmed$/, () => 'Офицер остаётся невредимым'],
  [/^Double event table row missing$/, () => 'Строка таблицы даблов не найдена'],
  [/^Double 1 → 1: removed (\w+) \((\d+) pts\), once per game$/, (m) => `Дабл-1 → 1: удалён ${m[1]} (${m[2]} очков), раз за игру`],
  [/^Double 1 → 1: removal already used; unit is Wavering$/, () => 'Дабл-1 → 1: удаление уже использовано; юнит становится Wavering'],
  [/^Double 1 → 1: no 4\+ pt enemy; unit is Wavering$/, () => 'Дабл-1 → 1: нет врага за 4+ очков; юнит становится Wavering'],
  [/^Double 1 → (\d+): no enemy to retreat from$/, (m) => `Дабл-1 → ${m[1]}: нет врага для отступления`],
  [/^Double 1 → (\d+): retreat blocked, no legal position$/, (m) => `Дабл-1 → ${m[1]}: отступление заблокировано, нет допустимой позиции`],
  [/^Double 1 → (\d+): retreat ([\d.]+)" from (\w+)$/, (m) => `Дабл-1 → ${m[1]}: отступление ${m[2]}" от ${m[3]}`],
  [/^Double 1 → 4: Attack! extra order — resolve Attack now, then phase ends$/, () => 'Дабл-1 → 4: Attack! бонусный приказ — разрешите Attack, затем фаза заканчивается'],
  [/^Double 1 → 5: unit becomes Wavering$/, () => 'Дабл-1 → 5: юнит становится Wavering'],
  [/^Double 1 → 6: lose 1 Honour$/, () => 'Дабл-1 → 6: потеря 1 Honour'],
  [/^Double 6 → 1: (\w+) rallies automatically$/, (m) => `Дабл-6 → 1: ${m[1]} автоматически проходит Rally`],
  [/^Double 6 → 1: no Wavering unit to rally$/, () => 'Дабл-6 → 1: нет Wavering-юнита для Rally'],
  [/^Double 6 → 2: gain 1 Honour$/, () => 'Дабл-6 → 2: +1 Honour'],
  [/^Double 6 → 3: First Salvo restored$/, () => 'Дабл-6 → 3: First Salvo восстановлен'],
  [/^Double 6 → 4: extra activation for this unit$/, () => 'Дабл-6 → 4: дополнительная активация этого юнита'],
  [/^Double 6 → 5: unit gains a special character$/, () => 'Дабл-6 → 5: юнит получает специального персонажа'],
  [/^Double 6 → 6: reinforcements already used; gain 1 Honour instead$/, () => 'Дабл-6 → 6: подкрепление уже использовано; вместо этого +1 Honour'],
  [/^Double 6 → 6: no reinforcement available; gain 1 Honour instead$/, () => 'Дабл-6 → 6: нет доступного подкрепления; вместо этого +1 Honour'],
  [/^Double 6 → 6: (\w+) reinforcements deployed once per game$/, (m) => `Дабл-6 → 6: подкрепление ${m[1]} прибыло (раз за игру)`],
];

const RU_TO_EN_PATTERNS: Pattern[] = [
  [/^Цель не в контакте \(зазор ([\d.]+)", нужен контакт\)$/, (m) => `Target not in contact (${m[1]}" edge gap, need contact)`],
  [/^Игра началась · Миссия A: Gå På!$/, () => 'Game started · Mission A: Gå På!'],
  [/^Бросок конца (\d+) > (\d+) живых юнитов$/, (m) => `End roll ${m[1]} > ${m[2]} living units`],
  [/^Бросок конца (\d+) ≤ (\d+) живых юнитов, бой продолжается$/, (m) => `End roll ${m[1]} <= ${m[2]} living units, battle continues`],
  [/^Обе компании разгромлены$/, () => 'Both companies routed'],
  [/^Компания игрока ([AB]) разгромлена$/, (m) => `Player ${m[1]} company routed`],
  [/^Бой продолжается$/, () => 'Battle continues'],
  [/^Ничья по очкам разгрома$/, () => 'Draw by routed points'],
  [/^Победа игрока ([AB]) по очкам разгрома$/, (m) => `Player ${m[1]} wins by routed points`],
  [/^Офицер ([AB]) — (.*)$/, (m) => `Officer ${m[1]} — ${translateText(m[2], 'en')}`],
  [/^Офицер убит$/, () => 'Officer killed'],
  [/^Офицер ранен (−1 к тестам в следующем бою)$/, () => 'Officer wounded (-1 to tests next battle)'],
  [/^Офицер остаётся невредимым$/, () => 'Officer escapes unharmed'],
  [/^Компания должна стоить ровно 24 очка, сейчас (\d+)$/, (m) => `Company must cost exactly 24 points, currently ${m[1]}`],
  [/^Юнит (\d+): неизвестный апгрейд (\S+)$/, (m) => `Unit ${m[1]}: unknown upgrade ${m[2]}`],
  [/^Юнит (\d+): апгрейд (\S+) не подходит для (\S+)$/, (m) => `Unit ${m[1]}: upgrade ${m[2]} does not apply to ${m[3]}`],
  [/^Юнит (\d+): апгрейд (\S+) дублируется$/, (m) => `Unit ${m[1]}: duplicate upgrade ${m[2]}`],
  [/^Модель (\S+) вне стола$/, (m) => `Model ${m[1]} is off the table`],
  [/^Модель (\S+) в непроходимой местности$/, (m) => `Model ${m[1]} is in impassable terrain`],
];

function moraleOutcome(outcome: string, lang: Lang): string {
  const ruMap: Record<string, string> = {
    pass: 'успех',
    waver: 'Wavering',
    rout: 'разгром',
    alreadyWavering: 'уже Wavering',
  };
  return lang === 'ru' ? (ruMap[outcome] ?? outcome) : outcome;
}

/** Переводит канонические сообщения движка/данных без изменения состояния игры. */
export function translateText(text: string, lang: Lang): string {
  if (!text) return text;
  if (lang === 'en') {
    if (RU_TO_EN[text]) return RU_TO_EN[text];
    for (const [re, make] of RU_TO_EN_PATTERNS) {
      const match = text.match(re);
      if (match) return make(match);
    }
    return text;
  }
  if (EN_TO_RU[text]) return EN_TO_RU[text];
  for (const [re, make] of EN_TO_RU_PATTERNS) {
    const match = text.match(re);
    if (match) return make(match);
  }
  return text;
}

export function localizeDoubleText(text: string, lang: Lang): string {
  return translateText(text, lang);
}
