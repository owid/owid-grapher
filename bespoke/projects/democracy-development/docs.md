How four measures of development (incomes, child survival, poverty and education) relate to how democratic countries are, as four scatter panels against a democracy index, one year at a time.

## Notes

The year in the default title follows the time slider. Set `title` to fix the title instead.

```archie
{.bespoke-component}
  bundle: democracy-development
  variant: scatter
  size: widest
{}
```

```archie
{.bespoke-component}
  bundle: democracy-development
  variant: scatter
  size: widest
  {.config}
    index: fh
    year: 2010
    countries: India, Brazil, Indonesia
    sizeByPopulation: true
  {}
{}
```
