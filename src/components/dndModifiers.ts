import type { Modifier } from '@dnd-kit/core';

/** Restringe o arraste ao eixo vertical (evita @dnd-kit/modifiers como dependência extra). */
export const restrictVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });
