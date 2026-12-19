import { useState } from 'react';
import specialOrdersJson from '../data/specialOrders.json';
import type { Player, SpecialOrder } from '../engine';
import { translate, type Lang, type MessageKey } from '../i18n';

type CatalogOrder = {
  id: string;
  value: number;
  ru: string;
  en: string;
};

const catalog = specialOrdersJson as CatalogOrder[];

type Props = {
  lang: Lang;
  player: Player;
  orders: SpecialOrder[];
  onAdd: (order: SpecialOrder) => void;
  onRemove: (index: number) => void;
};

export default function SpecialOrdersPanel({ lang, player, orders, onAdd, onRemove }: Props) {
  const t = (key: MessageKey) => translate(lang, key);
  const [custom, setCustom] = useState('');
  const [value, setValue] = useState(1);
  const [catalogId, setCatalogId] = useState(catalog[0].id);

  const addCustom = () => {
    if (!custom.trim()) return;
    onAdd({ text: custom.trim(), value, done: null });
    setCustom('');
  };

  return (
    <section className="card">
      <h2>
        {t('orders.title')} — {t(player === 0 ? 'setup.player0' : 'setup.player1')}
      </h2>
      <p className="muted">{t('orders.limit')}</p>

      <div className="row">
        <select value={catalogId} onChange={(event) => setCatalogId(event.target.value)}>
          {catalog.map((row) => (
            <option key={row.id} value={row.id}>
              [{row.value}] {lang === 'ru' ? row.ru : row.en}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            const row = catalog.find((candidate) => candidate.id === catalogId);
            if (row) onAdd({ text: lang === 'ru' ? row.ru : row.en, value: row.value, done: null });
          }}
        >
          {t('orders.add')}
        </button>
      </div>

      <div className="row">
        <select value={value} onChange={(event) => setValue(Number(event.target.value))}>
          {[1, 2, 3].map((points) => (
            <option key={points} value={points}>
              {t('orders.value')} {points}
            </option>
          ))}
        </select>
        <input
          value={custom}
          placeholder={t('orders.custom')}
          onChange={(event) => setCustom(event.target.value)}
        />
        <button type="button" onClick={addCustom}>
          {t('orders.add')}
        </button>
      </div>

      {orders.length === 0 ? (
        <p className="muted">{t('orders.none')}</p>
      ) : (
        <ul className="unit-list">
          {orders.map((order, index) => (
            <li key={`${order.text}-${index}`}>
              <span>
                <small>{order.value}</small> — {order.text}
              </span>
              <button type="button" onClick={() => onRemove(index)}>
                {t('orders.remove')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
