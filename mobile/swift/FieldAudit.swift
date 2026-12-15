import Foundation

/// Codable offline field-audit record for a future iOS companion. No network client is included.
struct FieldObservation: Codable {
    let id: String
    let title: String
    let category: String
    let buildingId: String
    let floorId: String
    let observedOn: String
    let impact: Int
    let peopleAffected: Int
    let frequency: Int
    let urgency: Int
}

struct FieldValidationIssue: Equatable {
    let field: String
    let message: String
}

enum FieldAuditValidator {
    static func validate(_ item: FieldObservation) -> [FieldValidationIssue] {
        var issues: [FieldValidationIssue] = []
        if item.id.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { issues.append(.init(field: "id", message: "A stable local ID is required.")) }
        if item.title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty { issues.append(.init(field: "title", message: "Enter an observation title.")) }
        if item.category.isEmpty { issues.append(.init(field: "category", message: "Choose an audit category.")) }
        if item.buildingId.isEmpty { issues.append(.init(field: "buildingId", message: "Link a building.")) }
        if item.floorId.isEmpty { issues.append(.init(field: "floorId", message: "Link a floor or zone.")) }
        let datePattern = #"^\d{4}-\d{2}-\d{2}$"#
        if item.observedOn.range(of: datePattern, options: .regularExpression) == nil { issues.append(.init(field: "observedOn", message: "Use YYYY-MM-DD.")) }
        for (field, value) in [("impact", item.impact), ("peopleAffected", item.peopleAffected), ("frequency", item.frequency), ("urgency", item.urgency)] where !(1...5).contains(value) {
            issues.append(.init(field: field, message: "Rating must be between 1 and 5."))
        }
        return issues
    }
}

#if ACCESSLENS_SMOKE_TEST
let record = FieldObservation(id: "ios-1", title: "Ramp slope review", category: "Ramp accessibility", buildingId: "b1", floorId: "f1", observedOn: "2026-12-14", impact: 4, peopleAffected: 3, frequency: 4, urgency: 3)
precondition(FieldAuditValidator.validate(record).isEmpty)
precondition(FieldAuditValidator.validate(FieldObservation(id: "", title: "", category: "", buildingId: "", floorId: "", observedOn: "bad", impact: 0, peopleAffected: 9, frequency: 1, urgency: 1)).count == 8)
print("Swift field-audit model smoke checks passed.")
#endif
