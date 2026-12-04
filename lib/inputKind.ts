import type { AudioSetup } from '@/lib/firstSession';

/**
 * Whether an audio input hears the speakers (a microphone) rather than the guitar alone (an interface,
 * a USB pedalboard, a line in). To the browser both are getUserMedia devices: this goes by the device
 * label, and the welcome answer ("how will you play today?") when the label says nothing.
 * With a microphone, whatever the app plays through the speakers reaches the analysis: the score's
 * own part would be "heard" as the player's notes.
 */
const LINE_LABEL = /line|l[ií]nea|interface|instrument|guitar|codec|focusrite|scarlett|clarett|motu|audient|\bevo\b|\bssl\b|presonus|audiobox|steinberg|\bur\d|behringer|\bumc|uphoria|line ?6|helix|pod go|\bhx\b|boss|katana|\bgt-|zoom|fractal|axe-?fx|kemper|neural|quad cortex|irig|ik multimedia|universal audio|apollo|\bvolt\b|arturia|minifuse|m-audio|roland|rubix|tascam|yamaha|mackie|komplete|native instruments|valeton|mooer|nux|hotone|headrush|positive grid|spark/i;
const MIC_LABEL = /mic|micr[oó]fono|array|built-?in|internal|interno|integrad|webcam|camera|c[aá]mara|headset|auricular|airpods|bluetooth|hands-?free|manos libres|realtek/i;

export function inputHearsSpeakers(label: string | null | undefined, answer?: AudioSetup | null): boolean {
    const l = label ?? '';
    if (LINE_LABEL.test(l)) return false;
    if (MIC_LABEL.test(l)) return true;
    return answer === 'mic';
}
