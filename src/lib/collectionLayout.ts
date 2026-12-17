// Fit complete rows and use excess room for larger acrylic cases.
export function collectionLayout(width: number, height: number) {
  const gap = 22;
  const rowGap = 16;
  const padding = 12;
  const minimumWidth = 100;
  const caseRatio = 1.08;
  const detailsHeight = 39;
  const frameWidth = Number.isFinite(width) ? Math.max(0, width) : 0;
  const availableHeight = Number.isFinite(height) ? Math.max(0, height - 2 * padding) : 0;
  const fitsWidth = frameWidth >= minimumWidth;
  const minimumCardHeight = minimumWidth / caseRatio + detailsHeight;
  const rows = fitsWidth ? Math.min(4, Math.floor((availableHeight + rowGap) / (minimumCardHeight + rowGap))) : 0;
  if (!rows) {
    return { columns: 0, rows, caseWidth: 0, cardHeight: 0, capacity: 0, pitch: 0, gap, rowGap, padding };
  }

  const widthForRows = ((availableHeight - (rows - 1) * rowGap) / rows - detailsHeight) * caseRatio;
  const preferredWidth = Math.min(164, widthForRows);
  const columns = Math.max(1, Math.floor((frameWidth + gap) / (preferredWidth + gap)));
  const maximumWidth = (frameWidth - (columns - 1) * gap) / columns;
  // Round down to a quarter pixel so browser rounding cannot crop the last row.
  const caseWidth = Math.max(minimumWidth, Math.floor(Math.min(maximumWidth, preferredWidth) * 4) / 4);
  const cardHeight = caseWidth / caseRatio + detailsHeight;
  const pitch = columns > 1 ? (frameWidth - caseWidth) / (columns - 1) : caseWidth + gap;
  return { columns, rows, caseWidth, cardHeight, capacity: columns * rows, pitch, gap, rowGap, padding };
}

export function pageForAnchor(page: number, previousSize: number, nextSize: number, count: number, anchorIndex = page * previousSize) {
  if (nextSize <= 0) return 0;
  return Math.max(0, Math.min(Math.floor(anchorIndex / nextSize), Math.max(0, Math.ceil(count / nextSize) - 1)));
}

export function collectionRailBounds(count: number, rows: number, visible: number, column: number) {
  const columns = rows ? Math.ceil(count / rows) : 0;
  const last = Math.max(0, columns - visible);
  const start = Math.max(0, Math.min(last, column));
  const totalPages = visible ? Math.max(1, Math.ceil(columns / visible)) : 1;
  const page = start === last ? totalPages - 1 : Math.floor(start / visible);
  return { totalPages, start, last, page };
}
