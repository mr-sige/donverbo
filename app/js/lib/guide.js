// Content of the tense guide (tenses.html): what each tense is for, with examples and one irregular verb.
// Pure data, no DOM. tests/guide.test.js checks every Spanish form in it against app/data/verbs.json.
//
// Entry:
//   t          tense key (lib/tenses.js); `covers` lists further tenses explained in the same entry
//   gist       what it is for, in one line
//   uses       [{ when, ex: [[Spanish, English], ...] }]; *asterisks* mark the verb form in the Spanish
//   signals    words that often come with it
//   compare    [{ with, text, ex }] a tense it is easily confused with
//   irr        the irregular model verb: { lemma, forms: one per slot (null = no such form) }
//              compound tenses: { lemma, part }, the forms of haber are in HABER
//   more       other common irregular forms: [[form, lemma], ...]
//   note       anything else worth knowing
import { regularForm } from './irregular.js';
import { COMPOUND, tenseInfo } from './tenses.js';

export const REGULAR = ['hablar', 'comer', 'vivir'];

export const HABER = {
  pres: ['he', 'has', 'ha', 'hemos', 'habéis', 'han'],
  impf: ['había', 'habías', 'había', 'habíamos', 'habíais', 'habían'],
  fut: ['habré', 'habrás', 'habrá', 'habremos', 'habréis', 'habrán'],
  cond: ['habría', 'habrías', 'habría', 'habríamos', 'habríais', 'habrían'],
  psub: ['haya', 'hayas', 'haya', 'hayamos', 'hayáis', 'hayan'],
  isra: ['hubiera', 'hubieras', 'hubiera', 'hubiéramos', 'hubierais', 'hubieran'],
};

const PARTICIPLES = [['dicho', 'decir'], ['escrito', 'escribir'], ['visto', 'ver'], ['puesto', 'poner'], ['vuelto', 'volver'], ['abierto', 'abrir']];

export const GUIDE = [
  {
    id: 'now', title: 'Now and in general', entries: [
      {
        t: 'pres',
        gist: 'What happens now, usually or always.',
        uses: [
          { when: 'Facts and habits', ex: [['*Vivo* en Budapest.', 'I live in Budapest.'], ['Los lunes *trabajamos* en casa.', 'On Mondays we work from home.']] },
          { when: 'What is going on now', ex: [['¿Qué *haces*?', 'What are you doing?']] },
          { when: 'The near future, when the plan is clear', ex: [['Mañana *salgo* a las ocho.', 'I’m leaving at eight tomorrow.']] },
          { when: 'Something that started in the past and still goes on', ex: [['*Vivo* aquí desde 2020.', 'I have lived here since 2020.']] },
        ],
        signals: 'siempre, normalmente, todos los días, ahora',
        irr: { lemma: 'tener', forms: ['tengo', 'tienes', 'tiene', 'tenemos', 'tenéis', 'tienen'] },
        more: [['soy', 'ser'], ['estoy', 'estar'], ['voy', 'ir'], ['hago', 'hacer'], ['puedo', 'poder'], ['quiero', 'querer']],
      },
    ],
  },
  {
    id: 'past', title: 'The past', entries: [
      {
        t: 'pret',
        gist: 'A finished event: it happened, and it was over.',
        uses: [
          { when: 'Something that happened at a finished time', ex: [['Ayer *hablé* con Ana.', 'I talked to Ana yesterday.'], ['*Nació* en 1990.', 'He was born in 1990.']] },
          { when: 'The steps of a story, one after the other', ex: [['*Abrió* la puerta, *entró* y *se sentó*.', 'She opened the door, came in and sat down.']] },
          { when: 'Something that lasted, seen as a finished whole', ex: [['*Vivimos* tres años en Madrid.', 'We lived in Madrid for three years.']] },
        ],
        signals: 'ayer, anoche, la semana pasada, en 2019, de repente',
        compare: [{
          with: 'impf',
          text: 'The preterite moves the story forward. The imperfect paints the background.',
          ex: [['*Dormía* cuando *sonó* el teléfono.', 'I was sleeping (background) when the phone rang (event).']],
        }],
        irr: { lemma: 'tener', forms: ['tuve', 'tuviste', 'tuvo', 'tuvimos', 'tuvisteis', 'tuvieron'] },
        more: [['fui', 'ser'], ['fui', 'ir'], ['estuve', 'estar'], ['hice', 'hacer'], ['dije', 'decir'], ['pude', 'poder'], ['vine', 'venir']],
        note: 'Many novels are told in this tense, so it is worth learning first for reading.',
      },
      {
        t: 'impf',
        gist: 'The background: how things were, or what used to happen.',
        uses: [
          { when: 'Descriptions in the past', ex: [['La casa *era* grande y *tenía* un jardín.', 'The house was big and had a garden.']] },
          { when: 'Past habits', ex: [['De niño *jugaba* al fútbol.', 'As a child I used to play soccer.']] },
          { when: 'What was going on when something else happened', ex: [['*Llovía* cuando salimos.', 'It was raining when we left.']] },
          { when: 'Time and age in the past', ex: [['*Eran* las tres.', 'It was three o’clock.'], ['*Tenía* diez años.', 'She was ten years old.']] },
        ],
        signals: 'antes, siempre, todos los días, mientras, de niño',
        compare: [{
          with: 'pret',
          text: 'Did it happen once and end? Use the preterite. Was it going on, or did it happen again and again? Use the imperfect.',
          ex: [['Antes *iba* al cine los viernes, pero ayer *fui* al teatro.', 'I used to go to the movies on Fridays, but yesterday I went to the theater.']],
        }],
        irr: { lemma: 'ir', forms: ['iba', 'ibas', 'iba', 'íbamos', 'ibais', 'iban'] },
        more: [['era', 'ser'], ['veía', 'ver']],
        note: 'Only three verbs are irregular here: ir, ser and ver.',
      },
      {
        t: 'perf',
        gist: 'Something that has happened, with a link to now.',
        uses: [
          { when: 'Earlier in a period that is not over yet', ex: [['Hoy *he hablado* con Ana.', 'I’ve talked to Ana today.']] },
          { when: 'Experience up to now', ex: [['¿*Has estado* en México?', 'Have you been to Mexico?']] },
          { when: 'A past event whose result matters now', ex: [['*He perdido* las llaves.', 'I’ve lost my keys.']] },
        ],
        signals: 'hoy, esta semana, ya, todavía no, alguna vez, nunca',
        compare: [{
          with: 'pret',
          text: 'In most of Spain, today takes the present perfect and yesterday takes the preterite. Much of Latin America uses the preterite for both.',
          ex: [['Hoy *he comido* paella. Ayer *comí* pescado.', 'Today I had paella. Yesterday I had fish.']],
        }],
        irr: { lemma: 'hacer', part: 'hecho' },
        more: PARTICIPLES,
      },
      {
        t: 'plus',
        gist: 'The past before the past: what had already happened.',
        uses: [
          { when: 'Something that happened before another past event', ex: [['Cuando llegué, el tren ya *había salido*.', 'When I arrived, the train had already left.']] },
          { when: 'Experience up to a point in the past', ex: [['Nunca *había visto* el mar.', 'He had never seen the sea.']] },
        ],
        signals: 'ya, todavía no, antes, nunca',
        irr: { lemma: 'hacer', part: 'hecho' },
        more: PARTICIPLES,
      },
    ],
  },
  {
    id: 'future', title: 'The future and “would”', entries: [
      {
        t: 'fut',
        gist: 'What will happen, or a guess about now.',
        uses: [
          { when: 'Predictions and promises', ex: [['Mañana *lloverá*.', 'It will rain tomorrow.'], ['Te *llamaré* esta noche.', 'I’ll call you tonight.']] },
          { when: 'A guess about the present', ex: [['¿Dónde está Luis? *Estará* en casa.', 'Where is Luis? He’s probably at home.']] },
        ],
        signals: 'mañana, el año que viene, algún día',
        compare: [{
          with: 'pres',
          text: 'For plans, people more often say ir a + infinitive, with ir in the present.',
          ex: [['*Voy* a llamar a Ana.', 'I’m going to call Ana.']],
        }],
        irr: { lemma: 'tener', forms: ['tendré', 'tendrás', 'tendrá', 'tendremos', 'tendréis', 'tendrán'] },
        more: [['haré', 'hacer'], ['diré', 'decir'], ['podré', 'poder'], ['vendré', 'venir'], ['querré', 'querer'], ['sabré', 'saber']],
        note: 'The endings go on the whole infinitive and are the same for every verb. Only the stem can be irregular.',
      },
      {
        t: 'cond',
        gist: '“Would”: polite requests, advice and imagined situations.',
        uses: [
          { when: 'Polite requests and wishes', ex: [['¿*Podrías* ayudarme?', 'Could you help me?'], ['Me *gustaría* un café.', 'I would like a coffee.']] },
          { when: 'Advice', ex: [['Yo *hablaría* con ella.', 'I would talk to her.']] },
          { when: 'What would happen if…', ex: [['Si tuviera dinero, *viajaría* más.', 'If I had money, I would travel more.']] },
          { when: 'The future seen from the past', ex: [['Dijo que *vendría*.', 'She said she would come.']] },
        ],
        irr: { lemma: 'tener', forms: ['tendría', 'tendrías', 'tendría', 'tendríamos', 'tendríais', 'tendrían'] },
        more: [['haría', 'hacer'], ['diría', 'decir'], ['podría', 'poder'], ['vendría', 'venir'], ['querría', 'querer'], ['sabría', 'saber']],
        note: 'It has the same irregular stems as the future: tendré, tendría.',
      },
      {
        t: 'futp',
        gist: 'What will have happened by then, or a guess about the past.',
        uses: [
          { when: 'Finished before a point in the future', ex: [['A las ocho ya *habré terminado*.', 'I will have finished by eight.']] },
          { when: 'A guess about what has happened', ex: [['No contesta. Se *habrá dormido*.', 'He isn’t answering. He has probably fallen asleep.']] },
        ],
        irr: { lemma: 'hacer', part: 'hecho' },
        more: PARTICIPLES,
      },
      {
        t: 'condp',
        gist: '“Would have”: what did not happen, but could have.',
        uses: [
          { when: 'An imagined past', ex: [['Yo no lo *habría hecho*.', 'I wouldn’t have done it.'], ['Si me hubieras llamado, *habría venido*.', 'If you had called me, I would have come.']] },
        ],
        irr: { lemma: 'hacer', part: 'hecho' },
        more: PARTICIPLES,
      },
    ],
  },
  {
    id: 'sub', title: 'The subjunctive', intro: 'Used mostly after que, when the sentence is about a wish, a feeling, a doubt or something not real yet.', entries: [
      {
        t: 'psub',
        gist: 'After wishes, feelings and doubts, about now or the future.',
        uses: [
          { when: 'Wanting someone else to do something', ex: [['Quiero que *vengas*.', 'I want you to come.']] },
          { when: 'Feelings about something', ex: [['Me alegro de que *estés* aquí.', 'I’m glad you’re here.']] },
          { when: 'Doubt, or saying something is not so', ex: [['No creo que *sea* verdad.', 'I don’t think it’s true.']] },
          { when: 'After cuando, about the future', ex: [['Cuando *llegues*, llámame.', 'Call me when you arrive.']] },
          { when: 'After para que and ojalá', ex: [['Ojalá *haga* sol.', 'I hope it’s sunny.']] },
        ],
        signals: 'quiero que, espero que, es importante que, para que, ojalá',
        compare: [{
          with: 'pres',
          text: 'Saying that something is true takes the present. Doubting it takes the subjunctive.',
          ex: [['Creo que *tiene* razón. No creo que *tenga* razón.', 'I think he’s right. I don’t think he’s right.']],
        }],
        irr: { lemma: 'tener', forms: ['tenga', 'tengas', 'tenga', 'tengamos', 'tengáis', 'tengan'] },
        more: [['sea', 'ser'], ['esté', 'estar'], ['vaya', 'ir'], ['haga', 'hacer'], ['pueda', 'poder'], ['sepa', 'saber']],
        note: 'The endings swap: -ar verbs take e, -er and -ir verbs take a.',
      },
      {
        t: 'isra', covers: ['isse'],
        gist: 'The subjunctive in past sentences, and “if I had…”.',
        uses: [
          { when: 'After a wish, feeling or doubt in the past', ex: [['Quería que *vinieras*.', 'I wanted you to come.']] },
          { when: 'If… about something unreal now', ex: [['Si *tuviera* tiempo, leería más.', 'If I had time, I would read more.']] },
          { when: 'After como si (as if)', ex: [['Habla como si lo *supiera* todo.', 'He talks as if he knew everything.']] },
          { when: 'Very polite requests', ex: [['*Quisiera* una habitación.', 'I would like a room.']] },
        ],
        signals: 'quería que, si, como si, ojalá',
        irr: { lemma: 'tener', forms: ['tuviera', 'tuvieras', 'tuviera', 'tuviéramos', 'tuvierais', 'tuvieran'] },
        more: [['fuera', 'ser'], ['fuera', 'ir'], ['hiciera', 'hacer'], ['dijera', 'decir'], ['pudiera', 'poder'], ['estuviera', 'estar']],
        note: 'There are two sets of endings, -ra and -se: hablara or hablase, tuviera or tuviese. In sentences like these they mean the same. The -ra form is more common.',
      },
      {
        t: 'psubp',
        gist: 'The subjunctive for something that has (perhaps) happened.',
        uses: [
          { when: 'A feeling or doubt now about something earlier', ex: [['Me alegro de que *hayas venido*.', 'I’m glad you’ve come.'], ['No creo que *haya salido*.', 'I don’t think she has left.']] },
          { when: 'After cuando, for something finished by then', ex: [['Cuando *hayas comido*, saldremos.', 'When you’ve eaten, we’ll go out.']] },
        ],
        irr: { lemma: 'hacer', part: 'hecho' },
        more: PARTICIPLES,
      },
      {
        t: 'plusra', covers: ['plusse'],
        gist: '“If I had done…”: a past that did not happen.',
        uses: [
          { when: 'If… about an unreal past', ex: [['Si lo *hubiera sabido*, no habría venido.', 'If I had known, I wouldn’t have come.']] },
          { when: 'Regret, after ojalá', ex: [['Ojalá *hubiéramos salido* antes.', 'I wish we had left earlier.']] },
          { when: 'A feeling or doubt in the past about something earlier', ex: [['No creía que *hubieran llegado*.', 'I didn’t think they had arrived.']] },
        ],
        irr: { lemma: 'hacer', part: 'hecho' },
        more: PARTICIPLES,
        note: 'hubiese hecho means the same as hubiera hecho.',
      },
      {
        t: 'fsub',
        gist: 'Almost extinct: found in laws, old books and sayings.',
        uses: [
          { when: 'You only need to recognize it', ex: [['Adonde *fueres*, haz lo que *vieres*.', 'When in Rome, do as the Romans do. (Wherever you go, do what you see.)']] },
        ],
        irr: { lemma: 'tener', forms: ['tuviere', 'tuvieres', 'tuviere', 'tuviéremos', 'tuviereis', 'tuvieren'] },
        more: [['fuere', 'ser'], ['hiciere', 'hacer']],
        note: 'Modern Spanish uses the present subjunctive or the present instead.',
      },
    ],
  },
  {
    id: 'commands', title: 'Commands', entries: [
      {
        t: 'imp',
        gist: 'Telling someone to do something.',
        uses: [
          { when: 'Orders, instructions and invitations', ex: [['*Habla* más despacio.', 'Speak more slowly.'], ['*Pase*, por favor.', 'Come in, please. (formal)']] },
          { when: 'Pronouns go on the end, as one word', ex: [['*Dime* la verdad.', 'Tell me the truth.'], ['*Siéntate*.', 'Sit down.']] },
          { when: 'Let’s…', ex: [['*Hablemos* de otra cosa.', 'Let’s talk about something else.']] },
        ],
        irr: { lemma: 'tener', forms: [null, 'ten', 'tenga', 'tengamos', 'tened', 'tengan'] },
        more: [['di', 'decir'], ['haz', 'hacer'], ['ve', 'ir'], ['pon', 'poner'], ['sal', 'salir'], ['sé', 'ser'], ['ven', 'venir']],
      },
      {
        t: 'impneg',
        gist: 'Telling someone not to do something.',
        uses: [
          { when: 'No + present subjunctive', ex: [['*No hables* tan alto.', 'Don’t talk so loudly.']] },
          { when: 'Pronouns go before the verb', ex: [['*No me digas*.', 'You don’t say! (literally: Don’t tell me.)'], ['*No te preocupes*.', 'Don’t worry.']] },
        ],
        compare: [{
          with: 'imp',
          text: 'The tú form changes between do and don’t.',
          ex: [['*Habla*. *No hables*.', 'Speak. Don’t speak.']],
        }],
        irr: { lemma: 'tener', forms: [null, 'no tengas', 'no tenga', 'no tengamos', 'no tengáis', 'no tengan'] },
        more: [['no digas', 'decir'], ['no hagas', 'hacer'], ['no vayas', 'ir'], ['no seas', 'ser']],
      },
    ],
  },
  {
    id: 'nf', title: 'Forms without a person', entries: [
      {
        t: 'inf',
        gist: 'The dictionary form: “to do”.',
        uses: [
          { when: 'After another verb', ex: [['Quiero *aprender* español.', 'I want to learn Spanish.'], ['Tengo que *irme*.', 'I have to go.']] },
          { when: 'After a preposition, where English often has -ing', ex: [['Antes de *comer*, lávate las manos.', 'Before eating, wash your hands.']] },
          { when: 'As a noun', ex: [['*Leer* es divertido.', 'Reading is fun.']] },
        ],
        note: 'Every infinitive ends in -ar, -er or -ir (sometimes -ír), often with a pronoun attached: levantarse.',
      },
      {
        t: 'ger',
        gist: 'The -ing form: what is going on.',
        uses: [
          { when: 'With estar: right now', ex: [['Estoy *leyendo*.', 'I’m reading.']] },
          { when: 'With seguir and llevar: still, for some time', ex: [['Sigue *lloviendo*.', 'It’s still raining.'], ['Llevo dos horas *esperando*.', 'I’ve been waiting for two hours.']] },
          { when: 'How something is done', ex: [['Salió *corriendo*.', 'He ran out. (literally: He went out running.)']] },
        ],
        compare: [{
          with: 'inf',
          text: 'After a preposition, or as a noun, Spanish uses the infinitive, not the gerund.',
          ex: [['Gracias por *venir*.', 'Thanks for coming.']],
        }],
        irr: { lemma: 'decir', forms: ['diciendo'] },
        more: [['durmiendo', 'dormir'], ['pidiendo', 'pedir'], ['pudiendo', 'poder'], ['yendo', 'ir']],
      },
      {
        t: 'part',
        gist: 'The “done” form: part of he hablado, or an adjective.',
        uses: [
          { when: 'With haber, in all compound tenses. It never changes', ex: [['Hemos *comido* bien.', 'We have eaten well.']] },
          { when: 'As an adjective. It agrees with the noun', ex: [['La puerta está *cerrada*.', 'The door is closed.'], ['Los libros *escritos* por Asimov.', 'The books written by Asimov.']] },
        ],
        irr: { lemma: 'hacer', forms: ['hecho', 'hecha', 'hechos', 'hechas'] },
        more: PARTICIPLES,
      },
    ],
  },
];

export const ENTRIES = GUIDE.flatMap((g) => g.entries);

/** The entry that explains a tense (isse is explained together with isra), or undefined. */
export function guideEntry(t) {
  return ENTRIES.find((e) => e.t === t || e.covers?.includes(t));
}

/** Link to the explanation of a tense. */
export function guideHref(t) {
  return `tenses.html#${guideEntry(t).t}`;
}

/** The forms of a regular verb in a tense, one per slot (null = no such form). */
export function regularForms(lemma, t) {
  const slots = Array.from({ length: tenseInfo(t).slots }, (_, s) => s);
  if (COMPOUND[t]) return slots.map((s) => `${HABER[COMPOUND[t].haber][s]} ${regularForm(lemma, 'part', 0)}`);
  if (t === 'impneg') return slots.map((s) => (s ? `no ${regularForm(lemma, 'psub', s)}` : null));
  return slots.map((s) => regularForm(lemma, t, s));
}

/** The forms of the entry's irregular model verb, one per slot. */
export function irregularForms(entry) {
  if (!entry.irr) return null;
  return entry.irr.forms || HABER[COMPOUND[entry.t].haber].map((aux) => `${aux} ${entry.irr.part}`);
}
