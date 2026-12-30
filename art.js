// Icons and vehicle pictures, all drawn here.
const IC = {
  fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 7h4v4H7zM14 12h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3"/>',
  service: '<path d="M14.5 6.5a4 4 0 0 1 5-3l-2.6 2.6 1 2 2 1L22.5 6.5a4.5 4.5 0 0 1-6 5.3L8 20.3a2.3 2.3 0 0 1-3.3-3.3l8.5-8.5a4.5 4.5 0 0 1 1.3-2z" transform="translate(-1.5 .5)"/>',
  expense: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
  income: '<path d="M3 7h18v11H3zM12 15v-5M9.5 12.5h5M6 4h12"/>',
  trip: '<path d="M6 21s-3-3.3-3-5.5a3 3 0 0 1 6 0C9 17.7 6 21 6 21zM18 10s-3-3.3-3-5.5a3 3 0 0 1 6 0C21 6.7 18 10 18 10zM10 21h6a3 3 0 0 0 0-6h-3a2.5 2.5 0 0 1 0-5h1"/>',
  reading: '<path d="M4 18a9 9 0 1 1 16 0M12 14l4-5M12 14h.01M5 13h1.5M12 6v1.5M17.5 13H19"/>',
  check: '<path d="M4 6l1.5 1.5L8 5M4 12.5L5.5 14 8 11.5M4 19l1.5 1.5L8 18M12 6h8M12 13h8M12 19.5h8"/>',
  people: '<path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21.5h4"/>',
  list: '<path d="M4 6h.01M4 12h.01M4 18h.01M9 6h11M9 12h11M9 18h11"/>', chart: '<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>', go: '<path d="M9 6l6 6-6 6"/>', search: '<path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L21 21"/>', share: '<path d="M12 15V4M8 7.5L12 3.5l4 4M5 12v8h14v-8"/>',
  save: '<path d="M12 4v11M8 11.5l4 4 4-4M5 20h14"/>', open: '<path d="M12 16V5M8 8.5l4-4 4 4M5 20h14"/>', cal: '<path d="M4 6h16v14H4zM4 10.5h16M8 3.5V7M16 3.5V7"/>', edit: '<path d="M4 20l1-4L16 5l3 3L8 19zM13.5 7.5l3 3"/>', bin: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', warn: '<path d="M12 4l9 16H3zM12 10v4M12 17h.01"/>', ok: '<path d="M5 12.5l4.5 4.5L19 7"/>'
};
const icon = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;

const wheel = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1d1f22"/><circle cx="${x}" cy="${y}" r="${r * .58}" fill="#c9ced4"/><circle cx="${x}" cy="${y}" r="${r * .4}" fill="#8b929a"/><circle cx="${x}" cy="${y}" r="${r * .14}" fill="#1d1f22"/>`;
const PIC = {
  car: c => `<path d="M12 74q-5-3-4-12 1-10 12-14l26-6Q62 22 78 20q26-4 48 1 14 4 28 22 22 3 28 9 6 7 5 18-1 5-6 5z" fill="${c}"/>
    <path d="M8 62q0 9 4 12.5l169 .5q5 0 6-5l0-5q-90 6-179-3z" fill="#000" opacity=".18"/>
    <path d="M55 42Q67 27 80 25.5l19-1.5v19.5zM105 24q14 0 21 2.5 9 4 18 16.5l-39 .5z" fill="#20303f"/><path d="M62 38Q70 29 80 27.5l6-.5-12 15-14 .5zM112 25l9 1-8 17h-6z" fill="#fff" opacity=".22"/>
    <path d="M102 44v27M58 48q-3 12 2 24M148 46q5 10 1 22" stroke="#000" stroke-opacity=".22" fill="none" stroke-width="1.5"/><path d="M88 51h9M134 51h9" stroke="#000" stroke-opacity=".4" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M22 47q8-3 14-2-1 6-12 8-7 1-9 0z" fill="#d8322f"/><path d="M168 48q10 2 15 8-9 2-14-1-3-3-1-7z" fill="#fff6d0"/><path d="M49 41q60-6 105 2" stroke="#fff" stroke-opacity=".4" stroke-width="1.5" fill="none"/>${wheel(47, 74, 15)}${wheel(151, 74, 15)}`,
  bike: c => `<path d="M46 72L78 66l22 4 14-28" stroke="#33383e" stroke-width="5" fill="none" stroke-linejoin="round"/><path d="M152 71L131 27" stroke="#9aa1a8" stroke-width="5" stroke-linecap="round"/>
    ${wheel(46, 71, 19)}${wheel(153, 71, 19)}<circle cx="46" cy="71" r="6" fill="#b7bcc2"/>
    <path d="M78 52h36l6 14-12 12H82l-8-10z" fill="#4a5057"/><path d="M84 57h22M83 62h26M84 67h24" stroke="#8b929a" stroke-width="2"/><path d="M88 78q-20 4-50 0" stroke="#aab0b6" stroke-width="6" stroke-linecap="round" fill="none"/>
    <path d="M84 40q8-13 26-15 14-1 21 6l3 9q-10 10-24 12H88z" fill="${c}"/><path d="M84 40q24 6 50 0-10 10-24 12H88z" fill="#000" opacity=".2"/><path d="M98 32q10-5 20-3" stroke="#fff" stroke-opacity=".5" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <path d="M36 34q12 4 26 3l24 3 1 7q-20 3-34-2-12-3-18-8z" fill="#24272b"/><path d="M32 33l9 1-2 7-7-1z" fill="#d8322f"/>
    <path d="M131 28l-9-9-9-1" stroke="#24272b" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M131 28q9-2 13 4 1 7-8 9z" fill="${c}"/><path d="M140 29q5 2 5 7l-5 3z" fill="#fff6d0"/><path d="M137 50q16-5 30 9" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  scooter: c => `${wheel(52, 75, 15)}${wheel(151, 75, 15)}<path d="M150 73l-12-46" stroke="#8b929a" stroke-width="5" stroke-linecap="round"/>
    <path d="M28 52q2-15 20-16l38-1q6 17 14 29l26 1q3-22 1-38l9-3q10 14 11 34 0 9-8 10-8 9-15 9H76q-2-15-24-16-14 0-22 5z" fill="${c}"/><path d="M28 60q8-5 24-5 24 1 24 22h48q7 0 15-9l-14-1q-24 3-34-1-20-14-63-10z" fill="#000" opacity=".18"/>
    <path d="M34 34q2-8 18-9 24-2 38 3 3 4-1 8-26 3-55-2z" fill="#24272b"/><path d="M27 45l8-2v8l-8 2z" fill="#d8322f"/>
    <path d="M137 28l-10-10-8 0" stroke="#24272b" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M127 20q12-3 17 6 1 6-6 7z" fill="${c}"/><path d="M139 22q6 3 5 8l-5 1z" fill="#fff6d0"/><path d="M134 64q17-10 33 7-2 3-6 1-12-7-26 1z" fill="${c}"/><path d="M40 43q20-4 42-2M131 34q5 12 4 24" stroke="#fff" stroke-opacity=".45" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M127 21l-3-11" stroke="#24272b" stroke-width="2"/><ellipse cx="123" cy="8" rx="5" ry="3.5" fill="#24272b"/>`,
  truck: c => `<path d="M8 20h112v54H8z" fill="#e9ecef"/><path d="M8 60h112v14H8z" fill="#000" opacity=".12"/><path d="M8 20h112v5H8z" fill="${c}"/><path d="M124 28h26q8 0 13 10l7 14q13 2 14 10v12h-60z" fill="${c}"/><path d="M124 63h60v11h-60z" fill="#000" opacity=".2"/><path d="M130 34h19q5 0 8 7l5 11h-32z" fill="#20303f"/><path d="M134 34h8l-7 18h-5V38z" fill="#fff" opacity=".22"/><path d="M178 56l6 3v6h-6z" fill="#fff6d0"/><path d="M30 34v20M52 34v20M74 34v20M96 34v20" stroke="#000" stroke-opacity=".12" stroke-width="2"/>${wheel(38, 75, 14)}${wheel(152, 75, 14)}`
};
const pic = (v, c = '') => `<svg class="pic ${c}" viewBox="0 0 196 92" aria-hidden="true">${(PIC[v.type] || PIC.car)(v.color)}</svg>`;
const plate = v => `<span class="plate ${/electric/i.test(v.fuel) ? 'ev' : ''}"><i>IND</i><b>${esc(v.plate || v.name)}</b></span>`;
const odo = n => `<span class="odo" aria-label="${n} kilometres">${String(Math.round(n)).padStart(6, '0').split('').map(d => `<i>${d}</i>`).join('')}<small>km</small></span>`;
