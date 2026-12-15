import '../lib/field_audit.dart';

void main() {
  const valid = FieldObservation(id: 'dart-1', title: 'Door clearance review', category: 'Door accessibility', buildingId: 'b1', floorId: 'f1', observedOn: '2026-12-14', impact: 3, peopleAffected: 2, frequency: 4);
  assert(valid.validate().isEmpty);
  final roundTrip = FieldObservation.fromJson(valid.toJson());
  assert(roundTrip.title == valid.title);
  assert(valid.copyForSmoke().isEmpty);
  print('Dart field-audit model smoke checks passed.');
}

extension on FieldObservation {
  List<String> copyForSmoke() => validate();
}
