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
обработка double 1/6 в activation (лог), Lucky Blow (-1), авто Retreat/Follow-up/Evade move.
Кампания на 2+ боя, honour, экран результата, история, упрощённые раны офицера.
`npm test`: 19 файлов / 78 тестов. React/Vitest warnings в консоли тестов
исходят из существующего setup.test и не ломают результат.
