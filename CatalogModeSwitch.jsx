import './CatalogModes.css'
export default function CatalogModeSwitch({ mode, onChange }) {
  return <><div className="catalog-mode-switch" role="group" aria-label="Parts catalog">
    <button aria-pressed={mode === 'simple'} onClick={() => onChange('simple')}>Simple</button>
    <button aria-pressed={mode === 'competition'} onClick={() => onChange('competition')}>Competition</button>
    <button aria-pressed={mode === 'hexbug'} onClick={() => onChange('hexbug')}>Hexbug</button>
    <button aria-pressed={mode === 'all'} onClick={() => onChange('all')}>All Vex Parts</button>
  </div>{mode === 'all' && <small className="catalog-source">VEX IQ library · November 2024</small>}</>
}
