import unittest
from accesslens_analytics import build_summary, priority_label, priority_score, validate_project


class PriorityTests(unittest.TestCase):
    def test_high_impact_ratings_reach_critical(self):
        item = {"impact": 5, "peopleAffected": 5, "frequency": 5, "urgency": 5, "alternatives": 1, "effort": 1, "costBand": 1}
        self.assertEqual(priority_score(item), 100.0)
        self.assertEqual(priority_label(100), "Critical")

    def test_low_ratings_produce_low(self):
        item = {"impact": 1, "peopleAffected": 1, "frequency": 1, "urgency": 1, "alternatives": 5, "effort": 5, "costBand": 5}
        self.assertEqual(priority_score(item), 20.0)
        self.assertEqual(priority_label(20), "Low")

    def test_invalid_rating_rejected(self):
        with self.assertRaises(ValueError):
            priority_score({"impact": 8})

    def test_zero_weights_rejected(self):
        with self.assertRaises(ValueError):
            priority_score({"impact": 1}, {key: 0 for key in ("impact", "peopleAffected", "frequency", "urgency", "alternativesGap", "effortEase", "affordability")})


class SummaryTests(unittest.TestCase):
    def test_summary_uses_only_project_records(self):
        project = validate_project({"schemaVersion": 1, "organisations": [], "buildings": [], "floors": [], "observations": [], "tasks": []})
        summary = build_summary(project)
        self.assertEqual(summary["observation_count"], 0)
        self.assertIsNone(summary["mean_priority_score"])

    def test_wrong_schema_rejected(self):
        with self.assertRaises(ValueError):
            validate_project({"schemaVersion": 9})


if __name__ == "__main__":
    unittest.main()
