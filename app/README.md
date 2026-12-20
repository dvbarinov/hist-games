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
`impassable`-террейн блокирует перемещение, LOS учитывает polygon-террейн.
Кампания на 2+ боя, honour, экран результата, история, упрощённые раны офицера.
`npm test`: 21 файл / 92 теста. React/Vitest warnings в консоли тестов
исходят из существующего setup.test и не ломают результат.
