import { useState } from 'react';
import type { TerrainCategory, TerrainPiece } from '../engine';
import { translate, type Lang, type MessageKey } from '../i18n';

const categories: TerrainCategory[] = [
  'rough',
  'obstacle',
  'obscuring',
  'cover',
  'impassable',
];

type Props = {
  lang: Lang;
  pieces: TerrainPiece[];
  onAdd: (piece: TerrainPiece) => void;
  onRemove: (id: string) => void;
};

export default function TerrainEditor({ lang, pieces, onAdd, onRemove }: Props) {
  const t = (key: MessageKey) => translate(lang, key);
  const [shape, setShape] = useState<'rect' | 'circle'>('rect');
  const [selected, setSelected] = useState<TerrainCategory[]>([]);

  const toggleCategory = (category: TerrainCategory) => {
    setSelected((current) =>
      current.includes(category)
        ? current.filter((value) => value !== category)
        : [...current, category],
    );
  };

  const add = () => {
    const id = `terrain-${Date.now()}`;
    const piece: TerrainPiece = shape === 'rect'
      ? {
          id,
          shape: { kind: 'rect', x: 12, y: 12, width: 10, height: 8 },
          categories: selected,
        }
      : {
          id,
          shape: { kind: 'circle', x: 24, y: 18, radius: 5 },
          categories: selected,
        };
    onAdd(piece);
    setSelected([]);
  };

  return (
    <section className="card">
      <h2>{t('terrain.title')}</h2>

      <div className="row">
        <select value={shape} onChange={(event) => setShape(event.target.value as 'rect' | 'circle')}>
          <option value="rect">{t('terrain.rect')}</option>
          <option value="circle">{t('terrain.circle')}</option>
        </select>
        <button type="button" onClick={add}>
          {t('terrain.add')}
        </button>
      </div>

      <h3>{t('terrain.categories')}</h3>
      <div className="traits">
        {categories.map((category) => (
          <label key={category}>
            <input
              type="checkbox"
              checked={selected.includes(category)}
              onChange={() => toggleCategory(category)}
            />
            <span>{t(`terrain.category.${category}` as MessageKey)}</span>
          </label>
        ))}
      </div>

      {pieces.length === 0 ? (
        <p className="muted">{t('terrain.none')}</p>
      ) : (
        <ul className="unit-list">
          {pieces.map((piece) => (
            <li key={piece.id}>
              <span>
                {t(piece.shape.kind === 'rect' ? 'terrain.rect' : 'terrain.circle')} —{' '}
                {piece.categories.map((category) => t(`terrain.category.${category}` as MessageKey)).join(', ') || '—'}
              </span>
              <button type="button" onClick={() => onRemove(piece.id)}>
                {t('terrain.remove')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
