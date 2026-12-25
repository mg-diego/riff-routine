import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

type Tree = { [key: string]: unknown };
const flatten = (tree: Tree, prefix = ''): [string, string][] => Object.entries(tree).flatMap(([key, value]) =>
    value && typeof value === 'object' ? flatten(value as Tree, `${prefix}${key}.`) : [[prefix + key, String(value)] as [string, string]]);

const spanish = new Map(flatten(es));
const english = new Map(flatten(en));
/** Names between braces ("{count, plural, …}" → count), not the text of a plural branch ("one {day}"). */
const values = (text: string) =>
    [...new Set([...text.matchAll(/(?<!(?:=\d+|\b(?:zero|one|two|few|many|other))\s*)\{\s*(\w+)\s*(?=[,}])/g)].map(m => m[1]))].sort();
/** Empty on purpose: no difficulty set, and a note only the English version needs. */
const EMPTY = ['MusicConstants.difficulty.0', 'Theory.spanishOnly'];

describe('messages', () => {
    it('has every text in both languages', () => {
        expect([...spanish.keys()].filter(k => !english.has(k)), 'missing in en.json').toEqual([]);
        expect([...english.keys()].filter(k => !spanish.has(k)), 'missing in es.json').toEqual([]);
    });

    it('leaves no text empty', () => {
        expect([...spanish, ...english].filter(([key, text]) => !text.trim() && !EMPTY.includes(key)).map(([key]) => key)).toEqual([]);
    });

    it('uses the same values in both languages', () => {
        const different = [...spanish].filter(([key, text]) => english.has(key) && values(text).join() !== values(english.get(key)!).join());
        expect(different.map(([key]) => key)).toEqual([]);
    });
});
