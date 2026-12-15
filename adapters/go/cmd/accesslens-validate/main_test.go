package main

import "testing"

func TestValidateAcceptsEmptyV1Project(t *testing.T) {
	data := []byte(`{"schemaVersion":1,"organisations":[],"buildings":[],"floors":[],"observations":[],"tasks":[]}`)
	if err := Validate(data); err != nil { t.Fatalf("unexpected validation error: %v", err) }
}
func TestValidateRejectsWrongVersion(t *testing.T) {
	data := []byte(`{"schemaVersion":2,"organisations":[],"buildings":[],"floors":[],"observations":[],"tasks":[]}`)
	if err := Validate(data); err == nil { t.Fatal("expected schema version error") }
}
func TestValidateRejectsDuplicateIDs(t *testing.T) {
	data := []byte(`{"schemaVersion":1,"organisations":[{"id":"same"}],"buildings":[{"id":"same"}],"floors":[],"observations":[],"tasks":[]}`)
	if err := Validate(data); err == nil { t.Fatal("expected duplicate ID error") }
}
