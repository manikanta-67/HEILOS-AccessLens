/** Offline Kotlin field-audit model and validation rules; no Android/cloud SDK required. */
data class FieldObservation(
    val id: String,
    val title: String,
    val category: String,
    val buildingId: String,
    val floorId: String,
    val observedOn: String,
    val impact: Int,
    val peopleAffected: Int,
    val frequency: Int,
    val urgency: Int,
)

data class ValidationIssue(val field: String, val message: String)

object FieldAuditValidator {
    fun validate(item: FieldObservation): List<ValidationIssue> = buildList {
        if (item.id.isBlank()) add(ValidationIssue("id", "A stable local record ID is required."))
        if (item.title.isBlank()) add(ValidationIssue("title", "Enter a brief observation title."))
        if (item.category.isBlank()) add(ValidationIssue("category", "Choose an audit category."))
        if (item.buildingId.isBlank()) add(ValidationIssue("buildingId", "Link the observation to a building."))
        if (item.floorId.isBlank()) add(ValidationIssue("floorId", "Link the observation to a floor or zone."))
        if (!item.observedOn.matches(Regex("\\d{4}-\\d{2}-\\d{2}"))) add(ValidationIssue("observedOn", "Use an ISO date (YYYY-MM-DD)."))
        listOf("impact" to item.impact, "peopleAffected" to item.peopleAffected, "frequency" to item.frequency, "urgency" to item.urgency)
            .filter { it.second !in 1..5 }
            .forEach { add(ValidationIssue(it.first, "Rating must be between 1 and 5.")) }
    }
}

fun main() {
    val valid = FieldObservation("demo-1", "Step at entrance", "Entrance accessibility", "b1", "f1", "2026-12-14", 4, 3, 4, 4)
    check(FieldAuditValidator.validate(valid).isEmpty())
    val invalid = valid.copy(title = "", impact = 0)
    check(FieldAuditValidator.validate(invalid).size == 2)
    println("Kotlin field-audit model smoke checks passed.")
}
