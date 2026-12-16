import { useState } from 'react';

// Every pointer entry remounts the logo (a new `key`), which restarts its CSS animation from the first frame.
export function useHoverReplay() {
    const [plays, setPlays] = useState(0);
    return {
        animated: plays > 0,
        key: plays,
        onMouseEnter: () => setPlays(count => count + 1),
    };
}
