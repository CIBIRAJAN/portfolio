Heart disease is one of the clearest cases where a model's mistakes are not equal. Telling a healthy person to get a check-up costs an appointment. Telling an at-risk person they are fine can cost far more. When I built a cardiovascular-risk classifier for my final-year project, that asymmetry shaped almost every decision: which model, which metric and how deep the tree was allowed to grow.

:::glossary Words you'll see in this article
- **Classifier**: a model that assigns each record to a class, here "risk" or "no risk".
- **Decision tree**: a model that splits data with yes/no questions such as "cholesterol above 240?" until each branch is mostly one class.
- **Confusion matrix**: a 2×2 table of correct and incorrect predictions for each class.
- **Recall (sensitivity)**: of all the people who really are at risk, the share the model caught.
- **Precision**: of all the people the model flagged, the share who really are at risk.
- **Overfitting**: when a model learns the training data's quirks instead of the general pattern.
:::

## The problem and the data

The system takes a patient's medical parameters and estimates the likelihood of heart disease. Each record has **13 clinical attributes**, including gender, age, blood pressure, cholesterol and other test results, plus a label saying whether the patient was diagnosed. The prediction logic is written in Python, and a simple web front end built with HTML, CSS and JavaScript collects the inputs.

## Why a decision tree?

I compared several classification approaches, and the decision tree gave the best accuracy on our data. But accuracy was not the only reason I kept it:

| Need | Decision tree | Black-box model |
|---|---|---|
| Explain a prediction to a doctor | Read the path: "age > 55 and cholesterol > 240" | Needs extra tooling |
| Works on small tabular data | Yes | Often needs more data |
| Handles mixed numeric and categorical inputs | Yes, with little preprocessing | Usually needs scaling or encoding |
| Risk of overfitting | High unless you limit depth | Varies |

In healthcare, "why did it say that?" is not optional. A tree answers it by design.

## Step 1: Split before you look

```python
from sklearn.model_selection import train_test_split

X = df.drop(columns="target")
y = df["target"]
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, stratify=y, random_state=42
)
```

`stratify=y` keeps the share of at-risk patients the same in both sets. Without it, a small dataset can end up with a test set that is accidentally easy.

## Step 2: Limit the tree

An unlimited tree will keep splitting until it memorises every training patient, scoring close to 100% on training data and noticeably worse on new patients.

```python
from sklearn.tree import DecisionTreeClassifier

model = DecisionTreeClassifier(
    max_depth=4,          # at most 4 questions per prediction
    min_samples_leaf=10,  # no rule based on fewer than 10 patients
    class_weight="balanced",
    random_state=42,
)
model.fit(X_train, y_train)
```

`class_weight="balanced"` makes missing a minority-class patient cost more during training, which pushes recall up.

## Step 3: Read the confusion matrix, not just accuracy

```python
from sklearn.metrics import confusion_matrix, classification_report

pred = model.predict(X_test)
print(confusion_matrix(y_test, pred))
print(classification_report(y_test, pred))
```

Imagine a test set where 30% of patients are at risk. A model that predicts "no risk" for everyone is 70% accurate and completely useless. The confusion matrix exposes that immediately; a single accuracy number hides it.

## Step 4: Move the threshold to match the cost of mistakes

Trees output probabilities too. Lowering the decision threshold flags more people, which raises recall and lowers precision:

```python
proba = model.predict_proba(X_test)[:, 1]
pred_sensitive = (proba >= 0.35).astype(int)
```

For a screening tool, I would rather send a few extra people for tests than miss someone, so a threshold below 0.5 is a deliberate choice, not a hack. Document it, and pick it on validation data, not the test set.

## Step 5: Show the reasoning

```python
from sklearn.tree import export_text
print(export_text(model, feature_names=list(X.columns)))
```

This prints the full rule set. Reviewing it with someone who knows the domain catches nonsense splits, such as a rule driven by a data-entry artefact, that no metric will flag.

:::note Limits worth stating
A project model trained on one dataset is a screening aid, not a diagnosis. Its performance depends on the population it was trained on, and it must be validated on new hospitals' data before anyone relies on it.
:::

:::faq
### Should I always optimise for recall?
No. Optimise for the error that is most expensive in your problem. Spam filters care more about precision, because losing a real email is worse than seeing one spam message.

### Why not use a random forest?
A forest usually scores a bit higher, but you lose the single readable rule path. A good compromise is to train both and use the tree to explain while checking that the forest does not disagree wildly.

### How deep should the tree be?
Use cross-validation over `max_depth` values like 2 to 8 and pick the shallowest depth whose validation recall is close to the best.
:::

## Conclusion

The best model for a medical screening problem is not the one with the highest accuracy on a slide. It is the one whose mistakes you have chosen deliberately, and whose reasoning a clinician can read.

*See the [Cardio Disease Forecasting case study](../projects/project-detail.html?id=846cd90b-c500-4e9a-8405-7cf56de13ea1) for the project itself.*
