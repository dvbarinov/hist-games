# The Pikeman’s Lament — цифровой стол

Hot-seat приложение по правилам *The Pikeman’s Lament*. Источник истины — `../ARCHITECTURE.md`.

## Разработка

```bash
npm install
npm test
npm run dev
npm run build
```

M3 (базовый боевой цикл + реакции) завершена: M0–M2 + движок dice/combat/
morale/activation/shoot/attack/reactions, панель боя (активации, стрельба,
атака, rally, Wild Charge/Counter-charge/Evade, end turn), авто-мораль при
потерях, Shift+click для цели, 67 тестов. React/Vitest warnings в консоли
тестов исходят из существующего setup.test и не ломают результат.
