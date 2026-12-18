const paths={
  compare:'M3 7h18m-5-5 5 5-5 5M21 17H3m5 5-5-5 5-5',
  next:'m9 6 6 6-6 6',prev:'m15 6-6 6 6 6',down:'m6 9 6 6 6-6',plus:'M12 5v14M5 12h14',x:'M6 6l12 12M18 6 6 18',
  sort:'M12 4v16m-6-6 6 6 6-6', menu:'M3 6h18M3 12h18M3 18h18',
  search:'M19 10.5a8 8 0 1 1-16 0 8 8 0 1 1 16 0M17 17l4.5 4.5',
  share:'M14 4h6v6m0-6L10 14M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
  download:'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  sliders:'M4 7h5m4 0h7M4 17h8m4 0h4M13 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M16 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  trophy:'M6 3h12v6a6 6 0 0 1-12 0V3ZM6 5H2v2q0 5 5 5m11-7h4v2q0 5-5 5M12 15v3m-5 3h10m-8 0 1-3h4l1 3',
  bars:'M4 20v-8m8 8V4m8 16V8', grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  sparkle:'M10 4Q11 13 19 14Q11 15 10 23Q9 15 1 14Q9 13 10 4M19 1q0 4 4 4-4 0-4 5 0-5-5-5 5 0 5-4',
  calendar:'M8 2v4m8-4v4M3 10h18M5 4h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2V6q0-2 2-2Z',
  list:'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
  github:'M12 .7a11.6 11.6 0 0 0-3.67 22.6c.58.11.79-.25.79-.56v-2.16c-3.23.7-3.91-1.37-3.91-1.37-.53-1.34-1.29-1.69-1.29-1.69-1.05-.72.08-.71.08-.71 1.17.08 1.78 1.2 1.78 1.2 1.03 1.77 2.71 1.26 3.37.97.1-.75.4-1.26.74-1.55-2.58-.29-5.29-1.29-5.29-5.73 0-1.27.45-2.3 1.2-3.11-.12-.29-.52-1.47.12-3.06 0 0 .98-.31 3.2 1.19A11.2 11.2 0 0 1 12 6.33c.99 0 1.98.13 2.91.39 2.22-1.5 3.2-1.19 3.2-1.19.64 1.59.24 2.77.12 3.06.75.81 1.2 1.84 1.2 3.11 0 4.46-2.72 5.43-5.3 5.72.42.36.79 1.07.79 2.16v3.17c0 .31.21.68.8.56A11.6 11.6 0 0 0 12 .7'
}
export function icon(id,size=18){
  const fill=['github','sparkle'].includes(id)
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="${fill?'currentColor':'none'}" stroke="${fill?'none':'currentColor'}" stroke-width="${id==='bars'?3:1.85}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`
}
export function medal(n){
  if (n>3) return '<span class="other">'+n+'</span>'
  const sprig='<path d="M15 31Q3 25 6 11Q1 21 10 29L15 32ZM6 14Q5 9 10 6Q10 12 6 14M5 19Q1 18 2 12Q6 15 5 19M6 20Q5 15 10 13Q10 18 6 20M6 24Q2 24 1 19Q6 20 6 24M8 25Q6 21 10 18Q12 22 8 25M10 29Q5 30 3 25Q8 25 10 29M12 29Q8 27 11 23Q14 26 12 29M17 32Q13 36 8 31Q14 30 17 32"/>'
  return `<span class="medal m${n}"><svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">${sprig}<g transform="translate(40) scale(-1 1)">${sprig}</g></svg><b>${n}</b></span>`
}
