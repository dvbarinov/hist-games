# The Pikeman’s Lament — цифровой стол

Hot-seat приложение по правилам *The Pikeman’s Lament*. Источник истины — `../ARCHITECTURE.md`.

## Разработка

```bash
npm install
npm test
npm run dev
npm run build
```

M3 (базовый боевой цикл) завершена: M0–M2 + движок dice/combat/morale/
activation/shoot/attack, панель боя (тесты активации, стрельба, атака,
rally, end turn), авто-мораль при потерях, Shift+click для выбора цели,
64 теста. React/Vitest warnings в консоли тестов исходят из существующего
setup.test и не ломают результат.
