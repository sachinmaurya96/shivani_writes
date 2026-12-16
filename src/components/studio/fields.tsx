/** Small pieces shared by the dashboard's editors. */

/** Today in your own time zone, as "YYYY-MM-DD". */
export const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

export function Field(props: { id: string; label: string; hint?: string; error?: string; count?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="field">
      <span className="field__top">
        <label htmlFor={props.id} id={`${props.id}-label`} className="field__label">
          {props.label}
        </label>
        {props.count}
      </span>
      {props.children}
      {props.hint && <span className="field__hint">{props.hint}</span>}
      {props.error && <span className="field__error">{props.error}</span>}
    </div>
  );
}

/** Characters used, against what reads best in search results and previews. */
export function Count({ length, best, min = 0 }: { length: number; best: number; min?: number }) {
  const state = length > best ? "long" : length && length < min ? "short" : "good";
  return (
    <span className="field__count" data-state={state} title={min ? `${min}–${best} reads best` : `Up to ${best} reads best`}>
      {length}/{best}
    </span>
  );
}
