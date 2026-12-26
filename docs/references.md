# References

Sources behind the rules and the design. The studies used by a specific rule are cited next to it in the [requirements](product/requirements.md). Thresholds without a source are conventions of the app, and the requirements say so.

## Training

- **Estimated one-rep max.** Epley's formula, `weight × (1 + reps / 30)`: [One-repetition maximum](https://en.wikipedia.org/wiki/One-repetition_maximum).
- **How fast to lose weight without losing strength.** Garthe I, Raastad T, Refsnes PE, Koivisto A, Sundgot-Borgen J. *Effect of two different weight-loss rates on body composition and strength and power-related performance in elite athletes*. Int J Sport Nutr Exerc Metab, 2011;21(2):97-104. [doi:10.1123/ijsnem.21.2.97](https://doi.org/10.1123/ijsnem.21.2.97) (metadata from PubMed). Aiming for 0.7 % of body weight a week, lean mass rose 2.1 %; aiming for 1.4 % it did not change. It is one trial with 24 athletes.
- **Plate sizes offered by default.** [Weight plate](https://en.wikipedia.org/wiki/Weight_plate).

## Sharing (Huellas)

According to PubMed:

- **People like to talk about themselves.** Tamir DI, Mitchell JP. *Disclosing information about the self is intrinsically rewarding*. PNAS, 2012. [doi:10.1073/pnas.1202129109](https://doi.org/10.1073/pnas.1202129109). This is why a Huella speaks in the first person and is about the person, not the app.
- **An incomplete answer invites the question.** Kang MJ et al. *The wick in the candle of learning*. Psychol Sci, 2009. [doi:10.1111/j.1467-9280.2009.02402.x](https://doi.org/10.1111/j.1467-9280.2009.02402.x). This is why it shows one number and a small signature, and never an invitation to sign up.
- **Fitness content can also do harm.** Mazzeo SE et al., 2024. [doi:10.2147/PRBM.S410600](https://doi.org/10.2147/PRBM.S410600). This is why body weight is shown the same way up or down, without praise or guilt, and why nobody is compared with anybody.

None of these studies tested this app: they inform the design, they do not prove that it works.

## Engineering

- **Diagrams.** [C4 model](https://c4model.com/), by Simon Brown.
- **Database limits.** [Aurora DSQL quotas](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/CHAP_quotas.html): 3,000 rows and 10 MiB per write transaction, which is why large deletes run in batches.
- **Error format.** [RFC 9457, Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457).
- **Structured data of the author page.** [ProfilePage, Google Search Central](https://developers.google.com/search/docs/appearance/structured-data/profile-page).
