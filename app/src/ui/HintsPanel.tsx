import { useState } from 'react';
import doubleTableJson from '../data/doubleTable.json';
import type { DoubleTableRow } from '../engine';
import { translate, type Lang } from '../i18n';
import { getContextualHints, getRuleSections, type HintContext } from '../i18n/hints';
import { localizeDoubleText } from '../i18n/text';

const doubleTable = doubleTableJson as DoubleTableRow[];

type Props = {
  lang: Lang;
  ctx: HintContext;
};

export default function HintsPanel({ lang, ctx }: Props) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const hints = getContextualHints(ctx, lang);
  const sections = getRuleSections(lang);

  return (
    <section className="card hints">
      <div className="hints-head">
        <h2>{translate(lang, 'hints.title')}</h2>
        <button type="button" onClick={() => setRulesOpen((open) => !open)}>
          {translate(lang, rulesOpen ? 'hints.hideRules' : 'hints.showRules')}
        </button>
      </div>

      <h3>{translate(lang, 'hints.contextTitle')}</h3>
      <ul className="hint-list">
        {hints.map((hint) => (
          <li key={hint.id} className={`hint-item hint-${hint.tone}`}>
            {hint.text}
          </li>
        ))}
      </ul>

      {rulesOpen && (
        <div className="rules-cheat">
          <h3>{translate(lang, 'hints.rulesTitle')}</h3>
          {sections.map((section, index) => (
            <div key={index} className="rules-section">
              <strong>{section.title}</strong>
              <p className="muted small">{section.body}</p>
              {index === 2 && (
                <table className="rules-table">
                  <thead>
                    <tr>
                      <th>d6</th>
                      <th>{translate(lang, 'rules.doubleOne')}</th>
                      <th>{translate(lang, 'rules.doubleSix')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {doubleTable.map((row) => (
                      <tr key={row.roll}>
                        <td>{row.roll}</td>
                        <td>
                          {localizeDoubleText(row.doubleOne.text, lang)}
                          {row.doubleOne.oncePerGame && (
                            <small> ({translate(lang, 'rules.oncePerGame')})</small>
                          )}
                        </td>
                        <td>
                          {localizeDoubleText(row.doubleSix.text, lang)}
                          {row.doubleSix.oncePerGame && (
                            <small> ({translate(lang, 'rules.oncePerGame')})</small>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
