# The Pikeman’s Lament — цифровой стол

Hot-seat приложение по правилам *The Pikeman’s Lament*. Источник истины — `../ARCHITECTURE.md`.

## Разработка

```bash
npm install
npm test
npm run dev
npm run build
```

M4+ добивки: M0–M4 + проверка дальности/LOS стрельбы, контакт для атаки,
табличные double 1/6 (§13.9, doubleTable.json), Lucky Blow (-1),
авто Retreat/Follow-up/Evade move с проверкой валидности и контактом только с целью,
Wild Charge/Counter-charge с принудительной целью, автоматическим входом в контакт
и немедленным разрешением Attack (провал Wild Charge — только Move, фаза не заканчивается),
`impassable`-террейн блокирует перемещение, LOS учитывает polygon-террейн,
авто-движение обходит препятствия через A* по сетке 0.5".
Офицерский Lucky Blow по §13.3: дабл-1/Old Wound/Blessed, проверка до удаления моделей.
Кампания на 2+ боя, honour, экран результата, история; послебоевое ранение 2d6,
ранги по Honour и повышение с новыми трейтами.
`npm test`: 22 файла / 100 тестов. React/Vitest warnings в консоли тестов
исходят из существующего setup.test и не ломают результат.
