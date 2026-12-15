//! AccessLens deterministic priority engine.
//!
//! Ratings are user-entered planning inputs, not measurements of legal compliance.
//! Higher numbers represent greater impact, reach, frequency and urgency. For
//! alternatives, effort and cost band, lower availability/effort/cost is treated
//! as more immediately actionable. Amounts in INR are handled by the planning
//! layer; the cost band here is a separate, coarse user assessment.

use std::fmt;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PriorityLabel {
    Critical,
    High,
    Moderate,
    Low,
}

impl fmt::Display for PriorityLabel {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let label = match self {
            Self::Critical => "Critical",
            Self::High => "High",
            Self::Moderate => "Moderate",
            Self::Low => "Low",
        };
        write!(f, "{label}")
    }
}

#[derive(Debug, Clone, Copy)]
pub struct PriorityInput {
    pub impact: u8,
    pub people_affected: u8,
    pub frequency: u8,
    pub urgency: u8,
    /// 1 = no usable alternative, 5 = readily usable alternative.
    pub alternative_availability: u8,
    /// 1 = low effort, 5 = high effort.
    pub remediation_effort: u8,
    /// 1 = low relative cost, 5 = very high relative cost.
    pub cost_band: u8,
}

#[derive(Debug, Clone, Copy)]
pub struct PriorityWeights {
    pub impact: f64,
    pub people_affected: f64,
    pub frequency: f64,
    pub urgency: f64,
    pub alternatives_gap: f64,
    pub effort_ease: f64,
    pub affordability: f64,
}

impl Default for PriorityWeights {
    fn default() -> Self {
        Self {
            impact: 25.0,
            people_affected: 20.0,
            frequency: 15.0,
            urgency: 20.0,
            alternatives_gap: 10.0,
            effort_ease: 5.0,
            affordability: 5.0,
        }
    }
}

#[derive(Debug, Clone, Copy)]
pub struct FactorContribution {
    pub name: &'static str,
    pub rating: u8,
    pub weight_percent: f64,
    pub score_contribution: f64,
}

#[derive(Debug, Clone)]
pub struct PriorityResult {
    pub score: f64,
    pub label: PriorityLabel,
    pub factors: Vec<FactorContribution>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum PriorityError {
    RatingOutOfRange(&'static str),
    InvalidWeight,
    ZeroWeightTotal,
}

impl fmt::Display for PriorityError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::RatingOutOfRange(name) => write!(f, "{name} must be between 1 and 5"),
            Self::InvalidWeight => write!(f, "weights must be finite and non-negative"),
            Self::ZeroWeightTotal => write!(f, "at least one weight must be greater than zero"),
        }
    }
}

impl std::error::Error for PriorityError {}

fn validate_rating(value: u8, name: &'static str) -> Result<(), PriorityError> {
    if (1..=5).contains(&value) { Ok(()) } else { Err(PriorityError::RatingOutOfRange(name)) }
}

pub fn calculate_priority(
    input: PriorityInput,
    weights: PriorityWeights,
) -> Result<PriorityResult, PriorityError> {
    validate_rating(input.impact, "impact")?;
    validate_rating(input.people_affected, "people_affected")?;
    validate_rating(input.frequency, "frequency")?;
    validate_rating(input.urgency, "urgency")?;
    validate_rating(input.alternative_availability, "alternative_availability")?;
    validate_rating(input.remediation_effort, "remediation_effort")?;
    validate_rating(input.cost_band, "cost_band")?;

    let raw = [
        ("Accessibility impact", input.impact, weights.impact),
        ("People potentially affected", input.people_affected, weights.people_affected),
        ("Barrier frequency", input.frequency, weights.frequency),
        ("Urgency", input.urgency, weights.urgency),
        ("Lack of alternatives", 6 - input.alternative_availability, weights.alternatives_gap),
        ("Remediation feasibility", 6 - input.remediation_effort, weights.effort_ease),
        ("Cost accessibility", 6 - input.cost_band, weights.affordability),
    ];

    if raw.iter().any(|(_, _, weight)| !weight.is_finite() || *weight < 0.0) {
        return Err(PriorityError::InvalidWeight);
    }
    let weight_total: f64 = raw.iter().map(|(_, _, weight)| weight).sum();
    if weight_total <= f64::EPSILON { return Err(PriorityError::ZeroWeightTotal); }

    let factors: Vec<FactorContribution> = raw.iter().map(|(name, rating, weight)| {
        FactorContribution {
            name,
            rating: *rating,
            weight_percent: (*weight / weight_total) * 100.0,
            score_contribution: (*rating as f64) * (*weight / weight_total) * 20.0,
        }
    }).collect();
    let score = (factors.iter().map(|factor| factor.score_contribution).sum::<f64>() * 10.0).round() / 10.0;
    let label = if score >= 80.0 { PriorityLabel::Critical }
        else if score >= 65.0 { PriorityLabel::High }
        else if score >= 45.0 { PriorityLabel::Moderate }
        else { PriorityLabel::Low };

    Ok(PriorityResult { score, label, factors })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn severe() -> PriorityInput {
        PriorityInput {
            impact: 5, people_affected: 5, frequency: 5, urgency: 5,
            alternative_availability: 1, remediation_effort: 1, cost_band: 1,
        }
    }

    #[test]
    fn highest_ratings_produce_critical_priority() {
        let result = calculate_priority(severe(), PriorityWeights::default()).unwrap();
        assert_eq!(result.label, PriorityLabel::Critical);
        assert_eq!(result.score, 100.0);
        assert_eq!(result.factors.len(), 7);
    }

    #[test]
    fn low_priority_is_possible() {
        let input = PriorityInput {
            impact: 1, people_affected: 1, frequency: 1, urgency: 1,
            alternative_availability: 5, remediation_effort: 5, cost_band: 5,
        };
        let result = calculate_priority(input, PriorityWeights::default()).unwrap();
        assert_eq!(result.label, PriorityLabel::Low);
        assert_eq!(result.score, 20.0);
    }

    #[test]
    fn invalid_rating_is_rejected() {
        let mut input = severe(); input.impact = 0;
        assert_eq!(calculate_priority(input, PriorityWeights::default()).unwrap_err(), PriorityError::RatingOutOfRange("impact"));
    }

    #[test]
    fn zero_weights_are_rejected() {
        let weights = PriorityWeights { impact: 0.0, people_affected: 0.0, frequency: 0.0, urgency: 0.0, alternatives_gap: 0.0, effort_ease: 0.0, affordability: 0.0 };
        assert_eq!(calculate_priority(severe(), weights).unwrap_err(), PriorityError::ZeroWeightTotal);
    }
}
