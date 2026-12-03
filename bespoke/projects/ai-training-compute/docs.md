The computation used to train each notable AI model, as a scatter by publication date, with Epoch AI's data on notable AI models. Reach for it in articles about the growth of AI training, where a narrower time range, fixed axis ends or the uncertainty of the estimates help make a point.

```archie
{.bespoke-component}
  bundle: ai-training-compute
  variant: scatter
  size: wide
{}
```

```archie
{.bespoke-component}
  bundle: ai-training-compute
  variant: scatter
  size: wide
  {.config}
    title: Training computation of AI models since 2010
    startYear: 2010
    yAxisMin: 1e15
    colorBy: developer
    hideColorBy: true
    aspectRatio: 16:9
  {}
{}
```

```archie
{.bespoke-component}
  bundle: ai-training-compute
  variant: scatter
  size: wide
  {.config}
    startYear: 2018
    yScale: linear
    hideYScaleToggle: true
    showUncertainty: true
    title: Computation used to train notable AI models, with uncertainty intervals
    note: One floating-point operation (FLOP) is a single calculation, such as adding or multiplying two decimal numbers. The vertical lines are 90% uncertainty intervals from Epoch AI: depending on how well documented a model is, its true compute is likely within 3, 10 or 31 times the value shown, either way.
  {}
{}
```

## Notes

The y-axis ends take a number of FLOP in any common notation: `1e24`, `10^24`, `10²⁴` or `3 × 10^24`. Note that `10e24` means 10 × 10²⁴, which is 10²⁵.

Without an authored subtitle, the chart uses the multidim's subtitle for the current color, which explains what the colors show, so it changes when a reader switches the color.

A subtitle that names every color group, as the default ones do, shows those words in their colors. With `hideColorBy`, it also replaces the legend: readers click its colored words to bring those dots forward. With the “Color by” dropdown shown, the colored words aren't clickable and the legend appears under the controls.

The uncertainty ranges come from Epoch AI's confidence in each estimate (within 3×, 10× or 31× either way, as 90% intervals). The chart fetches the confidence indicator (1366462) from the OWID API and joins it to training compute by model entity and publication day. A model without a confidence label has no range.
