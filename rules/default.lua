-- AccessLens local scoring configuration. Loaded only by the optional Lua rule evaluator.
return {
  weights = {
    impact = 25,
    peopleAffected = 20,
    frequency = 15,
    urgency = 20,
    alternativesGap = 10,
    effortEase = 5,
    affordability = 5,
  },
  thresholds = { critical = 80, high = 65, moderate = 45 },
  version = 1,
}
