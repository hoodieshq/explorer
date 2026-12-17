import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { cnPrefixed } from '@/app/components/shared/utils';

const pageHeaderClassName = 'mb-3 flex flex-col gap-1.5 py-6';

const pageTitleVariants = cva('m-0 font-normal text-white', {
    defaultVariants: { leading: 'none', size: 'default' },
    variants: {
        // A one-line title sits tight; a sentence that can wrap needs room between its lines.
        leading: {
            none: 'leading-none',
            snug: 'leading-snug',
        },
        size: {
            default: 'text-2xl md:text-3xl',
            // 40px between `md` and `lg`: the tablet step reads small under the room the transaction title gets there.
            lg: 'text-3xl md:text-[2.5rem] lg:text-5xl',
            sm: 'text-xl md:text-2xl',
        },
    },
});

export interface PageHeaderProps
    extends Omit<React.HTMLAttributes<HTMLElement>, 'title'>, VariantProps<typeof pageTitleVariants> {
    /** Small uppercased label above the title (e.g. "Details"). Omitted when not provided. */
    eyebrow?: React.ReactNode;
    /** Omitted while the page cannot name its subject yet: the header then holds only its children. */
    title?: React.ReactNode;
}

const PageHeader = React.forwardRef<HTMLElement, PageHeaderProps>(
    ({ children, className, eyebrow, leading, size, title, ...props }, ref) => (
        <header ref={ref} className={cnPrefixed(pageHeaderClassName, className)} {...props}>
            {eyebrow != undefined && eyebrow !== false && (
                <span className="text-xs font-normal uppercase text-outer-space-300">{eyebrow}</span>
            )}
            {title != undefined && title !== false && <h1 className={pageTitleVariants({ leading, size })}>{title}</h1>}
            {children}
        </header>
    ),
);
PageHeader.displayName = 'PageHeader';

export { PageHeader, pageTitleVariants };
