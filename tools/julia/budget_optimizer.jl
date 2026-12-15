#!/usr/bin/env julia
# Exact 0/1 knapsack for an offline action list in TSV: id<TAB>score<TAB>cost_inr.
# Cost is rounded up to the nearest 1,000 INR unit for bounded dynamic programming.
if length(ARGS) != 2
    println(stderr, "usage: julia budget_optimizer.jl <actions.tsv> <budget_inr>")
    exit(2)
end
input_path = ARGS[1]
budget_inr = tryparse(Int, ARGS[2])
if budget_inr === nothing || budget_inr < 0
    println(stderr, "budget must be a non-negative integer")
    exit(2)
end
if !isfile(input_path)
    println(stderr, "input file does not exist: $input_path")
    exit(2)
end
struct Action
    id::String
    score::Float64
    cost::Int
end
actions = Action[]
for (line_number, line) in enumerate(eachline(input_path))
    isempty(strip(line)) && continue
    startswith(strip(line), "#") && continue
    fields = split(line, '\t')
    length(fields) == 3 || error("line $line_number must have id, score, cost separated by tabs")
    score = tryparse(Float64, strip(fields[2])); cost = tryparse(Int, strip(fields[3]))
    (score === nothing || cost === nothing || cost < 0 || score < 0) && error("invalid score or cost at line $line_number")
    push!(actions, Action(strip(fields[1]), score, cost))
end
units = fld(budget_inr, 1000)
# dp[u+1] stores best score using at most u thousands of INR.
dp = fill(0.0, units + 1)
choice = falses(length(actions), units + 1)
for (i, action) in enumerate(actions)
    cost_units = cld(action.cost, 1000)
    cost_units > units && continue
    for u in units:-1:cost_units
        candidate = dp[u - cost_units + 1] + action.score
        if candidate > dp[u + 1]
            dp[u + 1] = candidate
            choice[i, u + 1] = true
        end
    end
end
selected = Action[]
remaining = units
for i in length(actions):-1:1
    if choice[i, remaining + 1]
        push!(selected, actions[i])
        remaining -= cld(actions[i].cost, 1000)
    end
end
reverse!(selected)
println("Budget: INR ", budget_inr)
println("Selected actions (cost rounded up to INR 1,000 units for optimisation):")
for action in selected
    println(action.id, "\t", action.score, "\t", action.cost)
end
println("Selected raw estimate total: INR ", sum(action.cost for action in selected))
println("Optimisation objective: maximise sum of supplied priority scores under rounded cost units.")
println("Caution: mandatory safety work and human judgement override this mathematical shortlist.")
