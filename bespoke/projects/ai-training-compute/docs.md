The computation used to train each notable AI model, as a scatter by publication date, with Epoch AI's data on notable AI models.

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
