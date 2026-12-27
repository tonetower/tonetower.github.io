# Tone Tower

Free browser game to practice Cantonese, Mandarin and Vietnamese tones and spelling.

**Play: [Cantonese](https://tonetower.github.io/cantonese/) · [Mandarin](https://tonetower.github.io/mandarin/) · [Vietnamese](https://tonetower.github.io/vietnamese/)**

## Two games

| Tone Tower                                                                                                                 | Skyrail                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [![Tone Tower: 你好 with two doors, tone 3 and tone 1](docs/images/tone-tower-gameplay.jpg)](https://tonetower.github.io/) | [![Skyrail: 月亮 being typed in Pinyin before the train reaches the gap](docs/images/skyrail-gameplay.jpg)](https://tonetower.github.io/) |
| Hear a word and pick the right tone.                                                                                       | Hear a word and type it before time runs out, in Jyutping, Pinyin or Vietnamese.                                                          |

You can also practice without a timer or lives and repeat the words you missed. Each language has a guide to its sounds with audio.

## Your stats

See which tones you know best, how fast you type, and your best runs. The numbers here are an example.

<img src="docs/images/stats.png" width="420" alt="Example of the stats: a score for each Mandarin tone, Skyrail speed, best runs, and totals">

## The recordings

Cantonese and Mandarin use recordings of real speakers from Wikimedia Commons and the Shtooka project. Mandarin recordings were matched to their dictionary readings automatically, so a few may be wrong. Vietnamese uses a synthetic voice. All sources are credited in the game and in the [third-party notices](THIRD_PARTY_NOTICES.md).

## Help make it better

- [Report a recording that sounds wrong](https://github.com/tonetower/tonetower.github.io/issues/new?template=recording-report.yml)
- [Report a problem](https://github.com/tonetower/tonetower.github.io/issues/new?template=bug-report.yml)
- [Share an idea](https://github.com/tonetower/tonetower.github.io/discussions/new?category=ideas-feedback)
- Work on the code: see [CONTRIBUTING.md](CONTRIBUTING.md)

## Run it yourself

You need Node.js 22.12 or later.

```sh
npm ci
npm start
```

Then open http://127.0.0.1:4173. The game is written in TypeScript and drawn on a canvas, without a framework.

## License

The code is under the [MIT license](LICENSE). Recordings, dictionary content and fonts keep [their own licenses](THIRD_PARTY_NOTICES.md).
