// REVIEW(HOO-1701): explorer2's faces for the explorer2 page layout and explorer2's card; only their components import
// this, and the transaction header loads those lazily, so no other layout (and no unit test, where next/font does not
// run) reaches it.
import { Funnel_Display, Geist, Geist_Mono } from 'next/font/google';

// explorer2's three faces: Funnel Display to say it, Geist to read it, Geist Mono for what must be exact. None is
// preloaded, so pages in the other layouts never fetch them.
const display = Funnel_Display({ display: 'swap', preload: false, subsets: ['latin'], variable: '--x2-display' });
const text = Geist({ display: 'swap', preload: false, subsets: ['latin'], variable: '--x2-text' });
const mono = Geist_Mono({ display: 'swap', preload: false, subsets: ['latin'], variable: '--x2-mono' });

/** The three faces as the CSS variables explorer2-look reads: --x2-display, --x2-text and --x2-mono. */
export const X2_FONTS = `${display.variable} ${text.variable} ${mono.variable}`;
