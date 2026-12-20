# Sharing practice exercises

Choose Practice, adjust the settings and copy the address bar. Opening a link selects the exercise. The learner can change the settings before pressing Start. Opening the link alone leaves saved preferences and runs untouched.

| Listening challenge   | Link                                                                                                                     | What opens                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| Cantonese 2 vs 5      | [Compare two rising tones](https://tonetower.github.io/cantonese/practice/?mode=tone&tones=2,5)                          | Only doors 2 and 5                  |
| Mandarin 2 vs 3       | [Compare rising and third tones](https://tonetower.github.io/mandarin/practice/?mode=tone&tones=2,3)                     | Only doors 2 and 3                  |
| Vietnamese hỏi vs ngã | [Compare hỏi and ngã](https://tonetower.github.io/vietnamese/practice/?mode=tone&tones=h%E1%BB%8Fi,ng%C3%A3)             | Only the hỏi and ngã marks          |
| Jyutping initials     | [Practise just the start of each syllable](https://tonetower.github.io/cantonese/practice/?mode=spelling&focus=initials) | Initials only, without tone numbers |

## Compatibility

Keep these examples working even if game names or UI defaults change. The language comes from the existing practice path. The bare page uses the usual local settings. A valid mode selects the following defaults independently of those settings.

- `mode=tone` accepts a comma-separated `tones` list of at least two distinct tone numbers or Vietnamese tone names. Omit it for all tones. `choices` defaults to 2 and must be a supported door count within the selection.
- `mode=spelling` supports Cantonese and Mandarin. `focus` accepts `full` (default), `initials` or `finals`. Set `includeTones=1` for tone numbers and `single=1` for single syllables. Both default to 0.
- Either mode accepts `length=10`, `20` (default), `50` or `endless`.
- Unknown options are ignored. Invalid selections and repeated practice keys fall back to the usual setup. Never use a query parameter to start a session.

Search engines see one canonical practice URL per language. Social previews illustrate one example per language, independent of the selected settings.
