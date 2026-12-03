import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hasRussianQuestion, questionSsml, riseContour } from './ru-question.ts';

describe('questionSsml', () => {
	it('puts the rise on the marked word, the question mark inside', () => {
		assert.equal(
			questionSsml('Добрый вечер! Столик свободен?', 'Добрый вечер! Столик [свобОден]?'),
			`Добрый вечер! Столик <prosody contour="${riseContour('свободен', 4)}">свободен?</prosody>`
		);
	});

	it('marks a word in the middle and several questions', () => {
		const ssml = questionSsml('Вы будете кофе? Ты дома?', 'Вы [бУдете] кофе? Ты [дОма]?') ?? '';
		assert.match(ssml, />будете<\/prosody> кофе\? Ты <prosody/);
		assert.match(ssml, />дома\?<\/prosody>$/);
	});

	it('keeps the capitals and stress marks of the text', () => {
		assert.match(
			questionSsml('Понял? Он стои́т?', '[пОнял]? Он [стоИт]?') ?? '',
			/>Понял\?<\/prosody> Он <prosody [^>]*><phoneme [^>]*>стоит<\/phoneme>\?<\/prosody>$/
		);
	});

	for (const [why, text, marked] of [
		['no mark', 'Где аптека?', 'Где аптека?'],
		['a changed word', 'Ты дома?', 'Вы [дОма]?'],
		['something cut off', 'Ты дома? Да.', 'Ты [дОма]?'],
		['no stressed vowel', 'Ты дома?', 'Ты [дома]?'],
		['more than a word', 'Ты дома?', '[Ты дОма]?']
	]) {
		it(`gives null for ${why}`, () => assert.equal(questionSsml(text, marked), null));
	}
});

describe('riseContour', () => {
	it('peaks inside the word, its points in order', () => {
		for (const [word, stress] of [['уже', 2], ['я', 0], ['свободен', 4]] as const) {
			const times = [...riseContour(word, stress).matchAll(/\((\d+)%/g)].map((m) => Number(m[1]));
			assert.equal(times.length, 3);
			assert.ok(times[0] < times[1] && times[1] < times[2]);
		}
	});
});

describe('hasRussianQuestion', () => {
	it('needs a question mark and Cyrillic', () => {
		assert.equal(hasRussianQuestion('Ты дома?'), true);
		assert.equal(hasRussianQuestion('Ты дома.'), false);
		assert.equal(hasRussianQuestion('Kas laud on vaba?'), false);
	});
});
