const paths = {
 link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
 back: 'M15 5l-7 7 7 7M8 12h13',
 download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
 print: 'M7 8V3h10v5M7 17H3V9h18v8h-4M7 14h10v7H7zM17 11h1',
 undo: 'M8 5 3 10l5 5M3 10h11a7 7 0 0 1 0 14',
 redo: 'm16 5 5 5-5 5M21 10H10a7 7 0 0 0 0 14',
 paragraph: 'M4 5h16M12 5v15M8 20h8',
 heading: 'M5 4v16M19 4v16M5 12h14',
 checklist: 'm3 6 2 2 4-4M12 6h9m-18 8 2 2 4-4M12 14h9M12 20h9',
 code: 'm8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',
 table: 'M3 4h18v16H3zM3 10h18M9 4v16M15 4v16',
 image: 'M3 4h18v16H3zM3 16l5-6 6 7 3-3 4 4M16 8h.01',
 model: 'm12 2 10 5v10l-10 5-10-5V7zM2 7l10 5 10-5M12 12v10',
 up: 'm5 13 7-7 7 7M12 6v15', down: 'm5 11 7 7 7-7M12 18V3',
 remove: 'M4 6h16M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 6l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13M10 10v7M14 10v7',
 bold: 'M6 3h7a4.5 4.5 0 0 1 0 9H6zM6 12h8a4.5 4.5 0 0 1 0 9H6z',
 italic: 'M10 3h10M4 21h10M15 3 9 21',
 addRow: 'M3 3h18v10H3zM3 8h18M12 16v6M9 19h6',
 addColumn: 'M3 3h10v18H3zM8 3v18M16 12h6M19 9v6',
 removeRow: 'M3 3h18v10H3zM3 8h18M9 19h6',
 removeColumn: 'M3 3h10v18H3zM8 3v18M16 12h6',
}
export default function DocsIcon({ name }) {
 return <svg className="docs-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.paragraph}/></svg>
}
