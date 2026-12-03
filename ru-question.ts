import { STRESS, russianSsml } from './ru-ipa.ts';

/**
 * Russian yes/no questions. Azure's Russian voice reads "Столик свободен?" nearly as a statement: the
 * question is one sharp rise on the stressed syllable of the word asked about, and it makes none. More
 * question marks, `<emphasis>` and the other ru-RU voices did not help; a pitch contour on that word, its
 * peak on the stressed vowel, did (by ear, with ru-RU-DmitryNeural, 2026-12-03). Which word that is, and
 * its stress, has to come from outside (an LLM, see the README).
 */

/** How far the stressed vowel rises, %. 80 and 110 both sounded right */
const RISE = 80;

const VOWEL = /[аоуыэеёиюя]/i;

/** Whether the text may have such a question (one with a question word is not one: whoever marks the word decides) */
export const hasRussianQuestion = (text: string) =>
	/\?/.test(text) && /\p{Script=Cyrillic}/u.test(text);

/** Rough time of a letter in the word: vowels last longer, the stressed one longest */
const weight = (letter: string, stressed: boolean) => (stressed ? 2 : VOWEL.test(letter) ? 1.2 : 1);

/**
 * The word's pitch contour: a triangle, its peak on the vowel at `stress`. Only three points: with more,
 * Azure silently ignored some contours (идёшь, завтра, нравится) or refused them (уже)
 */
export function riseContour(word: string, stress: number): string {
	const times = [...word].map((ch, i) => weight(ch, i === stress));
	const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
	const peak = ((sum(times.slice(0, stress)) + times[stress] / 2) / sum(times)) * 100;
	const at = Math.min(90, Math.max(10, Math.round(peak)));
	return `(0%,+0%) (${at}%,+${RISE}%) (100%,+0%)`;
}

/**
 * `text` as the inside of Azure's `<voice>`, with the rise on each word that `marked` (the same text
 * marked up) has in brackets, its stressed vowel a capital: `Столик [свобОден]?`. Null when there
 * is no usable mark or anything else was changed
 */
export function questionSsml(text: string, marked: string): string | null {
	if (/[[\]]/.test(text)) return null;
	const plain = text.normalize('NFC');
	const parts = marked
		.trim()
		.normalize('NFC')
		.replaceAll(STRESS, '')
		.split(/\[([^[\]]*)\]/);
	if (parts.length < 2) return null;
	let at = 0;
	let ssml = '';
	/** The same letters from the original, which keeps its own capitals and stress marks */
	const take = (piece: string): string | null => {
		const from = at;
		for (const ch of piece) {
			while (plain[at] === STRESS) at++;
			if (plain[at]?.toLowerCase() !== ch.toLowerCase()) return null;
			at++;
		}
		while (plain[at] === STRESS) at++;
		return plain.slice(from, at);
	};
	for (const [i, part] of parts.entries()) {
		const original = take(part);
		if (original === null) return null;
		if (i % 2 === 0) {
			ssml += russianSsml(original);
			continue;
		}
		// A word that starts with a capital: the stressed vowel is the last capital
		const stress = [...part].findLastIndex((ch) => VOWEL.test(ch) && ch !== ch.toLowerCase());
		if (stress < 0 || !/^\p{L}+$/u.test(part)) return null;
		let word = original;
		// The mark at the end of the sentence belongs inside, or the voice ends the sentence late
		if (parts[i + 1].startsWith('?')) {
			word += '?';
			at++;
			parts[i + 1] = parts[i + 1].slice(1);
		}
		ssml += `<prosody contour="${riseContour(part, stress)}">${russianSsml(word)}</prosody>`;
	}
	return at === plain.length ? ssml : null;
}
