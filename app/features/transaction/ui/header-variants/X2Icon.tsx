// REVIEW(HOO-1701): explorer2's own icons for the explorer2 page layout, drawn by its icon set (project/icons) at the
// sizes the layout uses; remove with that layout if it loses.

export type X2IconName = 'landed' | 'failed' | 'failed-22' | 'expand' | 'flip' | 'copy' | 'copied' | 'close';

/** One of explorer2's icons: a single path on a 24 grid, in the current colour. */
export function X2Icon({ name, size, label }: { name: X2IconName; size: number; label?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            width={size}
            height={size}
            fill="currentColor"
            className="shrink-0"
            role={label ? 'img' : undefined}
            aria-label={label}
            aria-hidden={label ? undefined : true}
        >
            <path d={PATHS.get(name)} />
        </svg>
    );
}

// explorer2 draws each icon for the size it is shown at; these are its paths at those sizes, filled where it fills them.
const PATHS = new Map<X2IconName, string>(
    Object.entries({
        close: 'M12.96 9.22L16.77 4.5L19.35 4.5L14.25 10.81ZM4.65 19.5L9.75 13.19L11.04 14.78L7.23 19.5ZM7.23 4.5L11.04 9.22L9.75 10.81L4.65 4.5ZM14.25 13.19L19.35 19.5L16.77 19.5L12.96 14.78Z',
        copied: 'M11.22 15.5L12.6 17.21L18.59 9.8L21.16 9.8L12.6 20.39L8.65 15.5ZM3 14.39L3 3L16.01 3L14.39 5L5 5L5 16.01Z',
        copy: 'M8 8L21 8L21 21L8 21ZM10 19L19 19L19 10L10 10ZM3 14.39L3 3L16.01 3L14.39 5L5 5L5 16.01Z',
        expand: 'M8.27 7.81L12 12.43L15.73 7.81L19.59 7.81L12 17.2L4.41 7.81Z',
        failed: 'M7.4 3L16.6 3L21 8.45L21 15.56L16.6 21L7.4 21L3 15.56L3 8.45ZM7.5 13.5L16.5 13.5L16.5 10.5L7.5 10.5Z',
        'failed-22':
            'M7.1 2.5L16.9 2.5L21.5 8.19L21.5 15.81L16.9 21.5L7.1 21.5L2.5 15.81L2.5 8.19ZM4.5 8.9L4.5 15.1L8.06 19.5L15.94 19.5L19.5 15.1L19.5 8.9L15.94 4.5L8.06 4.5ZM7.5 11L16.5 11L16.5 13L7.5 13Z',
        flip: 'M3.5 10.5L12.5 10.5L12.5 21.5L3.5 21.5ZM6.5 18.5L9.5 18.5L9.5 13.5L6.5 13.5ZM4.87 7L5 6.75L5.36 6.2L5.75 5.68L6.2 5.2L6.68 4.75L7.2 4.36L7.75 4L8.33 3.7L8.93 3.45L9.56 3.25L10.2 3.11L10.85 3.03L11.5 3L12.15 3.03L12.8 3.11L13.44 3.25L14.07 3.45L14.67 3.7L15.25 4L15.8 4.36L16.32 4.75L16.8 5.2L17.25 5.68L17.64 6.2L18 6.75L18.3 7.33L18.55 7.93L18.75 8.56L18.89 9.2L18.97 9.85L19 10.43L16 10.57L15.98 10.11L15.93 9.72L15.85 9.34L15.73 8.96L15.58 8.6L15.4 8.25L15.19 7.92L14.95 7.61L14.68 7.32L14.39 7.05L14.08 6.81L13.75 6.6L13.4 6.42L13.04 6.27L12.66 6.15L12.28 6.07L11.89 6.02L11.5 6L11.11 6.02L10.72 6.07L10.34 6.15L9.96 6.27L9.6 6.42L9.25 6.6L8.92 6.81L8.61 7.05L8.32 7.32L8.05 7.61L7.81 7.92L7.6 8.25L7.25 8.93ZM17 14.61L17.5 15.23L18 14.61L21.85 14.61L17.5 20L13.15 14.61ZM19 11.71L19 17.61L16 17.61L16 9.29Z',
        landed: 'M22 12L21.96 12.87L21.85 13.74L21.66 14.59L21.4 15.42L21.06 16.23L20.66 17L20.19 17.74L19.66 18.43L19.07 19.07L18.43 19.66L17.74 20.19L17 20.66L16.23 21.06L15.42 21.4L14.59 21.66L13.74 21.85L12.87 21.96L12 22L11.13 21.96L10.26 21.85L9.41 21.66L8.58 21.4L7.77 21.06L7 20.66L6.26 20.19L5.57 19.66L4.93 19.07L4.34 18.43L3.81 17.74L3.34 17L2.94 16.23L2.6 15.42L2.34 14.59L2.15 13.74L2.04 12.87L2 12L2.04 11.13L2.15 10.26L2.34 9.41L2.6 8.58L2.94 7.77L3.34 7L3.81 6.26L4.34 5.57L4.93 4.93L5.57 4.34L6.26 3.81L7 3.34L7.77 2.94L8.58 2.6L9.41 2.34L10.26 2.15L11.13 2.04L12 2L12.87 2.04L13.74 2.15L14.59 2.34L15.42 2.6L16.23 2.94L17 3.34L17.74 3.81L18.43 4.34L19.07 4.93L19.66 5.57L20.19 6.26L20.66 7L21.06 7.77L21.4 8.58L21.66 9.41L21.85 10.26L21.96 11.13ZM5.99 12.2L10.5 17.79L18.57 7.8L14.71 7.8L10.5 13.01L9.84 12.2Z',
    }) as [X2IconName, string][],
);
