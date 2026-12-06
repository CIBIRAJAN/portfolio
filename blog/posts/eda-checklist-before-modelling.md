Every model I have seen fail in a surprising way failed because of something visible in the data before training started: a column that leaked the answer, a missing-value code of `-999`, a date stored as text. Exploratory data analysis (EDA) is how you find those things while they are still cheap to fix. This is the checklist I run on every new dataset, in order, with the pandas code for each step.

:::glossary Words you'll see in this article
- **EDA**: exploratory data analysis, looking at data systematically before modelling it.
- **dtype**: the data type pandas assigned to a column, such as `int64`, `float64` or `object`.
- **Cardinality**: the number of distinct values in a column.
- **Skew**: how lopsided a distribution is, for example a few very large incomes.
- **Target leakage**: a feature that contains information you would not have at prediction time.
- **Class imbalance**: when one label is much rarer than the other.
:::

## Step 1: Shape and grain

```python
df.shape
df.head()
df.duplicated().sum()
```

Before anything else, answer: **what is one row?** One patient, one visit, one transaction? If a "patient" dataset has 2,000 rows but 1,400 unique patient IDs, you have repeat visits, and a random train/test split will leak the same patient into both sets.

## Step 2: Types and impossible values

```python
df.dtypes
df.describe(include="all").T
```

Look for numbers stored as `object` (often a stray "N/A" or a comma), dates stored as text, and impossible values: negative ages, a blood pressure of 0, a percentage above 100. Fix types first; everything after depends on them.

## Step 3: Missing values, including the disguised ones

```python
missing = df.isna().mean().sort_values(ascending=False)
missing[missing > 0]

for col in df.select_dtypes("number"):
    print(col, (df[col] == -999).sum(), (df[col] == 0).sum())
```

`isna()` only finds real nulls. Many systems write `0`, `-1`, `-999` or an empty string instead. Then ask *why* data is missing: a missing lab result may mean "test not ordered", which is information, not noise.

## Step 4: One column at a time

```python
import matplotlib.pyplot as plt

df.hist(figsize=(14, 10), bins=30)
plt.tight_layout()

df.select_dtypes("object").nunique().sort_values(ascending=False)
```

Check skew (log-transform money and counts), outliers (real or typos?) and cardinality. A categorical column with 5,000 values for 6,000 rows is basically an ID and should not be one-hot encoded.

## Step 5: Relationships with the target

```python
df.groupby("target").mean(numeric_only=True).T
df.select_dtypes("number").corr()["target"].sort_values()
df["target"].value_counts(normalize=True)
```

This shows which features separate the classes and how imbalanced the target is. If 95% of rows are one class, plan for stratified splits and metrics like recall and precision instead of accuracy.

## Step 6: Hunt for leakage

The most important step, and the easiest to skip. For every feature, ask: **would I know this value at the moment I need the prediction?**

| Red flag | Example |
|---|---|
| A feature correlates almost perfectly with the target | `discharge_status` in a model predicting readmission |
| A timestamp after the event | "last payment date" when predicting default |
| An ID or row order that encodes the label | records sorted by outcome |
| A column created from the target | "risk_band" calculated from the diagnosis |

A model with suspiciously high validation scores usually has a leak, not a breakthrough.

## Turn it into a habit

I keep this as a reusable function that prints each section, so the first cell of every notebook is the same:

```python
def quick_eda(df, target):
    print("Shape:", df.shape, "| duplicates:", df.duplicated().sum())
    print("\nTypes:\n", df.dtypes.value_counts())
    print("\nMissing (%):\n", (df.isna().mean() * 100).round(1)[lambda s: s > 0])
    print("\nTarget balance:\n", df[target].value_counts(normalize=True).round(3))
    num = df.select_dtypes("number")
    if target in num:
        print("\nCorrelation with target:\n", num.corr()[target].drop(target).sort_values())
```

:::faq
### How long should EDA take?
For a new dataset, often a quarter of the project. It feels slow, but it is much faster than debugging a model trained on broken data.

### Should I use automated profiling tools?
They are great for a first look. They do not replace Step 6, because no tool knows when your prediction happens.

### Do I clean data during EDA?
Note problems during EDA, then fix them in a reproducible cleaning script so the same steps apply to future data.
:::

## Conclusion

Models are good at learning whatever is in the data, including the mistakes. Six steps, run in order, catch most of those mistakes before they become "the model is 99% accurate" on a slide and 60% in production.
