-- Usage: lua evaluate.lua <rating1> <rating2> <rating3> <rating4> <alternatives> <effort> <costBand>
local config = dofile("../../rules/default.lua")
if #arg ~= 7 then
  io.stderr:write("usage: lua evaluate.lua impact people frequency urgency alternatives effort costBand\n")
  os.exit(2)
end
local names = { "impact", "peopleAffected", "frequency", "urgency", "alternatives", "effort", "costBand" }
local values = {}
for i, name in ipairs(names) do
  local value = tonumber(arg[i])
  if not value or value % 1 ~= 0 or value < 1 or value > 5 then
    io.stderr:write(name .. " must be an integer from 1 to 5\n")
    os.exit(2)
  end
  values[name] = value
end
local weights = config.weights
local rows = {
  { values.impact, weights.impact },
  { values.peopleAffected, weights.peopleAffected },
  { values.frequency, weights.frequency },
  { values.urgency, weights.urgency },
  { 6 - values.alternatives, weights.alternativesGap },
  { 6 - values.effort, weights.effortEase },
  { 6 - values.costBand, weights.affordability },
}
local totalWeight, weighted = 0, 0
for _, row in ipairs(rows) do totalWeight = totalWeight + row[2]; weighted = weighted + row[1] * row[2] end
if totalWeight <= 0 then io.stderr:write("all scoring weights are zero\n"); os.exit(1) end
local score = math.floor((weighted / totalWeight * 20) * 10 + 0.5) / 10
local label = score >= config.thresholds.critical and "Critical" or score >= config.thresholds.high and "High" or score >= config.thresholds.moderate and "Moderate" or "Low"
print(string.format("score=%.1f\npriority=%s\nrule_version=%d", score, label, config.version))
print("This is a local planning signal, not a legal compliance result.")
