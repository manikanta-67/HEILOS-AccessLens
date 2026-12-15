/// Dependency-free Dart companion model for offline field capture.
/// It uses only dart:convert and dart:core; no server or plugin is required.
class FieldObservation {
  final String id;
  final String title;
  final String category;
  final String buildingId;
  final String floorId;
  final String observedOn;
  final int impact;
  final int peopleAffected;
  final int frequency;

  const FieldObservation({
    required this.id,
    required this.title,
    required this.category,
    required this.buildingId,
    required this.floorId,
    required this.observedOn,
    required this.impact,
    required this.peopleAffected,
    required this.frequency,
  });

  factory FieldObservation.fromJson(Map<String, dynamic> json) => FieldObservation(
    id: json['id'] as String? ?? '',
    title: json['title'] as String? ?? '',
    category: json['category'] as String? ?? '',
    buildingId: json['buildingId'] as String? ?? '',
    floorId: json['floorId'] as String? ?? '',
    observedOn: json['observedOn'] as String? ?? '',
    impact: json['impact'] as int? ?? 0,
    peopleAffected: json['peopleAffected'] as int? ?? 0,
    frequency: json['frequency'] as int? ?? 0,
  );

  Map<String, Object> toJson() => {
    'id': id, 'title': title, 'category': category, 'buildingId': buildingId,
    'floorId': floorId, 'observedOn': observedOn, 'impact': impact,
    'peopleAffected': peopleAffected, 'frequency': frequency,
  };

  List<String> validate() {
    final issues = <String>[];
    if (id.trim().isEmpty) issues.add('id is required');
    if (title.trim().isEmpty) issues.add('title is required');
    if (category.trim().isEmpty) issues.add('category is required');
    if (buildingId.trim().isEmpty) issues.add('buildingId is required');
    if (floorId.trim().isEmpty) issues.add('floorId is required');
    if (!RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(observedOn)) issues.add('observedOn must use YYYY-MM-DD');
    for (final entry in {'impact': impact, 'peopleAffected': peopleAffected, 'frequency': frequency}.entries) {
      if (entry.value < 1 || entry.value > 5) issues.add('${entry.key} must be between 1 and 5');
    }
    return issues;
  }
}
