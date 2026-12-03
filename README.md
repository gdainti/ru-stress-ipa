# ru-stress-ipa

Azure's Russian voices guess the stress of words spelled alike (но́ги / ноги́, му́ка / мука́,
за́мок / замо́к, пла́чу / плачу́), and often guess wrong even when the sentence makes the meaning
clear. A stress mark in the text (U+0301) is ignored. The word spelled in IPA inside SSML is
followed, as long as every syllable is dotted:

```xml
<phoneme alphabet="ipa" ph="na.ˈɡʲi">ноги</phoneme>
```

`ru-ipa.ts` makes that IPA from a word with its stressed vowel marked: you mark the stress, it
spells the word for the voice.

```ts
import { russianSsml, stressIpa } from './ru-ipa.ts';

stressIpa('ноги́'); // 'na.ˈɡʲi'
stressIpa('пла́чу'); // 'ˈpla.t͡ɕʊ'
russianSsml('Он стои́т у окна́.');
// 'Он <phoneme alphabet="ipa" ph="sta.ˈit">стоит</phoneme> у <phoneme alphabet="ipa" ph="ak.ˈna">окна</phoneme>.'
```

Only marked words are touched; the rest is XML-escaped and left to the voice. A word it cannot
spell (a hyphen, a letter that is not Russian) is read as written, without the mark.

Common spellings not said as written are handled: -ого (большо́го), -ться, со́лнце, по́здно, сча́стье,
что́бы. The rules are rough; irregular words they miss are spelled letter by letter.

## Questions

The voice reads a yes/no question ("Столик свободен?") nearly flat. `ru-question.ts` puts a pitch contour
on the word asked about, its peak on the stressed vowel:

```ts
import { questionSsml } from './ru-question.ts';

questionSsml('Столик свободен?', 'Столик [свобОден]?');
// 'Столик <prosody contour="(0%,+0%) (55%,+80%) (100%,+0%)">свободен?</prosody>'
```

The second argument is the same text with that word in brackets and its stressed vowel a capital. Null
means there is nothing to mark, or the texts differ: read it with `russianSsml`.

- `??`, `???` and `?!` made no difference by ear; `<emphasis>` and `<s>` changed nothing in the measured pitch.
- Raising the whole word sounded odd in some sentences.
- Contours with six points were silently ignored on some words (идёшь, завтра, нравится) and refused on
  уже; three points worked on all 13 words measured. By ear only a few of those were judged: good on
  свободен and нравится, close on идёшь, so-so on "Ты здесь?".

## What was checked

Stress, with `ru-RU-DmitryNeural`, by ear, in sentences: ноги, мука/муку, замок, стоит, руки, воды, плачу,
города, кружки, окна, both readings each (the cases are the tests). The IPA is rough on purpose: the
voice cares about the sounds, the syllables and the stress, not fine vowel quality (`mu.ˈku` and
`mʊ.ˈku` both work). Two details mattered:

- an unstressed и must be `ɪ`: with `i`, но́ги came out as "ног";
- ч must be one sound, `t͡ɕ`: with `tɕ`, пла́чу was read плачу́.

Placing the marks is a separate job: in the app they come from the LLM that writes the text (told
to mark only words whose stress depends on the meaning), checked against a list of such forms built
from Wiktionary.

The spellings not said as written are tested, but not checked by ear.

## Prompts

In the app an LLM does the marking. To mark any word the voice may get wrong (it writes `звон+ит`; turn
`+` and the vowel into the vowel and U+0301, and check that nothing else changed):

```
each item is a Russian text with the Estonian it translates (its meaning). a speech synthesizer reads it and puts the stress wrong in some words. return each text exactly as it is, with + right before the stressed vowel of each word the synthesizer is likely to get wrong: a word spelled the same as another form or word with a different stress (у него нет ног+и, м+ука torment / мук+а flour, ст+оит costs / сто+ит stands), a form whose stress moves away from the base form's (на рук+ах, начал+а, п+онял, звон+ит), a rare, long, compound or borrowed word, a name. mark the standard stress, as it is said in this sentence with this meaning. mark what is doubtful, not every word: none on words of one syllable, words with ё, common words with one fixed stress, words with a hyphen. also write ё where it is pronounced (все -> всё when it means "everything"). change nothing else: no other words, letters, spaces or punctuation. answer for every item, by its number.
```

To mark the word a question rises on, for `questionSsml`:

```
the user sends a Russian text to be read aloud. return it exactly as it is, except: in each yes/no question (one without a question word, answered yes or no, "Столик свободен?") put square brackets around the one word whose stressed syllable the voice rises on when a Russian says it neutrally, and write the stressed vowel of that word as a capital, its other letters as lowercase: Столик [свобОден]? Вы [бУдете] кофе? Ты меня [пОнял]? Мама уже [дОма]? Вы [говорИте] по-русски? a verb, when the question has one, takes it, not the time, place or object next to it (Ты [придЁшь] завтра? Ты [идЁшь] домой?); with two verbs, the one that says what is done (Можно [войтИ]?). without a verb, the word in its place (an adjective, adverb or noun: Это твоя [сестрА]?). the word is in brackets without its punctuation and without a hyphen. nothing in brackets in statements, in questions with a question word (где, что, кто, когда, сколько, как, почему, какой, зачем, чей) and in questions offering a choice with или. change nothing else: no other words, letters, spaces or punctuation.
```

## Try it

Node 22.18 or newer (runs TypeScript as is), no dependencies.

```sh
npm test
cp .env.example .env   # add your Azure Speech key
node --env-file=.env say.ts "Купи муку́ и сахар." out.mp3
node --env-file=.env say.ts "Столик [свобОден]?" out.mp3
node say.ts "У него нет ноги́." --ssml   # print the SSML, no key needed
```
