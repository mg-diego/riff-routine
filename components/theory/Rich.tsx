import React from 'react';

/** Inline text with **bold** and *italic*. */
export function Rich({ text }: { text: string }) {
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean);
    return (
        <>
            {parts.map((p, i) =>
                p.startsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong>
                    : p.startsWith('*') ? <em key={i}>{p.slice(1, -1)}</em>
                        : <React.Fragment key={i}>{p}</React.Fragment>)}
        </>
    );
}
