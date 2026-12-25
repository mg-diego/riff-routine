import { afterEach, describe, expect, it } from 'vitest';
import { IDLE_PAUSE_MS, shouldPauseIdle, timerStatus } from '@/lib/practiceIdle';
import { isSounding, onSounding, setSounding } from '@/lib/sounding';

const check = (over: Partial<Parameters<typeof shouldPauseIdle>[0]> = {}) =>
    shouldPauseIdle({ running: true, sounding: false, exempt: false, lastActivityAt: 0, now: IDLE_PAUSE_MS, ...over });

describe('timer pause with nobody playing', () => {
    it('pauses after a minute of silence, not before', () => {
        expect(check()).toBe(true);
        expect(check({ now: IDLE_PAUSE_MS - 1 })).toBe(false);
    });

    it('never pauses while something sounds, in an exempt exercise or already stopped', () => {
        expect(check({ sounding: true })).toBe(false);
        expect(check({ exempt: true })).toBe(false);
        expect(check({ running: false })).toBe(false);
    });

    it('says what the timer is doing', () => {
        expect(timerStatus({ running: false, startedHere: false, idlePaused: false })).toBe('waiting');
        expect(timerStatus({ running: true, startedHere: true, idlePaused: false })).toBe('running');
        expect(timerStatus({ running: false, startedHere: true, idlePaused: false })).toBe('paused');
        expect(timerStatus({ running: false, startedHere: true, idlePaused: true })).toBe('idle');
    });
});

describe('what is sounding', () => {
    const score = {}, metronome = {};
    afterEach(() => { setSounding(score, false); setSounding(metronome, false); });

    it('stays sounding until the last player stops, and tells it once', () => {
        const heard: boolean[] = [];
        const off = onSounding(on => heard.push(on));
        setSounding(score, true);
        setSounding(metronome, true);
        setSounding(score, false);
        expect(isSounding()).toBe(true);
        setSounding(metronome, false);
        off();
        setSounding(score, true);
        expect(heard).toEqual([true, false]);
    });
});
